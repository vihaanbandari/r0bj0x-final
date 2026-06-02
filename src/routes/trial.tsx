import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { requestTrialSession } from "@/lib/key.functions";
import { Button } from "@/components/ui/button";

const SESSION_TOKEN_COOKIE = "session_token";

function setCookie(name: string, value: string, maxAgeSeconds: number) {
  if (typeof window === 'undefined') return;
  const secure = window.location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; samesite=lax${secure}`;
}

export const Route = createFileRoute("/trial")({
  head: () => ({
    meta: [
      { title: "Trial Access" },
      { name: "description", content: "Request a trial key and return to the secure portal." },
    ],
  }),
  component: TrialPage,
});

function TrialPage() {
  const [status, setStatus] = useState("Starting trial…");
  const [error, setError] = useState<string | null>(null);
  const trialFn = useServerFn(requestTrialSession);

  useEffect(() => {
    trialFn({ data: {} })
      .then((result) => {
        if (!result.success) {
          setError("Failed to start trial.");
          return;
        }
        setCookie(SESSION_TOKEN_COOKIE, result.token, 60 * 60);
        window.location.href = "/app";
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Unable to request trial.");
      });
  }, [trialFn]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-xl rounded-[32px] border border-slate-800 bg-slate-900/95 p-10 text-center shadow-2xl">
        <h1 className="text-3xl font-black text-white">Starting your trial</h1>
        <p className="mt-4 text-slate-400">We are granting one-hour trial access and redirecting you back to the portal.</p>
        {error ? (
          <p className="mt-6 rounded-3xl bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{error}</p>
        ) : (
          <div className="mt-6 rounded-3xl border border-slate-800 bg-slate-950 px-4 py-4 text-sm text-slate-400">
            {status}
          </div>
        )}
        <div className="mt-8">
          <Button onClick={() => window.location.href = "/"} className="rounded-full bg-emerald-500 px-6 py-3 font-semibold text-slate-950 hover:bg-emerald-400">
            Back to home
          </Button>
        </div>
      </div>
    </div>
  );
}
