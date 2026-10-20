"use client";
import FableIcon from "./FableIcon";
import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Circle,
  Compass,
  Eye,
  EyeOff,
  Plus,
  Play,
  RefreshCw,
  Sparkles,
  Star,
  X,
} from "./ReferenceIcons";
import { useAppearance } from "@/components/AppearanceProvider";
import { useCustomization } from "@/components/CustomizationProvider";
import type { WatchlistController } from "./useWatchlist";

export default function ReferenceGuide({ c }: { c: WatchlistController }) {
  const { appearance } = useAppearance();
  const custom = useCustomization();
  const [hidden, setHidden] = useState<boolean | null>(null);
  function toggle(value: boolean) {
    setHidden(value);
    try {
      localStorage.setItem("watchlist:quick-start-hidden", String(value));
    } catch {}
  }
  useEffect(() => {
    try {
      setHidden(
        localStorage.getItem("watchlist:quick-start-hidden") === "true",
      );
    } catch {
      setHidden(false);
    }
    const show = () => toggle(false);
    window.addEventListener("watchlist:show-guide", show);
    return () => window.removeEventListener("watchlist:show-guide", show);
  }, []);
  const titles = c.titles ?? [];
  const candidate = titles.find(
    (t) => ["finished", "dropped"].includes(t.status) && !t.rating,
  );
  const steps = [
    {
      title: "Add your first title",
      short: "Add a title",
      description:
        "Search IMDb or enter a show or movie your household wants to track.",
      done: titles.length > 0,
      icon: Plus,
      action: "Add a title",
      run: () => {
        c.setAddStatus("ready");
        c.setAdding(true);
      },
      disabled: false,
    },
    {
      title: "Fill in details",
      short: "Fill in details",
      description:
        "Sweep the list to automatically pull posters, trailers, plots & ratings.",
      done: titles.length > 0 && c.missingCount === 0,
      icon: RefreshCw,
      action: c.fetching ? "Fetching…" : "Run Go fetch",
      run: c.goFetch,
      disabled: !titles.length || Boolean(c.fetching),
    },
    {
      title: "Pick something to watch",
      short: "Pick a watch",
      description: `Browse ${custom.columns.ready.label}, watch a trailer, and move tonight’s pick to ${custom.columns.watching.label}.`,
      done: titles.some((t) => ["ready", "watching"].includes(t.status)),
      icon: Play,
      action: `Go to ${custom.columns.ready.label}`,
      run: () => {
        c.setQuery("");
        c.setQuickFilter("all");
        c.setStatusFilter("ready");
      },
      disabled: false,
    },
    {
      title: "Rate something you watched",
      short: "Leave a rating",
      description:
        "Mark a finished or stopped title as Loved!!, Liked, or Not for me.",
      done: titles.some((t) => t.rating),
      icon: Star,
      action: "Rate a watched title",
      run: () =>
        candidate
          ? c.setRatePrompt({ title: candidate })
          : c.setStatusFilter("finished"),
      disabled: false,
    },
  ];
  const complete = steps.filter((s) => s.done).length;
  const astra = appearance.layout === "spotlight",
    fable = appearance.layout === "shelves";
  if (hidden === null) return null;
  if (hidden)
    return (
      <div className="ref-guide-reveal">
        <button onClick={() => toggle(false)}>
          <Eye size={14} />
          Show quick start guide
        </button>
      </div>
    );
  return (
    <section
      className={`ref-guide ${astra ? "ref-astra-guide" : fable ? "ref-fable-guide" : "ref-argon-guide"}`}
      aria-label="Quick start guide"
    >
      <header>
        {fable ? (
          <>
            <h2>Quick start</h2>
            <span className="ref-guide-progress">{complete} of 4 done</span>
          </>
        ) : (
          <div className="ref-guide-heading">
            <span className="ref-guide-symbol">
              {astra ? <Compass size={18} /> : <Sparkles size={16} />}
            </span>
            <div>
              <h2>
                {astra ? "Make yourself at home" : "Quick Start Guide"}
                {!astra && <span>{complete} of 4 complete</span>}
              </h2>
              <p>
                {astra
                  ? "Four little steps to a great movie night."
                  : "Four steps to get your household screening room humming"}
              </p>
            </div>
          </div>
        )}
        <button aria-label="Got it, hide guide" onClick={() => toggle(true)}>
          {astra ? (
            <X size={15} />
          ) : (
            <>
              <EyeOff size={14} />
              {fable ? "Hide" : "Hide guide"}
            </>
          )}
        </button>
      </header>
      <div className="ref-guide-steps">
        {steps.map((s, i) =>
          astra ? (
            <button
              key={s.short}
              className={s.done ? "done" : ""}
              onClick={s.run}
              disabled={s.disabled}
            >
              <span>{s.done ? <Check size={12} /> : i + 1}</span>
              {s.short}
            </button>
          ) : fable ? (
            <div
              key={s.title}
              className={`ref-guide-step ${s.done ? "done" : "todo"}`}
            >
              <span className="ref-step-number">
                {s.done ? <FableIcon name="check" /> : i + 1}
              </span>
              <div>
                <h3>{s.title}</h3>
                {s.done ? (
                  <p>Done</p>
                ) : (
                  <button onClick={s.run} disabled={s.disabled}>
                    {i === 1 ? `Go fetch ${c.missingCount} titles` : s.action}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              key={s.title}
              className={`ref-guide-step ${s.done ? "done" : "todo"}`}
            >
              <div>
                <h3>
                  {i + 1}. {s.title}
                  {i === 1 && " (Go fetch)"}
                  {s.done ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                </h3>
                <p>{s.description}</p>
              </div>
              <button onClick={s.run} disabled={s.disabled}>
                <s.icon size={12} />
                {s.action}
              </button>
            </div>
          ),
        )}
      </div>
    </section>
  );
}
