"use client";

import { useEffect, useState } from "react";
import { useCustomization } from "@/components/CustomizationProvider";
import type { Title } from "@/lib/types";

const STORAGE_KEY = "watchlist:quick-start-hidden";

export default function QuickStartGuide({
  titles,
  missingCount,
  fetching,
  onAdd,
  onFetch,
  onBrowse,
  onRate,
}: {
  titles: Title[];
  missingCount: number;
  fetching: boolean;
  onAdd: () => void;
  onFetch: () => void;
  onBrowse: () => void;
  onRate: (title: Title) => void;
}) {
  const custom = useCustomization();
  const [hidden, setHidden] = useState<boolean | null>(null);

  useEffect(() => {
    try {
      setHidden(localStorage.getItem(STORAGE_KEY) === "true");
    } catch {
      setHidden(false);
    }
  }, []);

  function toggle(value: boolean) {
    setHidden(value);
    try {
      localStorage.setItem(STORAGE_KEY, String(value));
    } catch {
      // The guide still works when browser storage is unavailable.
    }
  }

  const unrated = titles.find(
    (title) =>
      (title.status === "finished" || title.status === "dropped") &&
      !title.rating,
  );
  const steps = [
    {
      title: "Add your first titles",
      description: titles.length
        ? `${titles.length} title${titles.length === 1 ? "" : "s"} on your list. Keep the ideas coming.`
        : "Start with a movie or series you want to watch.",
      action: titles.length ? "Add another title" : "+ Add first title",
      complete: titles.length > 0,
      onClick: onAdd,
      disabled: false,
    },
    {
      title: "Fill in the details",
      description: missingCount
        ? `${missingCount} title${missingCount === 1 ? " needs" : "s need"} artwork or other details.`
        : "Fetch posters, trailers, and IMDb info for your titles.",
      action: fetching ? "Fetching details…" : "Go fetch",
      complete: titles.length > 0 && missingCount === 0,
      onClick: onFetch,
      disabled: !titles.length || fetching,
    },
    {
      title: "Pick something to watch",
      description: `Browse ${custom.columns.ready.label}. Move a pick to ${custom.columns.watching.label} when you start.`,
      action: `Browse ${custom.columns.ready.label}`,
      complete: titles.some((title) =>
        ["watching", "finished", "dropped"].includes(title.status),
      ),
      onClick: onBrowse,
      disabled: false,
    },
    {
      title: "Rate what you watched",
      description: `Move a title to ${custom.columns.finished.label} or ${custom.columns.dropped.label}, then save how you felt about it.`,
      action: unrated ? "Rate a watched title" : "Finish a title to rate it",
      complete: titles.some((title) => title.rating !== null),
      onClick: () => {
        if (unrated) onRate(unrated);
      },
      disabled: !unrated,
    },
  ];

  if (hidden === null) return null;
  if (hidden)
    return (
      <div className="mb-4">
        <button
          className="btn btn-ghost btn-sm text-wl-muted"
          onClick={() => toggle(false)}
        >
          Show quick start guide
        </button>
      </div>
    );

  return (
    <section
      aria-labelledby="quick-start-heading"
      className="quick-start-guide mb-6 rounded-xl border border-gold/15 bg-gradient-to-br from-gold/[0.06] to-panel p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-wl-muted">
            Quick start guide
          </p>
          <h2
            id="quick-start-heading"
            className="mt-1 text-base font-semibold text-wl-strong"
          >
            Make the most of your watch list in 4 steps
          </h2>
        </div>
        <button
          className="btn btn-ghost btn-sm text-gold"
          onClick={() => toggle(true)}
        >
          Got it, hide guide
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {steps.map((step, index) => (
          <div
            key={step.title}
            className={`flex flex-col rounded-lg border p-4 ${step.complete ? "border-emerald-400/25 bg-emerald-400/[0.04]" : "border-wl-line bg-panel/80"}`}
          >
            <h3 className="flex items-center gap-2 text-sm font-semibold text-wl-strong">
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] ${step.complete ? "bg-emerald-400/15 text-wl-success" : "bg-wl-hover text-wl-muted"}`}
              >
                <span aria-hidden="true">
                  {step.complete ? "✓" : index + 1}
                </span>
                <span className="sr-only">
                  Step {index + 1}
                  {step.complete ? ", complete" : ""}
                </span>
              </span>
              {step.title}
            </h3>
            <p className="mb-4 mt-2 text-sm leading-relaxed text-wl-muted">
              {step.description}
            </p>
            <button
              onClick={step.onClick}
              disabled={step.disabled}
              className="mt-auto self-start rounded text-sm font-semibold text-gold transition hover:text-amber-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold disabled:cursor-default disabled:text-wl-subtle"
            >
              {step.action}
              {!step.disabled && <span aria-hidden="true"> →</span>}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
