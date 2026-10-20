"use client";
import { useState } from "react";
import { Modal } from "@/components/ui";
import { RATING_META, type Rating, type Title } from "@/lib/types";

/** Pick the season explicitly; the show rating remains a server-derived summary. */
export default function SeasonRatingDialog({
  title,
  rating,
  onSave,
  onClose,
}: {
  title: Title;
  rating: Rating;
  onSave: (season: number, rating: Rating | null) => Promise<unknown>;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seasons = title.seasons ?? [];
  const season = seasons.find((s) => s.seasonNumber === selected);
  const clearing = season?.rating === rating;
  async function save() {
    if (!season || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSave(season.seasonNumber, clearing ? null : rating);
      onClose();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Couldn't save the rating. Please retry.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={`Rate a season of ${title.title}`}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <p className="mb-4 text-sm text-wl-muted">
        Choose which season to rate {RATING_META[rating].label}. The household
        rating combines your season ratings.
      </p>
      <fieldset disabled={busy} className="space-y-2">
        <legend className="sr-only">Season to rate</legend>
        {seasons.map((s) => (
          <label
            key={s.seasonNumber}
            className="flex cursor-pointer items-center gap-3 rounded-lg border border-wl-line p-3 text-sm"
          >
            <input
              type="radio"
              name="season-rating"
              value={s.seasonNumber}
              checked={selected === s.seasonNumber}
              onChange={() => setSelected(s.seasonNumber)}
            />
            <span>Season {s.seasonNumber}</span>
            <span className="ml-auto text-wl-muted">
              {s.rating ? RATING_META[s.rating].label : "Not rated"}
            </span>
          </label>
        ))}
      </fieldset>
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
          disabled={!season || busy}
          onClick={save}
        >
          {busy
            ? "Saving…"
            : clearing
              ? "Clear season rating"
              : "Save season rating"}
        </button>
      </div>
    </Modal>
  );
}
