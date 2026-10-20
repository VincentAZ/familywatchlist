import { getSessionUser } from "@/lib/session";
import { entitlements } from "@/lib/billing";
import PublicHeader from "@/components/PublicHeader";
import AdSenseScript from "@/components/AdSenseScript";

export const dynamic = "force-dynamic";

/**
 * Should this request load the AdSense script? These are the public content
 * pages (landing, guides) — the only logged-out surfaces allowed to carry
 * ads. Logged-out visitors: yes. Signed-in users: only when their plan shows
 * ads, so Premium stays ad-free here too. Best-effort: on any failure we
 * render without ads rather than 500 an SEO-critical public page.
 */
async function shouldLoadAds(): Promise<boolean> {
  if (!process.env.NEXT_PUBLIC_ADSENSE_CLIENT) return false;
  try {
    const user = await getSessionUser();
    return user ? entitlements(user).showAds : true;
  } catch {
    return false;
  }
}

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const loadAds = await shouldLoadAds();
  return (
    <>
      {loadAds && <AdSenseScript />}
      <PublicHeader />
      {children}
    </>
  );
}
