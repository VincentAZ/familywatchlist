// Google's adsbygoogle.js exposes a push queue on window; the ad components
// (AdBanner, GuideAd) push to it to fill their <ins> slots.
interface Window {
  adsbygoogle?: unknown[];
}
