import Script from "next/script";

// The AdSense loader. Rendered only by layouts whose screens may carry ads —
// the (public) content pages and the (app) shell for ad-supported plans — so
// auth, legal, error and not-found screens never load it (AdSense forbids ads
// on screens without publisher content). `next/script` dedupes by id/src, so
// navigating between the two layouts loads the script exactly once. Must stay
// `afterInteractive`: `beforeInteractive` is only allowed in the root layout.

const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

export default function AdSenseScript() {
  if (!ADSENSE_CLIENT) return null;
  return (
    <Script
      id="adsbygoogle-init"
      strategy="afterInteractive"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
      crossOrigin="anonymous"
    />
  );
}
