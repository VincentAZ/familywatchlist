import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { entitlements } from "@/lib/billing";
import { getActiveCustomization, listMembers } from "@/lib/repo";
import HouseholdIdentityProvider from "@/components/watchlist/HouseholdIdentity";
import AppearanceProvider from "@/components/AppearanceProvider";
import Nav from "@/components/Nav";
import ChatDrawer from "@/components/ChatDrawer";
import AdBanner from "@/components/AdBanner";
import AdSenseScript from "@/components/AdSenseScript";
import CustomizationProvider from "@/components/CustomizationProvider";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  // Tier gates, resolved server-side once per request. The chat API enforces
  // its own gate too — these props only shape what the UI offers.
  const ent = entitlements(user);

  // Household "vibe customization": rendered as CSS variables. The inline
  // <style> makes the first paint use the household's theme (no flash);
  // CustomizationProvider takes over for live changes after hydration.
  const [{ config }, members] = await Promise.all([
    getActiveCustomization(user.householdId),
    listMembers(user.householdId),
  ]);

  return (
    <HouseholdIdentityProvider
      value={{
        householdName: user.householdName,
        name: user.name || user.email,
        image: user.image,
        role: user.role,
        plan: ent.plan,
        billingOn: ent.billingOn,
        members: members.map((m) => ({
          id: m.id,
          name: m.name || "Household member",
        })),
      }}
    >
      <CustomizationProvider initial={config}>
        <AppearanceProvider initial={user.appearance}>
          <Nav
            user={{
              name: user.name,
              email: user.email,
              image: user.image,
              householdName: user.householdName,
            }}
            plan={ent.plan}
            billingOn={ent.billingOn}
          />
          {ent.showAds && (
            <>
              <AdSenseScript />
              <AdBanner />
            </>
          )}
          <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-24 pt-6 sm:px-6">
            {children}
          </main>
          <ChatDrawer locked={!ent.assistant} trialRemaining={ent.trialRemaining} />
        </AppearanceProvider>
      </CustomizationProvider>
    </HouseholdIdentityProvider>
  );
}
