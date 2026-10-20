"use client";

import { useState, type CSSProperties } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Calendar,
  ChevronsUp,
  Edit3,
  ExternalLink,
  Film,
  Heart,
  Info,
  Play,
  Plus,
  RefreshCw,
  Star,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Tv,
  User,
} from "./ReferenceIcons";
import Poster from "@/components/Poster";
import { useCustomization } from "@/components/CustomizationProvider";
import { DEFAULT_CUSTOMIZATION } from "@/lib/customization";
import { ordered } from "@/lib/watchlist-order";
import { deriveShowRating, isEpisodic } from "@/lib/seasons";
import {
  imdbLinkOrSearch,
  missingMeta,
  RATINGS,
  RATING_META,
  TYPE_LABELS,
  type Status,
  type Title,
} from "@/lib/types";
import type { WatchlistController } from "./useWatchlist";
import { isOutNow } from "@/lib/title-availability";

export const stageHints: Record<Status, string> = {
  staging: "On the radar — waiting for release day",
  ready: "Available now for tonight's feature",
  watching: "In progress across the household",
  finished: "Credits rolled — rate for future picks",
  dropped: "Started, then set aside",
};

export function BoardCard({
  title: t,
  items,
  c,
}: {
  title: Title;
  items: Title[];
  c: WatchlistController;
}) {
  const custom = useCustomization();
  const { cards } = custom;
  const actions = c.cardProps(t, items);
  const episodic = isEpisodic(t);
  const showRating = episodic ? deriveShowRating(t.seasons ?? []) : null;
  const ratable = t.status === "finished" || t.status === "dropped";
  const gaps = missingMeta(t);
  const gapLabels = gaps.map((g) =>
    g === "rating"
      ? "IMDb rating"
      : g === "imdb"
        ? "IMDb link"
        : g === "providers"
          ? "streaming services"
          : g,
  );
  const released = isOutNow(t, c.watch);
  function details(season?: number) {
    if (season !== undefined) actions.onSelectSeason(season);
    c.setDetailId(t.id);
  }
  return (
    <article
      className="title-card argon-card"
      data-title-id={t.id}
      aria-busy={actions.pending}
      draggable={!actions.pending}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/watchlist-id", t.id);
        e.dataTransfer.effectAllowed = "move";
      }}
    >
      <fieldset disabled={actions.pending}>
        {released && (
          <div className="argon-out-now">
            <div>
              <Sparkles size={14} />
              <span>Out now!{t.releaseDate ? ` (${t.releaseDate})` : ""}</span>
            </div>
            <button onClick={() => actions.onMove("ready")}>
              <span>
                Move to{" "}
                {custom.columns.ready.label ===
                DEFAULT_CUSTOMIZATION.columns.ready.label
                  ? "Ready"
                  : custom.columns.ready.label}
              </span>
              <ArrowRight size={12} />
            </button>
          </div>
        )}
        <div className="argon-card-body">
          {cards.posterSize !== "hidden" && (
            <div className={`argon-art size-${cards.posterSize}`}>
              <div className="argon-poster-wrap">
                <button
                  className="argon-poster"
                  aria-label={`Show ${t.title} details`}
                  onClick={() => details()}
                >
                  <Poster
                    title={t.title}
                    posterUrl={t.posterUrl}
                    type={t.type}
                    className="h-full w-full"
                    rounded="rounded-none"
                    fallbackStyle="cinema"
                    year={t.year}
                    onFailed={actions.onPosterFailed}
                  />
                </button>
                <button
                  className="argon-fetch-art"
                  disabled={Boolean(c.fetching)}
                  aria-label={`Fetch artwork for ${t.title}`}
                  onClick={() => c.fillGaps(t, true)}
                >
                  <RefreshCw size={10} />
                  <span>Fetch art</span>
                </button>
              </div>
              {t.trailerKey && (
                <button
                  className="argon-trailer"
                  aria-label={`Watch ${t.title} trailer`}
                  onClick={actions.onTrailer}
                >
                  <Play size={10} fill="currentColor" /> Trailer
                </button>
              )}
            </div>
          )}
          <div className="argon-card-copy">
            <div className="argon-meta">
              <span className="argon-type-year">
                {cards.showType && t.type !== "unknown" && (
                  <span className="argon-type">
                    {episodic ? <Tv size={12} /> : <Film size={12} />}
                    {TYPE_LABELS[t.type]}
                  </span>
                )}
                {cards.showYear && t.year && (
                  <span className="argon-year">{t.year}</span>
                )}
              </span>
              {cards.showImdbRating && (
                <a
                  className="argon-imdb"
                  href={imdbLinkOrSearch(t).url}
                  target="_blank"
                  rel="noreferrer"
                  title={`Open ${t.title} on IMDb`}
                >
                  <Star size={12} fill="currentColor" />{" "}
                  {t.imdbRating?.toFixed(1) ?? "IMDb"}{" "}
                  <ExternalLink size={10} />
                </a>
              )}
            </div>
            <h3>
              <button onClick={actions.onEdit}>{t.title}</button>
            </h3>
            {t.status === "staging" && !released && t.releaseDate && (
              <p className="argon-release">
                <Calendar size={12} />
                <span>Releases {t.releaseDate}</span>
              </p>
            )}
            {cards.showGenres && t.genres && (
              <div className="argon-genres">
                {t.genres
                  .split(",")
                  .map((g) => g.trim())
                  .filter(Boolean)
                  .slice(0, 3)
                  .map((g) => (
                    <span key={g}>{g}</span>
                  ))}
              </div>
            )}
            {t.description && <p className="argon-plot">{t.description}</p>}
            {t.notes && (
              <blockquote className="argon-note">“{t.notes}”</blockquote>
            )}
            {cards.showWhereToWatch && t.watchProviders && (
              <p className="argon-providers" title={t.watchProviders}>
                {t.watchProviders}
              </p>
            )}
            {gaps.length > 0 && (
              <div className="argon-gaps">
                <span title={`Missing: ${gapLabels.join(", ")}`}>
                  Missing: {gapLabels.slice(0, 2).join(", ")}
                  {gaps.length > 2 ? ` +${gaps.length - 2}` : ""}
                </span>
                <button
                  disabled={Boolean(c.fetching)}
                  onClick={() => c.fillGaps(t)}
                  aria-label={`Fill gaps for ${t.title}`}
                >
                  <RefreshCw size={10} /> Fill gaps
                </button>
              </div>
            )}
          </div>
        </div>
        {ratable && (
          <div
            className="argon-ratings"
            role="group"
            aria-label={`Household rating for ${t.title}`}
          >
            <span>Household rating:</span>
            <div>
              {RATINGS.map((r) => (
                <button
                  key={r}
                  aria-label={RATING_META[r].label}
                  aria-pressed={
                    (episodic ? showRating?.rating : t.rating) === r
                  }
                  data-rating={r}
                  onClick={() => c.rateFromCard(t, r)}
                >
                  {r === "loved" ? (
                    <Heart size={12} />
                  ) : r === "liked" ? (
                    <ThumbsUp size={12} />
                  ) : (
                    <ThumbsDown size={12} />
                  )}
                  <span>{RATING_META[r].label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <footer className="argon-card-footer">
          {t.addedByName && (
            <p>
              <User size={12} />
              <span>Added by {t.addedByName}</span>
            </p>
          )}
          <div className="argon-actions">
            <div
              className="argon-reorder"
              role="group"
              aria-label={`Reorder ${t.title}`}
            >
              <button
                title="Move to top"
                aria-label={`Move ${t.title} to top`}
                disabled={!actions.onMoveUp}
                onClick={() => c.move(t, t.status, "first")}
              >
                <ChevronsUp size={12} />
              </button>
              <button
                title="Move up"
                aria-label={`Move ${t.title} up`}
                disabled={!actions.onMoveUp}
                onClick={actions.onMoveUp}
              >
                <ArrowUp size={12} />
              </button>
              <button
                title="Move down"
                aria-label={`Move ${t.title} down`}
                disabled={!actions.onMoveDown}
                onClick={actions.onMoveDown}
              >
                <ArrowDown size={12} />
              </button>
            </div>
            <div className="argon-move">
              <select
                aria-label={`Move ${t.title}`}
                value=""
                onChange={(e) => actions.onMove(e.target.value as Status)}
              >
                <option value="" disabled>
                  Move to
                </option>
                {custom.columnOrder
                  .filter((s) => s !== t.status)
                  .map((s) => (
                    <option key={s} value={s}>
                      {custom.columns[s].label}
                    </option>
                  ))}
              </select>
              <ArrowRight size={12} aria-hidden="true" />
            </div>
            <button
              title="Edit title"
              aria-label={`Edit ${t.title}`}
              onClick={actions.onEdit}
            >
              <Edit3 size={12} />
            </button>
            <button
              title="Delete title"
              aria-label={`Delete ${t.title}`}
              onClick={actions.onDelete}
            >
              <Trash2 size={12} />
            </button>
            {cards.posterSize === "hidden" && (
              <button
                title="Title and season details"
                aria-label={`Show ${t.title} details`}
                onClick={() => details()}
              >
                <Info size={12} />
              </button>
            )}
            {cards.posterSize === "hidden" && t.trailerKey && (
              <button
                title="Watch trailer"
                aria-label={`Watch ${t.title} trailer`}
                onClick={actions.onTrailer}
              >
                <Play size={12} />
              </button>
            )}
          </div>
        </footer>
      </fieldset>
    </article>
  );
}

/** Argon's five-stage presentation; shares behavior with Classic, not its card renderer. */
export default function ArgonBoard({ c }: { c: WatchlistController }) {
  const custom = useCustomization();
  const visible = custom.columnOrder.filter((s) => !custom.columns[s].hidden);
  const columns = visible.filter(
    (s) => c.statusFilter === "all" || c.statusFilter === s,
  );
  const mobileStatus =
    c.statusFilter !== "all"
      ? c.statusFilter
      : visible.includes(c.boardMobileStatus)
        ? c.boardMobileStatus
        : visible[0];
  const isFiltering =
    Boolean(c.query.trim()) ||
    c.quickFilter !== "all" ||
    c.typeFilter !== "all";
  const [drop, setDrop] = useState<{ status: Status; index: number } | null>(
    null,
  );
  function onDrop(event: React.DragEvent, status: Status, items: Title[]) {
    event.preventDefault();
    const index = drop?.status === status ? drop.index : items.length;
    setDrop(null);
    const title = c.titles?.find(
      (t) => t.id === event.dataTransfer.getData("text/watchlist-id"),
    );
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
    <div className="argon-board">
      <div
        className="board-mobile-tabs"
        role="tablist"
        aria-label="Watchlist stages"
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
            return;
          const tabs = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement>(
              '[role="tab"]',
            ),
          );
          const index = tabs.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          const next =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? tabs.length - 1
                : (index +
                    (event.key === "ArrowRight" ? 1 : -1) +
                    tabs.length) %
                  tabs.length;
          event.preventDefault();
          tabs[next]?.focus();
          tabs[next]?.click();
        }}
      >
        {visible.map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={mobileStatus === s}
            tabIndex={mobileStatus === s ? 0 : -1}
            aria-controls={`board-${s}`}
            onClick={() => {
              c.setStatusFilter("all");
              c.setBoardMobileStatus(s);
            }}
          >
            {custom.columns[s].label}
            <span>{c.filtered?.filter((t) => t.status === s).length ?? 0}</span>
          </button>
        ))}
      </div>
      <div
        className="argon-columns"
        style={
          { "--stage-count": Math.max(1, columns.length) } as CSSProperties
        }
      >
        {columns.map((status) => {
          const meta = custom.columns[status];
          const items = ordered(c.filtered ?? [], status);
          return (
            <section
              key={status}
              id={`board-${status}`}
              className={`argon-stage status-${status}`}
              aria-label={meta.label}
              data-mobile-active={mobileStatus === status}
              data-drag-target={drop?.status === status}
              tabIndex={-1}
              onDragOver={(event) => {
                event.preventDefault();
                setDrop((d) =>
                  d?.status === status ? d : { status, index: items.length },
                );
              }}
              onDragLeave={(event) => {
                if (
                  !event.currentTarget.contains(
                    event.relatedTarget as Node | null,
                  )
                )
                  setDrop((d) => (d?.status === status ? null : d));
              }}
              onDrop={(event) => onDrop(event, status, items)}
            >
              <header className="argon-stage-heading">
                <span className="argon-stage-dot" />
                <h2>{meta.label}</h2>
                <span className="argon-stage-count">{items.length}</span>
                <button
                  aria-label={`Add title to ${meta.label}`}
                  title={`Add title to ${meta.label}`}
                  onClick={() => {
                    c.setAddStatus(status);
                    c.setAdding(true);
                  }}
                >
                  <Plus size={16} />
                </button>
              </header>
              <p className="argon-stage-hint">
                {meta.hint === DEFAULT_CUSTOMIZATION.columns[status].hint
                  ? stageHints[status]
                  : meta.hint}
              </p>
              <div className="argon-stage-cards">
                {items.length === 0 && (
                  <div className="argon-empty">
                    <strong>
                      {isFiltering ? "No search matches" : "Drag titles here"}
                    </strong>
                    <p>
                      {isFiltering
                        ? `No titles in ${meta.label} match your current filter.`
                        : `Or add a new title directly to ${meta.label}.`}
                    </p>
                    {!isFiltering && (
                      <button
                        onClick={() => {
                          c.setAddStatus(status);
                          c.setAdding(true);
                        }}
                      >
                        <Plus size={12} />
                        Add to{" "}
                        {status === "ready" &&
                        meta.label === DEFAULT_CUSTOMIZATION.columns.ready.label
                          ? "Ready"
                          : meta.label}
                      </button>
                    )}
                  </div>
                )}
                {items.map((t, index) => (
                  <div
                    key={t.id}
                    onDragOver={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      const box = event.currentTarget.getBoundingClientRect();
                      setDrop({
                        status,
                        index:
                          event.clientY < box.top + box.height / 2
                            ? index
                            : index + 1,
                      });
                    }}
                  >
                    {drop?.status === status && drop.index === index && (
                      <div className="argon-drop-line" />
                    )}
                    <BoardCard title={t} items={items} c={c} />
                    {index === items.length - 1 &&
                      drop?.status === status &&
                      drop.index === items.length && (
                        <div className="argon-drop-line" />
                      )}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
