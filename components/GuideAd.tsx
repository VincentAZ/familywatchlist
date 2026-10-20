"use client";

import { useEffect } from "react";

// Manual ad unit for the public guide articles. Renders nothing unless both
// the client and a slot id are configured — no house-ad fallback here: the
// in-app upgrade nudge is meaningless to logged-out readers, and an empty
// labeled box would just be clutter. Uses its own slot when provided so
// content-page performance reports separately from the in-app banner.
//
// The slot must be an AdSense **In-article** unit (the <ins> below uses the
// fluid/in-article format, per Google's in-article snippet). The in-app
// banner's slot (NEXT_PUBLIC_ADSENSE_SLOT) is a plain Display unit instead.

const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
const ADSENSE_SLOT =
  process.env.NEXT_PUBLIC_ADSENSE_SLOT_GUIDES || process.env.NEXT_PUBLIC_ADSENSE_SLOT;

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
      style={{ display: "block", textAlign: "center", minHeight: 90 }}
      data-ad-client={ADSENSE_CLIENT}
      data-ad-slot={ADSENSE_SLOT}
      data-ad-layout="in-article"
      data-ad-format="fluid"
    />
  );
}

export default function GuideAd() {
  if (!ADSENSE_CLIENT || !ADSENSE_SLOT) return null;
  return (
    <div className="my-8">
      {/* AdSense permits only "Advertisements" or "Sponsored Links" as labels. */}
      <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-slate-600">
        Advertisements
      </p>
      <AdSenseUnit />
    </div>
  );
}
