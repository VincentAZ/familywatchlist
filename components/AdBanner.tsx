"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Ad surface for the free tier. The (app) layout only renders this (plus the
// AdSense loader script) for users whose plan shows ads, so no plan logic
// lives here. This component renders an explicit banner unit when a slot is
// configured (NEXT_PUBLIC_ADSENSE_CLIENT + _SLOT); with just the client id we
// show a house ad as an upgrade nudge instead.

const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
const ADSENSE_SLOT = process.env.NEXT_PUBLIC_ADSENSE_SLOT;

function AdSenseUnit() {
  useEffect(() => {
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      /* blocked or script not ready — the empty slot collapses */
    }
  }, []);

  return (
    <ins
      className="adsbygoogle block"
      style={{ display: "block", minHeight: 90 }}
      data-ad-client={ADSENSE_CLIENT}
      data-ad-slot={ADSENSE_SLOT}
      data-ad-format="horizontal"
      data-full-width-responsive="true"
    />
  );
}

function HouseAd() {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gold/25 bg-gradient-to-r from-gold/10 via-panel to-panel px-4 py-3">
      <span className="text-xl">🍿</span>
      <p className="min-w-0 flex-1 text-sm text-slate-300">
        <span className="font-semibold text-white">Want a hand picking tonight&apos;s watch?</span>{" "}
        Premium unlocks the AI assistant with monthly credits included.
      </p>
      <Link href="/upgrade" className="btn btn-primary btn-sm shrink-0">
        See plans
      </Link>
    </div>
  );
}

export default function AdBanner() {
  const pathname = usePathname();
  if (pathname?.startsWith("/upgrade")) return null; // no ads on the pricing page

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-4 sm:px-6">
      {/* AdSense permits only "Advertisements" or "Sponsored Links" as labels. */}
      <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-slate-600">
        Advertisements
      </p>
      {ADSENSE_CLIENT && ADSENSE_SLOT ? <AdSenseUnit /> : <HouseAd />}
    </div>
  );
}
