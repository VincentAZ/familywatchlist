"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

type Billing = {
  enabled: boolean;
  plan: "free" | "plus" | "premium";
  complimentary: boolean;
  hasCustomer: boolean;
  credits: { balance: number; usedThisPeriod: number } | null;
  trial: { credits: number; remaining: number | null };
};

const PLAN_LABEL: Record<Billing["plan"], string> = {
  free: "Free",
  plus: "Plus (retired plan)",
  premium: "Premium — AI assistant",
};

export default function BillingSection() {
  const [billing, setBilling] = useState<Billing | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/billing")
      .then((r) => (r.ok ? r.json() : null))
      .then(setBilling)
      .catch(() => setBilling(null));
  }, []);

  async function portal() {
    setBusy(true);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const j = await res.json().catch(() => null);
      if (res.ok && j?.url) window.location.assign(j.url);
    } finally {
      setBusy(false);
    }
  }

  // Billing off (self-hosted without Stripe) → nothing to manage, hide the card.
  if (!billing || !billing.enabled) return null;

  return (
    <section className="card p-4">
      <h2 className="text-sm font-semibold text-wl-strong">Plan & billing</h2>
      <p className="mt-2 text-sm text-wl-muted">
        You're on <b className="text-gold">{PLAN_LABEL[billing.plan]}</b>
        {billing.complimentary && (
          <span className="text-wl-subtle"> (complimentary — app admin)</span>
        )}
        .
      </p>
      {billing.trial.remaining != null && (
        <p className="mt-1 text-sm text-wl-muted">
          Assistant trial:{" "}
          <b className="text-wl-strong">{billing.trial.remaining}</b> of{" "}
          {billing.trial.credits} free credits left
        </p>
      )}
      {billing.credits && (
        <p className="mt-1 text-sm text-wl-muted">
          AI credits:{" "}
          <b className="text-wl-strong">
            {Math.max(0, billing.credits.balance)}
          </b>{" "}
          left · {billing.credits.usedThisPeriod} used this period ·{" "}
          <Link href="/upgrade" className="text-gold hover:underline">
            Top off
          </Link>
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Link className="btn" href="/upgrade">
          {billing.plan === "premium" ? "View plans" : "⭐ Upgrade"}
        </Link>
        {billing.hasCustomer && (
          <button className="btn" onClick={portal} disabled={busy}>
            Manage subscription ↗
          </button>
        )}
      </div>
    </section>
  );
}
