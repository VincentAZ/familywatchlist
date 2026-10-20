"use client";
import { TYPE_LABELS, type TitleType } from "@/lib/types";
import type { WatchlistController } from "./useWatchlist";

/** Filters persist with the controller, including in layouts without their original controls. */
export default function ActiveFilters({ c }: { c: WatchlistController }) {
  const labels = [
    c.typeFilter !== "all" ? TYPE_LABELS[c.typeFilter as TitleType] : null,
    c.quickFilter === "all"
      ? null
      : c.quickFilter === "out_now"
        ? "Out now"
        : c.quickFilter === "missing_meta"
          ? "Missing metadata"
          : `Added by ${c.quickFilter}`,
  ].filter(Boolean);
  if (!labels.length) return null;
  return (
    <div
      className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-wl-line bg-panel p-3 text-sm"
      aria-label="Active filters"
    >
      <span>Showing: {labels.join(" · ")}</span>
      <button
        className="underline"
        onClick={() => {
          c.setTypeFilter("all");
          c.setQuickFilter("all");
        }}
      >
        Clear extra filters
      </button>
    </div>
  );
}
