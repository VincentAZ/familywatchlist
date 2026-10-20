"use client";
import { useState } from "react";

export default function VerifyEmail({
  verified = false,
  token,
}: {
  verified?: boolean;
  token?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(verified);
  const [message, setMessage] = useState("");
  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/me/verify-email${token ? "/confirm" : ""}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: token ? JSON.stringify({ token }) : undefined,
        },
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          result.error ?? "Couldn't verify your email. Try again.",
        );
      if (token || result.verified) {
        setDone(true);
        window.dispatchEvent(new Event("account:verified"));
      } else
        setMessage(
          "Check your inbox for a verification link. It expires in 30 minutes.",
        );
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Connection lost. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3" aria-label="Email verification">
      <p className="text-sm">
        {done
          ? "Your email is verified."
          : "Verify your email to accept household invitations and connect your Google account."}
      </p>
      {!done && (
        <button type="button" className="btn" disabled={busy} onClick={submit}>
          {busy
            ? "Please wait…"
            : token
              ? "Verify my email"
              : "Send verification email"}
        </button>
      )}
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
      {done && token && (
        <a className="btn btn-primary" href="/board">
          Continue to your watchlist
        </a>
      )}
    </section>
  );
}
