"use client";

import { useState } from "react";
import { Modal } from "@/components/ui";

export type LeavingBehind = { titles: number; alone: boolean };

/**
 * Accepting an invite re-points the account at another household. The
 * current list doesn't follow by default, so the choice is made explicit
 * here: bring it along (only possible when nobody else shares it) or leave
 * it with the old household.
 */
export default function JoinHouseholdDialog({
  householdName,
  invitedByName,
  leavingBehind,
  onClose,
  onJoin,
}: {
  householdName: string;
  invitedByName: string | null;
  leavingBehind: LeavingBehind | null;
  onClose: () => void;
  onJoin: (bringTitles: boolean) => Promise<void>;
}) {
  const titles = leavingBehind?.titles ?? 0;
  const alone = leavingBehind?.alone ?? true;
  const canBring = titles > 0 && alone;
  const [bring, setBring] = useState(canBring);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const count = `${titles} title${titles === 1 ? "" : "s"}`;

  async function join() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onJoin(canBring && bring);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Couldn't join. Please try again.",
      );
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Join ${householdName}?`}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <p className="text-sm text-wl-muted">
        <span className="font-semibold text-wl-strong">
          {invitedByName ?? "Someone"}
        </span>{" "}
        invited you to share their list. You'll switch to it — one household
        per account.
      </p>
      {titles > 0 && (
        <fieldset disabled={busy} className="mt-4 space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wider text-wl-subtle">
            Your current {count}
          </legend>
          {canBring && (
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-wl-line p-3 text-sm">
              <input
                type="radio"
                name="bring-titles"
                className="mt-0.5"
                checked={bring}
                onChange={() => setBring(true)}
              />
              <span>
                <span className="font-medium text-wl-text">
                  Bring them along
                </span>
                <span className="block text-xs text-wl-subtle">
                  Moves your {count} into {householdName}. Anything they
                  already have stays as theirs.
                </span>
              </span>
            </label>
          )}
          <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-wl-line p-3 text-sm">
            <input
              type="radio"
              name="bring-titles"
              className="mt-0.5"
              checked={!bring || !canBring}
              onChange={() => setBring(false)}
            />
            <span>
              <span className="font-medium text-wl-text">
                Leave them behind
              </span>
              <span className="block text-xs text-wl-subtle">
                {alone
                  ? `They stay with your current household — and since you're its only member, nobody will be able to reach them.`
                  : `They stay with your current household for the people still in it.`}
              </span>
            </span>
          </label>
        </fieldset>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-wl-danger">
          {error}
        </p>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn" disabled={busy} onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn btn-primary"
          disabled={busy}
          onClick={join}
          data-autofocus
        >
          {busy ? "Joining…" : `Join ${householdName}`}
        </button>
      </div>
    </Modal>
  );
}
