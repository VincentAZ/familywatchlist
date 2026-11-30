"use client";

import { useEffect, useState } from "react";
import JoinHouseholdDialog, {
  type LeavingBehind,
} from "@/components/JoinHouseholdDialog";

type MyInvite = {
  id: string;
  householdName: string;
  invitedByName: string | null;
};

export default function InviteBanner() {
  const [invites, setInvites] = useState<MyInvite[]>([]);
  const [leavingBehind, setLeavingBehind] = useState<LeavingBehind | null>(
    null,
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [joining, setJoining] = useState<MyInvite | null>(null);

  useEffect(() => {
    fetch("/api/household")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j) return;
        setInvites(j.myInvites ?? []);
        setLeavingBehind(j.leavingBehind ?? null);
      })
      .catch(() => {});
  }, []);

  async function act(
    id: string,
    action: "accept" | "decline",
    bringTitles = false,
  ) {
    setBusy(id);
    const res = await fetch("/api/invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, bringTitles }),
    });
    setBusy(null);
    if (action === "accept") {
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.error ?? "Couldn't join. Please try again.");
      }
      window.location.reload(); // household changed — reload everything
    } else {
      setInvites((prev) => prev.filter((i) => i.id !== id));
    }
  }

  if (invites.length === 0) return null;

  return (
    <div className="space-y-2">
      {joining && (
        <JoinHouseholdDialog
          householdName={joining.householdName}
          invitedByName={joining.invitedByName}
          leavingBehind={leavingBehind}
          onClose={() => setJoining(null)}
          onJoin={(bring) => act(joining.id, "accept", bring)}
        />
      )}
      {invites.map((inv) => (
        <div
          key={inv.id}
          className="flex flex-wrap items-center gap-3 rounded-xl border border-gold/30 bg-gold/[0.08] px-4 py-3"
        >
          <span className="text-sm text-wl-text">
            💌{" "}
            <span className="font-semibold text-wl-strong">
              {inv.invitedByName ?? "Someone"}
            </span>{" "}
            invited you to join{" "}
            <span className="font-semibold text-wl-strong">
              {inv.householdName}
            </span>{" "}
            and share their watchlist.
          </span>
          <div className="ml-auto flex gap-2">
            <button
              className="btn btn-primary btn-sm"
              disabled={busy === inv.id}
              onClick={() => setJoining(inv)}
            >
              Join household
            </button>
            <button
              className="btn btn-sm"
              disabled={busy === inv.id}
              onClick={() => act(inv.id, "decline")}
            >
              Decline
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
