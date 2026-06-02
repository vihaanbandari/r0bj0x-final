import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listKeys, generateKey, deleteKey, validateAdminSession } from "@/lib/key.functions";

type KeyRow = {
  id: string;
  key_value: string;
  type: "normal" | "admin" | "trial";
  expires_at: string | null;
  created_at: string;
};

const ADMIN_SESSION_COOKIE = "admin_session";

function getCookie(name: string) {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp(`(^|; )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

function setCookie(name: string, value: string, maxAgeSeconds: number) {
  if (typeof window === 'undefined') return;
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; samesite=lax${secure}`;
}

function clearCookie(name: string) {
  if (typeof document === 'undefined') return;
  document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
}

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Panel" },
      { name: "description", content: "Admin dashboard for key generation, review, and deletion." },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"normal" | "admin" | "trial">("normal");
  const [expiresIn, setExpiresIn] = useState("60");
  const [customDate, setCustomDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);

  const listKeysFn = useServerFn(listKeys);
  const generateKeyFn = useServerFn(generateKey);
  const deleteKeyFn = useServerFn(deleteKey);
  const validateSessionFn = useServerFn(validateAdminSession);

  useEffect(() => {
    const authToken = getCookie(ADMIN_SESSION_COOKIE);
    if (!authToken) {
      window.location.href = "/";
      return;
    }

    setToken(authToken);
    validateSessionFn({ data: { token: authToken } })
      .then((result) => {
        if (!result.authorized) {
          window.location.href = "/";
          return;
        }
        setIsAuthorized(true);
        return listKeysFn({ data: { token: authToken } });
      })
      .then((result) => {
        if (result?.keys) setKeys(result.keys);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Unable to load keys.");
      })
      .finally(() => setIsLoading(false));
  }, [validateSessionFn, listKeysFn]);

  const filteredKeys = useMemo(() => {
    return keys.filter((key) => key.key_value.toLowerCase().includes(search.toLowerCase()));
  }, [keys, search]);

  const sessionToken = token ?? "";

  const handleGenerate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      const result = await generateKeyFn({
        data: {
          token: sessionToken,
          type,
          expirationMinutes: type === "trial" ? 60 : Number(expiresIn) || undefined,
          expirationDate: customDate || undefined,
        },
      });

      if (result.key) {
        setKeys((current) => [result.key, ...current]);
        setSuccessMessage("Key generated successfully.");
        setExpiresIn("60");
        setCustomDate("");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to generate key.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this key?")) return;
    setError(null);
    setSuccessMessage(null);
    setIsLoading(true);

    try {
      await deleteKeyFn({ data: { token: sessionToken, id } });
      setKeys((current) => current.filter((key) => key.id !== id));
      setSuccessMessage("Key deleted.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete key.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = () => {
    clearCookie(ADMIN_SESSION_COOKIE);
    window.location.href = "/";
  };

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center px-4 py-20">
        <div className="rounded-3xl border border-slate-800 bg-slate-900/95 p-10 text-center shadow-2xl">
          <p className="text-lg font-semibold">Loading admin panel…</p>
          <p className="mt-3 text-sm text-slate-400">Checking your access. If this takes too long, sign in again.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col gap-4 rounded-[32px] border border-slate-800 bg-slate-900/90 p-8 shadow-xl sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-emerald-300">Admin panel</p>
            <h1 className="mt-3 text-4xl font-black text-white">Manage keys and sessions</h1>
            <p className="mt-2 text-slate-400">Generate new keys, review active keys, and remove expired or unwanted entries.</p>
          </div>
          <Button className="rounded-full bg-emerald-500 px-5 py-3 font-semibold text-slate-950 hover:bg-emerald-400" onClick={handleSignOut}>
            Sign out
          </Button>
        </div>

        <div className="grid gap-8 xl:grid-cols-[0.9fr_1.1fr]">
          <section className="rounded-[32px] border border-slate-800 bg-slate-900/90 p-8 shadow-lg">
            <h2 className="text-2xl font-bold text-white">Generate a new key</h2>
            <p className="mt-2 text-slate-400">Create a normal, admin, or one-hour trial key.</p>
            <form onSubmit={handleGenerate} className="mt-6 space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-2 text-sm text-slate-300">
                  Key type
                  <select value={type} onChange={(event) => setType(event.target.value as any)} className="w-full rounded-3xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-400">
                    <option value="normal">Normal</option>
                    <option value="admin">Admin</option>
                    <option value="trial">Trial (1 hour)</option>
                  </select>
                </label>
                <label className="space-y-2 text-sm text-slate-300">
                  Expires in
                  <div className="flex gap-3">
                    <Input value={expiresIn} onChange={(event) => setExpiresIn(event.target.value)} placeholder="Minutes" className="rounded-3xl border border-slate-700 bg-slate-950 px-4 py-3 text-white" />
                    <span className="inline-flex items-center rounded-3xl bg-slate-800 px-4 text-slate-400">min</span>
                  </div>
                </label>
              </div>
              <label className="space-y-2 text-sm text-slate-300">
                Custom expiration date
                <Input value={customDate} onChange={(event) => setCustomDate(event.target.value)} type="datetime-local" className="w-full rounded-3xl border border-slate-700 bg-slate-950 px-4 py-3 text-white" />
              </label>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <Button type="submit" className="rounded-full bg-emerald-500 px-6 py-3 font-semibold text-slate-950 hover:bg-emerald-400" disabled={isLoading}>
                  {isLoading ? "Generating…" : "Generate key"}
                </Button>
                {successMessage ? <p className="text-sm text-emerald-300">{successMessage}</p> : null}
              </div>
              {error ? <p className="rounded-3xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</p> : null}
            </form>
          </section>

          <section className="rounded-[32px] border border-slate-800 bg-slate-900/90 p-8 shadow-lg">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-white">Search keys</h2>
                <p className="mt-2 text-slate-400">Filter by key text to find a specific entry quickly.</p>
              </div>
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search keys"
                className="max-w-sm rounded-3xl border border-slate-700 bg-slate-950 px-4 py-3 text-white"
              />
            </div>

            <div className="mt-6 overflow-hidden rounded-[28px] border border-slate-800 bg-slate-950">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-slate-800 bg-slate-900 text-slate-400">
                  <tr>
                    <th className="px-4 py-4">Key</th>
                    <th className="px-4 py-4">Type</th>
                    <th className="px-4 py-4">Expires</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-4 py-4">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredKeys.map((keyRow) => {
                    const expired = keyRow.expires_at ? new Date(keyRow.expires_at).getTime() < Date.now() : false;
                    return (
                      <tr key={keyRow.id} className="border-b border-slate-800 hover:bg-slate-900/80">
                        <td className="px-4 py-4 text-slate-100">
                          <div className="max-w-[24rem] truncate">{keyRow.key_value}</div>
                        </td>
                        <td className="px-4 py-4 text-slate-300">{keyRow.type}</td>
                        <td className="px-4 py-4 text-slate-300">{keyRow.expires_at ? new Date(keyRow.expires_at).toLocaleString() : "Never"}</td>
                        <td className="px-4 py-4">
                          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${expired ? "bg-rose-500/10 text-rose-300" : "bg-emerald-500/10 text-emerald-300"}`}>
                            {expired ? "Expired" : "Active"}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="rounded-full border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300 transition hover:border-emerald-400 hover:text-white"
                              onClick={() => {
                                navigator.clipboard.writeText(keyRow.key_value);
                              }}
                            >
                              Copy
                            </button>
                            <button
                              type="button"
                              className="rounded-full border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-rose-300 transition hover:border-rose-400 hover:text-white"
                              onClick={() => handleDelete(keyRow.id)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filteredKeys.length === 0 && (
                <div className="px-4 py-6 text-sm text-slate-400">No keys match your search.</div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
