"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Spinner } from "@/components/ui";

type PlanPrice = {
  plan: "premium";
  amount: number | null;
  currency: string;
  interval: string;
};

type CreditPack = {
  priceId: string;
  credits: number;
  amount: number | null;
  currency: string;
};

type Credits = {
  balance: number;
  monthlyIncluded: number;
  usedThisPeriod: number;
  packs: CreditPack[];
};

type Billing = {
  enabled: boolean;
  plan: "free" | "plus" | "premium";
  complimentary: boolean;
  storedPlan: "free" | "plus" | "premium";
  expiresAt: number | null;
  hasSubscription: boolean;
  hasCustomer: boolean;
  prices: PlanPrice[];
  credits: Credits | null;
  premiumCredits?: number | null;
  trial: { credits: number; remaining: number | null };
};

function money(amount: number, currency: string): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
  }).format(amount / 100);
}

function priceLabel(p: PlanPrice | undefined): string {
  if (!p || p.amount == null) return "—";
  return `${money(p.amount, p.currency)}/${p.interval === "year" ? "yr" : "mo"}`;
}

const TIERS: Array<{
  id: "free" | "premium";
  name: string;
  tagline: string;
  features: string[];
}> = [
  {
    id: "free",
    name: "Free",
    tagline: "Everything you need to track together",
    features: [
      "Shared household watchlist",
      "IMDb search & posters",
      "No ads",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    tagline: "The full experience",
    features: [
      "Everything in Free",
      "AI assistant: picks for tonight from what you loved",
      "Add, move & rate titles by chatting",
    ],
  },
];

export default function UpgradePanel() {
  const router = useRouter();
  const params = useSearchParams();
  const [billing, setBilling] = useState<Billing | null>(null);
  const [busy, setBusy] = useState<string | null>(null); // plan id or "portal"
  const [banner, setBanner] = useState<{
    kind: "ok" | "err" | "wait";
    text: string;
  } | null>(
    params.get("canceled")
      ? { kind: "err", text: "Checkout canceled — no charge was made." }
      : null,
  );

  const load = useCallback(async () => {
    const res = await fetch("/api/billing");
    if (res.ok) setBilling(await res.json());
  }, []);

  // Coming back from Stripe: verify the session server-side, then refresh.
  useEffect(() => {
    const sessionId = params.get("session_id");
    if (params.get("success") && sessionId) {
      setBanner({ kind: "wait", text: "Finishing up your purchase…" });
      (async () => {
        const res = await fetch("/api/billing/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId }),
        });
        const j = await res.json().catch(() => null);
        if (res.ok && j?.activated) {
          setBanner(
            j.kind === "credits"
              ? {
                  kind: "ok",
                  text: `Added ${j.credits} AI credits to your account. 🎉`,
                }
              : {
                  kind: "ok",
                  text: "You're on Premium now — enjoy! 🎉",
                },
          );
        } else {
          setBanner({
            kind: "err",
            text:
              j?.error ??
              "Payment received — activation is finishing in the background. Refresh in a minute.",
          });
        }
        await load();
        router.refresh(); // update nav badge / ads / assistant lock
        window.history.replaceState(null, "", "/upgrade");
      })();
    } else {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function checkout(plan: "premium") {
    setBusy(plan);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const j = await res.json().catch(() => null);
      if (res.ok && j?.url) window.location.assign(j.url);
      else
        setBanner({
          kind: "err",
          text: j?.error ?? "Couldn't start checkout.",
        });
    } finally {
      setBusy(null);
    }
  }

  async function buyPack(priceId: string) {
    setBusy(priceId);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pack: priceId }),
      });
      const j = await res.json().catch(() => null);
      if (res.ok && j?.url) window.location.assign(j.url);
      else
        setBanner({
          kind: "err",
          text: j?.error ?? "Couldn't start checkout.",
        });
    } finally {
      setBusy(null);
    }
  }

  async function portal() {
    setBusy("portal");
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const j = await res.json().catch(() => null);
      if (res.ok && j?.url) window.location.assign(j.url);
      else
        setBanner({
          kind: "err",
          text: j?.error ?? "Couldn't open the billing portal.",
        });
    } finally {
      setBusy(null);
    }
  }

  if (!billing) {
    return (
      <div className="flex items-center gap-2 py-16 text-wl-muted">
        <Spinner /> Loading plans…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-wl-strong">Plans</h1>
        <p className="mt-1 text-sm text-wl-muted">
          The watchlist is free forever. Premium adds the AI assistant.
        </p>
      </div>

      {banner && (
        <p
          className={`rounded-lg border px-3 py-2 text-center text-sm ${
            banner.kind === "ok"
              ? "border-emerald-400/25 bg-emerald-500/10 text-wl-success"
              : banner.kind === "wait"
                ? "border-wl-line bg-wl-hover text-wl-muted"
                : "border-rose-500/30 bg-rose-500/10 text-wl-danger"
          }`}
        >
          {banner.kind === "wait" && <Spinner className="mr-2 align-[-2px]" />}
          {banner.text}
        </p>
      )}

      {!billing.enabled && (
        <p className="rounded-lg border border-wl-line bg-wl-hover px-3 py-2 text-center text-sm text-wl-muted">
          Billing isn't configured on this server, so every feature — assistant
          included — is free right now.
        </p>
      )}

      {billing.complimentary && (
        <p className="rounded-lg border border-gold/25 bg-gold/10 px-3 py-2 text-center text-sm text-gold">
          You're an app admin, so Premium is on the house.
        </p>
      )}

      <div className="mx-auto grid max-w-2xl gap-4 sm:grid-cols-2">
        {TIERS.map((tier) => {
          const price = billing.prices.find((p) => p.plan === tier.id);
          const isCurrent = billing.plan === tier.id;
          const highlight = tier.id === "premium";
          return (
            <div
              key={tier.id}
              className={`card flex flex-col p-5 ${highlight ? "border-gold/40 bg-gold/[0.04]" : ""}`}
            >
              <div className="flex items-baseline justify-between">
                <h2 className="text-base font-semibold text-wl-strong">
                  {tier.name}
                </h2>
                {highlight && (
                  <span className="rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold">
                    Best value
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-wl-subtle">{tier.tagline}</p>
              <p className="mt-3 text-2xl font-bold text-wl-strong">
                {tier.id === "free" ? "$0" : priceLabel(price)}
              </p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-wl-muted">
                {[
                  ...tier.features,
                  ...(tier.id === "free" && billing.trial.credits > 0
                    ? [
                        `Try the AI assistant: ${billing.trial.credits} free credits`,
                      ]
                    : []),
                  ...(tier.id === "premium" &&
                  (billing.credits?.monthlyIncluded ?? billing.premiumCredits)
                    ? [
                        `${billing.credits?.monthlyIncluded ?? billing.premiumCredits} AI credits of assistant usage / month`,
                      ]
                    : []),
                ].map((f) => (
                  <li key={f} className="flex gap-2">
                    <span
                      className={highlight ? "text-gold" : "text-wl-success"}
                    >
                      ✓
                    </span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5">
                {isCurrent ? (
                  <span className="btn w-full cursor-default justify-center opacity-60">
                    Current plan
                  </span>
                ) : tier.id === "free" ? (
                  <button
                    className="btn w-full justify-center"
                    disabled={
                      !billing.enabled || !billing.hasCustomer || busy !== null
                    }
                    onClick={portal}
                    title="Downgrades happen in the billing portal"
                  >
                    {busy === "portal" ? <Spinner /> : "Cancel in portal"}
                  </button>
                ) : (
                  <button
                    className={`btn w-full justify-center ${highlight ? "btn-primary" : ""}`}
                    disabled={
                      !billing.enabled || busy !== null || billing.complimentary
                    }
                    onClick={() => checkout("premium")}
                  >
                    {busy === tier.id ? (
                      <Spinner />
                    ) : billing.storedPlan !== "free" ? (
                      "Switch plan"
                    ) : (
                      `Get ${tier.name}`
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {billing.credits && (
        <div className="card p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-wl-strong">
              Your AI credits
            </h2>
            <span className="text-sm text-wl-muted">
              <span className="font-semibold text-wl-strong">
                {Math.max(0, billing.credits.balance)}
              </span>{" "}
              left · {billing.credits.usedThisPeriod} used this period
            </span>
          </div>
          {(() => {
            const used = billing.credits.usedThisPeriod;
            const pool = used + Math.max(0, billing.credits.balance);
            const pct =
              pool > 0 ? Math.min(100, Math.round((used / pool) * 100)) : 100;
            return (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-wl-hover">
                <div
                  className={`h-full rounded-full ${pct >= 90 ? "bg-rose-400" : "bg-gold"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            );
          })()}
          <p className="mt-2 text-xs text-wl-subtle">
            Premium includes {billing.credits.monthlyIncluded} credits every
            billing month. Top-off credits never expire and are used after your
            included ones.
          </p>
          {billing.credits.packs.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {billing.credits.packs.map((pack) => (
                <button
                  key={pack.priceId}
                  className="btn"
                  disabled={busy !== null}
                  onClick={() => buyPack(pack.priceId)}
                >
                  {busy === pack.priceId ? (
                    <Spinner />
                  ) : (
                    <>
                      +{pack.credits} credits
                      {pack.amount != null && (
                        <span className="ml-1 text-wl-muted">
                          · {money(pack.amount, pack.currency)}
                        </span>
                      )}
                    </>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {billing.hasCustomer && billing.enabled && (
        <div className="text-center">
          <button
            className="btn btn-ghost btn-sm text-wl-muted"
            onClick={portal}
            disabled={busy !== null}
          >
            Manage subscription, payment method & invoices ↗
          </button>
        </div>
      )}

      <p className="text-center text-xs text-wl-subtle">
        Subscriptions are handled by Stripe and renew monthly until canceled —
        cancel anytime from the billing portal. Plans cover your own account;
        other household members subscribe separately. By subscribing you agree
        to the{" "}
        <a href="/terms" className="text-wl-muted hover:text-gold">
          Terms of Service
        </a>
        .
      </p>
    </div>
  );
}
