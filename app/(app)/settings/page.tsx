import SettingsPanel from "@/components/SettingsPanel";
import AdminPanel from "@/components/AdminPanel";
import BillingSection from "@/components/BillingSection";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <SettingsPanel />
      <div className="mx-auto mt-6 max-w-2xl space-y-6">
        <BillingSection />
        <AdminPanel />
      </div>
    </>
  );
}
