import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validateKey, adminLogin } from "@/lib/key.functions";

const SESSION_TOKEN_COOKIE = "session_token";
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

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "r0bj0x - Secure Key Access" },
      { name: "description", content: "Roblox Fake Robux Sender - Secure key-based access portal" },
    ],
  }),
  component: KeyPage,
});

type TabType = "user" | "admin";

function KeyPage() {
  const validateKeyFn = useServerFn(validateKey);
  const adminLoginFn = useServerFn(adminLogin);
  
  const [tab, setTab] = useState<TabType>("user");
  const [keyInput, setKeyInput] = useState("");
  const [adminUsername, setAdminUsername] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [feedbackType, setFeedbackType] = useState<"success" | "error" | "info">("info");
  const [loading, setLoading] = useState(false);

  const handleKeySubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);
    if (!keyInput.trim()) {
      setFeedbackType("error");
      setFeedback("Please enter a key.");
      return;
    }

    setLoading(true);
    try {
      const result = await validateKeyFn({ data: { key: keyInput.trim() } });
      if (!result.success) {
        setFeedbackType("error");
        setFeedback(result.error || "Invalid key.");
      } else {
        setCookie(SESSION_TOKEN_COOKIE, result.token, 60 * 60);
        setFeedbackType("success");
        setFeedback("Key accepted. Redirecting to the website...");
        setKeyInput("");
        setTimeout(() => {
          if (typeof window !== 'undefined') {
            window.location.href = "/app";
          }
        }, 1000);
      }
    } catch (err) {
      setFeedbackType("error");
      setFeedback(err instanceof Error ? err.message : "Unable to validate key.");
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);
    if (!adminUsername.trim() || !adminPassword.trim()) {
      setFeedbackType("error");
      setFeedback("Please enter username and password.");
      return;
    }

    setLoading(true);
    try {
      const result = await adminLoginFn({ data: { username: adminUsername, password: adminPassword } });
      if (!result.success) {
        setFeedbackType("error");
        setFeedback(result.error || "Invalid credentials.");
      } else {
        setCookie(ADMIN_SESSION_COOKIE, result.token, 24 * 60 * 60);
        setFeedbackType("success");
        setFeedback("Admin login successful. Redirecting...");
        setTimeout(() => {
          if (typeof window !== 'undefined') {
            window.location.href = "/admin";
          }
        }, 1000);
      }
    } catch (err) {
      setFeedbackType("error");
      setFeedback(err instanceof Error ? err.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <div className="border-b border-slate-800/50 bg-slate-900/30 backdrop-blur-sm">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <div className="flex flex-col gap-2 sm:gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-black text-white">
                r0bj0x
              </h1>
              <p className="text-sm sm:text-base text-emerald-300 font-semibold mt-1">Roblox Fake Robux Sender</p>
            </div>
            <p className="text-xs sm:text-sm text-slate-400">
              Made with 💚 by <span className="text-emerald-300 font-semibold">Vy</span> | <span className="text-slate-500">unevenwxrld on Discord</span>
            </p>
          </div>
        </div>
      </div>

      <main className="flex-1 mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8 w-full">
        {/* Tabs */}
        <div className="mb-8 flex gap-2 border-b border-slate-800">
          <button
            onClick={() => { setTab("user"); setFeedback(null); }}
            className={`px-4 py-3 font-semibold text-sm border-b-2 transition-colors ${
              tab === "user"
                ? "border-emerald-500 text-emerald-400"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            Access Key
          </button>
          <button
            onClick={() => { setTab("admin"); setFeedback(null); }}
            className={`px-4 py-3 font-semibold text-sm border-b-2 transition-colors ${
              tab === "admin"
                ? "border-emerald-500 text-emerald-400"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            Admin Login
          </button>
        </div>

        {/* User Access Tab */}
        {tab === "user" && (
          <div className="rounded-[32px] border border-slate-800 bg-slate-900/95 p-10 shadow-[0_40px_120px_-40px_rgba(15,23,42,0.9)]">
            <div className="rounded-[32px] border border-slate-800 bg-slate-950/90 p-8 shadow-inner">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm uppercase tracking-[0.25em] text-slate-400">Access form</p>
                  <p className="text-2xl font-semibold text-white">Enter your key</p>
                </div>
                <span className="rounded-full bg-slate-800 px-4 py-2 text-xs uppercase tracking-[0.25em] text-slate-400">Normal / Admin</span>
              </div>

              <form onSubmit={handleKeySubmit} className="mt-8 space-y-4">
                <Input
                  value={keyInput}
                  onChange={(event) => setKeyInput(event.target.value)}
                  placeholder="Enter key"
                  className="w-full rounded-[24px] border border-slate-800 bg-slate-950 px-5 py-4 text-white placeholder:text-slate-500 focus:border-emerald-400"
                />
                <Button 
                  type="submit" 
                  className="w-full rounded-full bg-emerald-500 px-6 py-4 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50" 
                  disabled={loading}
                >
                  {loading ? "Validating…" : "Submit key"}
                </Button>

                {feedback ? (
                  <div
                    className={`rounded-[24px] px-4 py-4 text-sm ${
                      feedbackType === "success"
                        ? "bg-emerald-500/10 text-emerald-200"
                        : feedbackType === "error"
                        ? "bg-rose-500/10 text-rose-200"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {feedback}
                  </div>
                ) : null}
              </form>

              {/* Key Types */}
              <div className="mt-10 grid gap-4 sm:grid-cols-2">
                <div className="rounded-[24px] border border-slate-700 bg-slate-950/50 p-5">
                  <p className="text-sm font-semibold text-emerald-300">Normal Key</p>
                  <p className="mt-2 text-xs text-slate-400">Standard access. Limited permissions.</p>
                </div>
                <div className="rounded-[24px] border border-slate-700 bg-slate-950/50 p-5">
                  <p className="text-sm font-semibold text-emerald-300">Admin Key</p>
                  <p className="mt-2 text-xs text-slate-400">Full access. Manage everything.</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Admin Login Tab */}
        {tab === "admin" && (
          <div className="rounded-[32px] border border-slate-800 bg-slate-900/95 p-10 shadow-[0_40px_120px_-40px_rgba(15,23,42,0.9)]">
            <div className="rounded-[32px] border border-slate-800 bg-slate-950/90 p-8 shadow-inner">
              <div className="mb-8">
                <p className="text-sm uppercase tracking-[0.25em] text-emerald-300">Admin access</p>
                <p className="mt-2 text-2xl font-semibold text-white">Hidden login</p>
                <p className="mt-2 text-sm text-slate-400">Enter admin credentials to access the dashboard.</p>
              </div>

              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-slate-300">Username</label>
                  <Input
                    type="text"
                    value={adminUsername}
                    onChange={(event) => setAdminUsername(event.target.value)}
                    placeholder="Username"
                    className="mt-2 w-full rounded-[24px] border border-slate-800 bg-slate-950 px-5 py-4 text-white placeholder:text-slate-500 focus:border-emerald-400"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-300">Password</label>
                  <Input
                    type="password"
                    value={adminPassword}
                    onChange={(event) => setAdminPassword(event.target.value)}
                    placeholder="Password"
                    className="mt-2 w-full rounded-[24px] border border-slate-800 bg-slate-950 px-5 py-4 text-white placeholder:text-slate-500 focus:border-emerald-400"
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full rounded-full bg-emerald-500 px-6 py-4 font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                  disabled={loading}
                >
                  {loading ? "Signing in…" : "Sign in"}
                </Button>

                {feedback ? (
                  <div
                    className={`rounded-[24px] px-4 py-4 text-sm ${
                      feedbackType === "success"
                        ? "bg-emerald-500/10 text-emerald-200"
                        : feedbackType === "error"
                        ? "bg-rose-500/10 text-rose-200"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {feedback}
                  </div>
                ) : null}
              </form>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <div className="border-t border-slate-800/50 bg-slate-900/30 py-6 mt-auto">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 text-center text-xs text-slate-500">
          <p>r0bj0x © 2026. Roblox Fake Robux Sender.</p>
          <p className="mt-1">Made by <span className="text-emerald-400">Vy</span> • Discord: <span className="text-emerald-400">unevenwxrld</span></p>
        </div>
      </div>
    </div>
  );
}
