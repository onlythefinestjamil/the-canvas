"use client";

import { useEffect, useState } from "react";
import { loadSession, logIn, logOut, signUp } from "@/lib/local-auth";

export function LocalGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const existing = loadSession();
    if (!existing) {
      queueMicrotask(() => setReady(true));
      return;
    }
    fetch("/api/browser-session", { method: "POST" })
      .then((res) => {
        if (res.ok) setSessionEmail(existing.email);
        else logOut();
      })
      .catch(() => logOut())
      .finally(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <p className="px-6 py-16 text-sm text-muted" role="status">
        Loading studio…
      </p>
    );
  }

  if (!sessionEmail) {
    return (
      <main id="studio-main" className="max-w-md mx-auto px-6 py-16">
        <h1 className="text-2xl font-bold mb-2">The Canvas</h1>
        <p className="text-sm text-muted mb-6">
          Local demo account on this browser. It is not a cloud login, and it does not charge a card.
        </p>
        <div className="flex gap-2 mb-4" role="tablist" aria-label="Account">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            data-testid="signup-tab"
            className="px-3 py-2 rounded-lg border border-border text-sm"
            onClick={() => setMode("signup")}
          >
            Sign up
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            data-testid="login-tab"
            className="px-3 py-2 rounded-lg border border-border text-sm"
            onClick={() => setMode("login")}
          >
            Log in
          </button>
        </div>
        <form
          className="space-y-3"
          onSubmit={async (event) => {
            event.preventDefault();
            setError("");
            setBusy(true);
            try {
              const session = mode === "signup" ? await signUp(email, password) : await logIn(email, password);
              const opened = await fetch("/api/browser-session", { method: "POST" });
              if (!opened.ok) {
                logOut();
                const data = await opened.json().catch(() => ({}));
                throw new Error(typeof data.error === "string" ? data.error : "Could not open a studio session.");
              }
              setSessionEmail(session.email);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Could not continue.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label className="block text-sm" htmlFor="local-email">
            Email
            <input
              id="local-email"
              data-testid="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full bg-bg border border-border rounded-lg px-3 py-2"
            />
          </label>
          <label className="block text-sm" htmlFor="local-password">
            Password
            <input
              id="local-password"
              data-testid="password"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full bg-bg border border-border rounded-lg px-3 py-2"
            />
          </label>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <button
            type="submit"
            data-testid={mode === "signup" ? "signup" : "login"}
            disabled={busy}
            className="w-full py-3 rounded-xl gradient-btn font-semibold disabled:opacity-50"
          >
            {busy ? "Working…" : mode === "signup" ? "Create local account" : "Log in"}
          </button>
        </form>
      </main>
    );
  }

  return (
    <div data-testid="studio">
      <div className="max-w-7xl mx-auto px-6 pt-4 flex items-center justify-between text-xs text-muted">
        <span>Signed in locally as {sessionEmail}</span>
        <button
          type="button"
          data-testid="logout"
          className="underline"
          onClick={() => {
            void fetch("/api/browser-session", { method: "DELETE" }).finally(() => {
              logOut();
              setSessionEmail(null);
            });
          }}
        >
          Log out
        </button>
      </div>
      {children}
    </div>
  );
}
