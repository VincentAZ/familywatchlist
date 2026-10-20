"use client";
import { useEffect, useState } from "react";
import { useCustomization } from "@/components/CustomizationProvider";
import TitleCard from "@/components/TitleCard";
import { ordered } from "@/lib/watchlist-order";
import type { Status, Title } from "@/lib/types";
import type { WatchlistController } from "./useWatchlist";
// Static class names per visible-column count so Tailwind generates them.
const GRID_COLS: Record<number, string> = {
  1: "lg:grid-cols-1",
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
  5: "lg:grid-cols-5",
};

function DropLine({ className = "" }: { className?: string }) {
  return (
    <div
      className={`h-0.5 rounded-full bg-gold shadow-[0_0_8px_rgba(212,175,55,0.6)] ${className}`}
    />
  );
}

/**
 * Column title with click-to-rename (like renaming a file in Explorer): click
 * turns the label into an input in place, Enter/blur commits, Esc cancels.
 * Saves through PATCH /api/customization, which records a restorable version,
 * then customization:refresh syncs everyone. The just-typed name is shown
 * optimistically until the refreshed config catches up.
 */
function ColumnTitle({
  status,
  label,
  emoji,
}: {
  status: Status;
  label: string;
  emoji: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    if (pending !== null && label === pending) setPending(null);
  }, [label, pending]);

  const shown = pending ?? label;

  async function commit() {
    const next = (draft ?? "").trim();
    setDraft(null);
    if (!next || next === shown) return;
    setPending(next);
    try {
      const res = await fetch("/api/customization", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ column: status, label: next }),
      });
      if (res.ok)
        window.dispatchEvent(new CustomEvent("customization:refresh"));
      else setPending(null);
    } catch {
      setPending(null);
    }
  }

  return (
    <h2 className="text-base font-semibold text-wl-strong">
      {emoji ? `${emoji} ` : ""}
      {draft === null ? (
        <button
          type="button"
          className="-mx-1 cursor-text rounded px-1 text-left transition hover:bg-wl-hover"
          title="Click to rename this column"
          onClick={() => setDraft(shown)}
        >
          {shown}
        </button>
      ) : (
        <input
          className="-mx-1 w-full max-w-52 rounded border border-gold/50 bg-transparent px-1 font-semibold text-wl-strong outline-none"
          value={draft}
          maxLength={40}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setDraft(null);
          }}
        />
      )}
    </h2>
  );
}

export default function ClassicLayout({ c }: { c: WatchlistController }) {
  const custom = useCustomization();
  const { query } = c;
  const [dragOver, setDragOver] = useState<{
    status: Status;
    index: number;
  } | null>(null);
  function onDrop(e: React.DragEvent, status: Status, items: Title[]) {
    e.preventDefault();
    const index = dragOver?.status === status ? dragOver.index : items.length;
    setDragOver(null);
    const id = e.dataTransfer.getData("text/watchlist-id");
    const title = c.titles?.find((t) => t.id === id);
    if (!title) return;
    const anchor = items[index]
      ? { id: items[index].id, side: "before" as const }
      : items.length
        ? { id: items[items.length - 1].id, side: "after" as const }
        : ("last" as const);
    if (typeof anchor === "object" && anchor.id === title.id) return;
    c.move(title, status, anchor);
  }
  return (
    <div className="classic-layout">
      <div
        className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${
          GRID_COLS[
            c.statusFilter === "all"
              ? custom.columnOrder.filter((s) => !custom.columns[s].hidden)
                  .length
              : 1
          ] ?? "lg:grid-cols-5"
        } lg:gap-3`}
      >
        {custom.columnOrder
          .filter(
            (status) =>
              !custom.columns[status].hidden &&
              (c.statusFilter === "all" || c.statusFilter === status),
          )
          .map((status) => {
            const meta = custom.columns[status];
            const items = ordered(c.filtered ?? [], status);
            return (
              <section
                key={status}
                id={`board-${status}`}
                tabIndex={-1}
                aria-label={meta.label}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver((d) =>
                    d && d.status === status
                      ? d
                      : { status, index: items.length },
                  );
                }}
                data-drag-target={dragOver?.status === status}
                onDragLeave={(e) => {
                  if (
                    !e.currentTarget.contains(e.relatedTarget as Node | null)
                  )
                    setDragOver((d) =>
                      d && d.status === status ? null : d,
                    );
                }}
                onDrop={(e) => onDrop(e, status, items)}
                className={`card flex min-h-40 min-w-0 scroll-mt-20 flex-col overflow-hidden transition focus-visible:outline-2 focus-visible:outline-gold ${
                  dragOver?.status === status ? "ring-2 ring-gold/60" : ""
                }`}
              >
                <div className="h-1" style={{ backgroundColor: meta.color }} />
                <header className="flex items-baseline justify-between px-4 pb-2 pt-3">
                  <div className="min-w-0 flex-1">
                    <ColumnTitle
                      status={status}
                      label={meta.label}
                      emoji={meta.emoji}
                    />
                    <p className="text-xs text-wl-subtle">{meta.hint}</p>
                  </div>
                  <span className="rounded-full bg-wl-hover px-2.5 py-0.5 text-sm text-wl-muted">
                    {items.length}
                  </span>
                </header>
                <div className="flex-1 space-y-2.5 overflow-y-auto p-2.5">
                  {items.length === 0 ? (
                    <>
                      {dragOver?.status === status && <DropLine />}
                      <p className="px-2 py-8 text-center text-sm text-wl-subtle">
                        {query
                          ? "No matches here"
                          : "Drag titles here, or use a card's ⋯ menu"}
                      </p>
                    </>
                  ) : (
                    items.map((t, i) => (
                      <div
                        key={t.id}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const rect = e.currentTarget.getBoundingClientRect();
                          const before = e.clientY < rect.top + rect.height / 2;
                          const index = before ? i : i + 1;
                          setDragOver((d) =>
                            d && d.status === status && d.index === index
                              ? d
                              : { status, index },
                          );
                        }}
                      >
                        {dragOver?.status === status &&
                          dragOver.index === i && (
                            <DropLine className="mb-2.5" />
                          )}
                        <TitleCard {...c.cardProps(t, items)} />
                        {i === items.length - 1 &&
                          dragOver?.status === status &&
                          dragOver.index === items.length && (
                            <DropLine className="mt-2.5" />
                          )}
                      </div>
                    ))
                  )}
                </div>
              </section>
            );
          })}
      </div>
    </div>
  );
}
