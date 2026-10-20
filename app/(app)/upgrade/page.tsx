import { Suspense } from "react";
import UpgradePanel from "@/components/UpgradePanel";
import { Spinner } from "@/components/ui";

export const metadata = { title: "Plans" };

export default function UpgradePage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2 py-16 text-slate-400">
          <Spinner /> Loading plans…
        </div>
      }
    >
      <UpgradePanel />
    </Suspense>
  );
}
