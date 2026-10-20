"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";

export default function AuthForm({
  mode,
  googleEnabled,
}: {
  mode: "login" | "signup";
  googleEnabled: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const signingIn = useRef(false);

  useEffect(() => {
    const authError = new URLSearchParams(window.location.search).get("error");
    if (authError === "EmailVerificationRequired") {
      setError(
        "Sign in with your password and verify your email in Settings before connecting Google.",
      );
    } else if (authError) {
      setError(
        "We couldn't complete sign-in. Please try again using the button below. Keep sign-in in the same browser and allow cookies for this site.",
      );
    }
  }, []);

  async function googleSignIn() {
    if (signingIn.current) return;
    signingIn.current = true;
    setBusy(true);
    setError(null);
    try {
      await signIn("google", { callbackUrl: "/board" });
      // Keep the button disabled until navigation: a second attempt replaces
      // the PKCE cookie needed by the first Google callback.
    } catch {
      signingIn.current = false;
      setBusy(false);
      setError("Couldn't connect to Google. Please try again.");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "signup") {
        const res = await fetch("/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => null);
          setError(j?.error ?? "Sign up failed");
          return;
        }
      }
      const result = await signIn("credentials", {
        redirect: false,
        email,
        password,
      });
      if (result?.error) {
        setError("Wrong email or password.");
        return;
      }
      const requested = new URLSearchParams(window.location.search).get(
        "callbackUrl",
      );
      const destination =
        requested &&
        requested.startsWith("/") &&
        !requested.startsWith("//") &&
        !requested.includes("\\")
          ? requested
          : "/board";
      router.push(destination);
      router.refresh();
    } catch {
      setError("Connection lost. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="text-4xl">🍿</div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
            Watch List
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            One shared list for everything your household watches.
          </p>
        </div>

        <div className="card p-6">
          <form onSubmit={submit} className="space-y-3">
            {mode === "signup" && (
              <div>
                <label className="label" htmlFor="name">
                  Name
                </label>
                <input
                  id="name"
                  className="input"
                  placeholder="John"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
            )}
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                className="input"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>
            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                className="input"
                type="password"
                required
                minLength={8}
                placeholder={
                  mode === "signup" ? "At least 8 characters" : "••••••••"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
              />
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
                {error}
              </p>
            )}

            <button
              className="btn btn-primary w-full"
              disabled={busy}
              type="submit"
            >
              {busy
                ? "One sec…"
                : mode === "signup"
                  ? "Create account"
                  : "Sign in"}
            </button>
          </form>

          {googleEnabled && (
            <>
              <div className="my-4 flex items-center gap-3 text-xs text-slate-500">
                <div className="h-px flex-1 bg-white/10" />
                or
                <div className="h-px flex-1 bg-white/10" />
              </div>
              <button
                className="btn w-full"
                onClick={googleSignIn}
                disabled={busy}
                type="button"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
                  <path
                    fill="#EA4335"
                    d="M12 5.04c1.62 0 3.06.56 4.2 1.64l3.12-3.12C17.4 1.79 14.9.75 12 .75 7.55.75 3.72 3.3 1.86 7.02l3.66 2.84C6.4 7.14 8.98 5.04 12 5.04z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.25 12.27c0-.93-.08-1.61-.26-2.32H12v4.39h6.44c-.13 1.08-.83 2.7-2.39 3.79l3.57 2.77c2.14-1.97 3.63-4.88 3.63-8.63z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.53 14.14a7.1 7.1 0 0 1-.38-2.26c0-.79.14-1.55.36-2.26L1.86 6.78A11.2 11.2 0 0 0 .75 11.88c0 1.81.43 3.52 1.2 5.04l3.58-2.78z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23.25c3.05 0 5.61-1 7.48-2.73l-3.57-2.77c-.95.66-2.23 1.13-3.91 1.13-3.02 0-5.6-2.1-6.5-4.92l-3.63 2.8C3.72 20.72 7.55 23.25 12 23.25z"
                  />
                </svg>
                Continue with Google
              </button>
            </>
          )}
        </div>

        <p className="mt-4 text-center text-sm text-slate-400">
          {mode === "signup" ? (
            <>
              Already have an account?{" "}
              <Link className="text-gold hover:underline" href="/login">
                Sign in
              </Link>
            </>
          ) : (
            <>
              New here?{" "}
              <Link className="text-gold hover:underline" href="/signup">
                Create an account
              </Link>
            </>
          )}
        </p>
        {mode === "signup" && (
          <p className="mt-3 text-center text-xs text-slate-600">
            By creating an account you agree to the{" "}
            <Link href="/terms" className="text-slate-500 hover:text-gold">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="text-slate-500 hover:text-gold">
              Privacy Policy
            </Link>
            .
          </p>
        )}
        <p className="mt-3 text-center text-xs">
          <Link href="/" className="text-slate-600 hover:text-slate-400">
            ← Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}
