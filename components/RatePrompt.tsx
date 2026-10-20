"use client";

import { Modal } from "@/components/ui";
import { RATINGS, RATING_META, type Title } from "@/lib/types";
import { useCustomization } from "@/components/CustomizationProvider";
import { useState } from "react";

export default function RatePrompt({
  title,
  seasonNumber,
  onClose,
  onRated,
  onRate,
}: {
  title: Title;
  seasonNumber?: number;
  onClose: () => void;
  onRated: () => void;
  onRate?: (rating: (typeof RATINGS)[number]) => Promise<void>;
}) {
  const custom = useCustomization();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function rate(r: (typeof RATINGS)[number]) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (onRate) await onRate(r);
      else {
        const res = await fetch(
          seasonNumber != null
            ? `/api/titles/${title.id}/seasons/${seasonNumber}`
            : `/api/titles/${title.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ rating: r }),
          },
        );
        if (!res.ok) {
          const j = await res.json().catch(() => null);
          throw new Error(
            j?.error ?? "Couldn't save your rating. Please try again.",
          );
        }
      }
      onRated();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Connection lost. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const label =
    seasonNumber != null
      ? `Season ${seasonNumber}`
      : custom.columns[title.status].label;

  return (
    <Modal title={`Moved to ${label}`} onClose={onClose}>
      <p className="text-sm text-wl-muted">
        How was{" "}
        <span className="font-semibold text-wl-strong">
          {title.title}
          {seasonNumber != null ? ` · S${seasonNumber}` : ""}
        </span>
        ?
      </p>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {RATINGS.map((r) => (
          <button
            key={r}
            disabled={busy}
            className="btn flex-col gap-1 py-4 text-base"
            onClick={() => rate(r)}
          >
            <span className="text-2xl">{RATING_META[r].emoji}</span>
            {RATING_META[r].label}
          </button>
        ))}
      </div>
      {error && (
        <p className="mt-3 text-sm text-wl-danger" role="alert">
          {error}
        </p>
      )}
      <button
        className="btn btn-ghost mt-3 w-full text-wl-muted"
        onClick={onClose}
      >
        Skip for now
      </button>
    </Modal>
  );
}
