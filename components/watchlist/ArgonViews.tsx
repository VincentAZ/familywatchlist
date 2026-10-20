"use client";
import { Play, Plus, Sparkles, Star } from "./ReferenceIcons";
import { useAppearance } from "@/components/AppearanceProvider";
import { useCustomization } from "@/components/CustomizationProvider";
import Poster from "@/components/Poster";
import { DEFAULT_CUSTOMIZATION } from "@/lib/customization";
import { ordered } from "@/lib/watchlist-order";
import { isOutNow } from "@/lib/title-availability";
import { deriveShowRating, isEpisodic } from "@/lib/seasons";
import {
  imdbLinkOrSearch,
  TYPE_LABELS,
  type Title,
  type Status as TitleStatus,
  type Rating as TitleRating,
} from "@/lib/types";
import { BoardCard, stageHints } from "./ArgonBoard";
import type { WatchlistController } from "./useWatchlist";

const stagePresentation = {
  staging: {
    accentColor: "#f59e0b",
    badgeBg: "bg-amber-500/15 border-amber-500/30",
    badgeText: "text-amber-400",
  },
  ready: {
    accentColor: "#10b981",
    badgeBg: "bg-emerald-500/15 border-emerald-500/30",
    badgeText: "text-emerald-400",
  },
  watching: {
    accentColor: "#3b82f6",
    badgeBg: "bg-sky-500/15 border-sky-500/30",
    badgeText: "text-sky-400",
  },
  finished: {
    accentColor: "#a855f7",
    badgeBg: "bg-purple-500/15 border-purple-500/30",
    badgeText: "text-purple-400",
  },
  dropped: {
    accentColor: "#f43f5e",
    badgeBg: "bg-rose-500/15 border-rose-500/30",
    badgeText: "text-rose-400",
  },
};
const RATING_META = {
  not_for_me: {
    label: "Not for me",
    activeClass:
      "bg-rose-500/20 text-rose-300 border-rose-500/40 ring-1 ring-rose-500/30",
  },
  liked: {
    label: "Liked",
    activeClass:
      "bg-sky-500/20 text-sky-300 border-sky-500/40 ring-1 ring-sky-500/30",
  },
  loved: {
    label: "Loved!!",
    activeClass:
      "bg-amber-500/20 text-amber-300 border-amber-500/40 ring-1 ring-amber-500/30",
  },
};
function ViewArtwork({
  title: t,
  c,
  className,
}: {
  title: Title;
  c: WatchlistController;
  className: string;
}) {
  const { cards } = useCustomization();
  if (cards.posterSize === "hidden") return null;
  return (
    <div
      className={`argon-view-art relative shrink-0 overflow-hidden rounded-xl border border-white/15 bg-slate-900 shadow-lg shadow-black/40 ${className}`}
    >
      <Poster
        title={t.title}
        posterUrl={t.posterUrl}
        type={t.type}
        year={t.year}
        fallbackStyle="cinema"
        rounded="rounded-none"
        className="h-full w-full transition duration-300 group-hover:scale-[1.04]"
        onFailed={() => void c.store.repairPoster(t)}
      />
    </div>
  );
}
/** Argon's original alternate presentations over the shared, server-authoritative controller. */
export default function ArgonViews({ c }: { c: WatchlistController }) {
  const { tone: theme } = useAppearance();
  const custom = useCustomization(),
    { cards } = custom;
  const viewMode = c.boardView;
  const STATUS_ORDER = custom.columnOrder.filter(
    (s) =>
      !custom.columns[s].hidden &&
      (c.statusFilter === "all" || c.statusFilter === s),
  );
  const STATUS_META = Object.fromEntries(
    custom.columnOrder.map((s) => [
      s,
      {
        ...stagePresentation[s],
        label: custom.columns[s].label,
        shortLabel:
          s === "ready" &&
          custom.columns[s].label === DEFAULT_CUSTOMIZATION.columns[s].label
            ? "Ready"
            : custom.columns[s].label,
        tagline:
          custom.columns[s].hint === DEFAULT_CUSTOMIZATION.columns[s].hint
            ? stageHints[s]
            : custom.columns[s].hint,
      },
    ]),
  ) as Record<
    TitleStatus,
    typeof stagePresentation.staging & {
      label: string;
      shortLabel: string;
      tagline: string;
    }
  >;
  const filteredTitles = (c.filtered ?? [])
    .filter((t) => STATUS_ORDER.includes(t.status))
    .map((t) => ({
      ...t,
      year: cards.showYear ? t.year : null,
      genres: cards.showGenres ? t.genres : null,
      imdbRating: cards.showImdbRating ? t.imdbRating : null,
      rating: isEpisodic(t)
        ? (deriveShowRating(t.seasons ?? [])?.rating ?? null)
        : t.rating,
    }));
  const groupedByStatus = Object.fromEntries(
    custom.columnOrder.map((s) => [s, ordered(filteredTitles, s)]),
  ) as Record<TitleStatus, Title[]>;
  const focusedStage =
    c.statusFilter !== "all"
      ? c.statusFilter
      : c.boardFocusedStage === "all" ||
          STATUS_ORDER.includes(c.boardFocusedStage)
        ? c.boardFocusedStage
        : STATUS_ORDER[0];
  const setFocusedStage = (s: TitleStatus | "all") => {
    c.setStatusFilter("all");
    c.setBoardFocusedStage(s);
  };
  const spotlightTitle =
    groupedByStatus.watching[0] || groupedByStatus.ready[0] || null;
  const openAddModal = (s: TitleStatus) => {
    c.setAddStatus(s);
    c.setAdding(true);
  };
  const moveTitle = (id: string, s: TitleStatus, _index?: number) => {
    const t = c.titles?.find((t) => t.id === id);
    if (t) c.move(t, s);
  };
  const rateTitle = (id: string, r: TitleRating) => {
    const t = c.titles?.find((t) => t.id === id);
    if (t) c.rateFromCard(t, r);
  };
  const setActiveTrailerTitle = (t: Title) => c.setTrailerId(t.id);
  return (
    <div className="argon-alternate" data-poster-size={cards.posterSize}>
      {viewMode === "posters" && (
        <div className="argon-wall space-y-8">
          {STATUS_ORDER.map((stageKey) => {
            const meta = STATUS_META[stageKey];
            const items = groupedByStatus[stageKey];
            return (
              <section
                key={stageKey}
                aria-label={meta.label}
                className="space-y-3.5"
              >
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: meta.accentColor }}
                    />
                    <h2 className="font-serif text-lg font-bold">
                      {meta.label}
                    </h2>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-xs font-bold ${meta.badgeBg} ${meta.badgeText}`}
                    >
                      {items.length}
                    </span>
                    <span className="hidden sm:inline text-xs opacity-60">
                      · {meta.tagline}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAddModal(stageKey)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1 text-xs font-medium hover:border-amber-500 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add to {meta.shortLabel}
                  </button>
                </div>

                {items.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-xs opacity-60">
                    No titles in {meta.label}.
                  </div>
                ) : (
                  <div className="argon-wall-grid grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                    {items.map((t) => {
                      const outNow =
                        t.status === "staging" && isOutNow(t, c.watch);
                      return (
                        <div
                          key={t.id}
                          aria-busy={c.pending.has(t.id)}
                          className={`poster-tile argon-wall-card group flex flex-col rounded-2xl border overflow-hidden transition hover:-translate-y-1 ${
                            theme === "dark"
                              ? "border-slate-800 bg-slate-900/80 hover:border-amber-500/50 shadow-xl shadow-black/40"
                              : "border-stone-200 bg-white hover:border-amber-500/50 shadow-md"
                          }`}
                        >
                          {cards.posterSize !== "hidden" && (
                            <div className="relative aspect-[2/3] w-full overflow-hidden bg-slate-950">
                              <button
                                aria-label={`Show ${t.title} details`}
                                onClick={() => c.setDetailId(t.id)}
                                className="absolute inset-0 w-full h-full text-left"
                              >
                                <ViewArtwork
                                  c={c}
                                  title={t}
                                  className="h-full w-full rounded-none border-0"
                                />
                              </button>
                              {/* Top Badges Overlay */}
                              <div className="pointer-events-none absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                                {t.imdbRating !== null ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-black/80 backdrop-blur-md px-2 py-0.5 text-[11px] font-bold text-amber-400 border border-amber-500/30">
                                    <Star className="h-3 w-3 fill-amber-400" />
                                    {t.imdbRating.toFixed(1)}
                                  </span>
                                ) : (
                                  <span />
                                )}
                                {outNow && (
                                  <span className="rounded-md bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-slate-950 shadow">
                                    Out Now!
                                  </span>
                                )}
                                {t.rating && (
                                  <span className="rounded-md bg-black/85 backdrop-blur-md px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-500/40">
                                    {RATING_META[t.rating].label}
                                  </span>
                                )}
                              </div>

                              {/* Bottom Trailer Button Overlay */}
                              {t.trailerKey && (
                                <button
                                  type="button"
                                  aria-label={`Watch ${t.title} trailer`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveTrailerTitle(t);
                                  }}
                                  className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-lg bg-black/85 backdrop-blur-md px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 border border-amber-500/40 hover:bg-amber-500 hover:text-slate-950 transition cursor-pointer"
                                >
                                  <Play className="h-3 w-3 fill-current" />
                                  <span>Trailer</span>
                                </button>
                              )}
                            </div>
                          )}

                          <div className="p-3 flex-1 flex flex-col justify-between text-xs">
                            <div>
                              <h3 className="font-semibold text-sm line-clamp-1">
                                <button
                                  onClick={() => c.setDetailId(t.id)}
                                  className="text-left hover:text-amber-400"
                                >
                                  {t.title}
                                </button>
                              </h3>
                              <div className="mt-0.5 text-[11px] opacity-65 flex items-center justify-between">
                                <span>
                                  {cards.showType ? TYPE_LABELS[t.type] : ""}{" "}
                                  {t.year ? `· ${t.year}` : ""}
                                </span>
                                {t.addedByName && <span>+{t.addedByName}</span>}
                              </div>
                            </div>

                            <div className="mt-2.5 pt-2 border-t border-slate-800/60 flex items-center justify-between gap-1">
                              <select
                                aria-label={`Move ${t.title}`}
                                disabled={c.pending.has(t.id)}
                                value={t.status}
                                onChange={(e) =>
                                  moveTitle(
                                    t.id,
                                    e.target.value as TitleStatus,
                                    0,
                                  )
                                }
                                className="w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                              >
                                {STATUS_ORDER.map((s) => (
                                  <option key={s} value={s}>
                                    {STATUS_META[s].label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* VIEW 2: Stage Shelves / Focus View (With Tonight's Feature Spotlight) */}
      {viewMode === "focus" && (
        <div className="argon-focus space-y-6">
          {/* Tonight's Screening Room Spotlight */}
          {spotlightTitle && (
            <div
              className={`argon-household-spotlight relative overflow-hidden rounded-3xl border p-6 sm:p-8 ${
                theme === "dark"
                  ? "border-slate-800 bg-gradient-to-r from-slate-900 via-slate-900/95 to-indigo-950/50"
                  : "border-stone-300 bg-gradient-to-r from-stone-900 to-slate-900 text-white"
              }`}
            >
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
                <div className="flex items-start sm:items-center gap-5">
                  <ViewArtwork
                    c={c}
                    title={spotlightTitle}
                    className="h-36 w-24 sm:h-44 sm:w-30"
                  />
                  <div className="max-w-xl">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-500/40 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                      <Sparkles className="h-3 w-3" />
                      Household Spotlight ·{" "}
                      {STATUS_META[spotlightTitle.status].label}
                    </span>
                    <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-white">
                      {spotlightTitle.title}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                      <span>
                        {cards.showType ? TYPE_LABELS[spotlightTitle.type] : ""}
                      </span>
                      {spotlightTitle.year && (
                        <>
                          <span>·</span>
                          <span>{spotlightTitle.year}</span>
                        </>
                      )}
                      {spotlightTitle.imdbRating && (
                        <>
                          <span>·</span>
                          <span className="text-amber-400 font-semibold">
                            ★ {spotlightTitle.imdbRating.toFixed(1)} IMDb
                          </span>
                        </>
                      )}
                      {spotlightTitle.genres && (
                        <>
                          <span>·</span>
                          <span>{spotlightTitle.genres}</span>
                        </>
                      )}
                    </div>
                    {spotlightTitle.description && (
                      <p className="mt-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed line-clamp-2">
                        {spotlightTitle.description}
                      </p>
                    )}
                    {spotlightTitle.notes && (
                      <p className="mt-2 text-xs italic text-amber-300">
                        Household note: “{spotlightTitle.notes}”
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {spotlightTitle.trailerKey && (
                    <button
                      onClick={() => setActiveTrailerTitle(spotlightTitle)}
                      className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>Watch Trailer</span>
                    </button>
                  )}
                  {spotlightTitle.status === "watching" ? (
                    <button
                      disabled={c.pending.has(spotlightTitle.id)}
                      onClick={() =>
                        moveTitle(spotlightTitle.id, "finished", 0)
                      }
                      className="rounded-xl border border-purple-500/40 bg-purple-500/20 px-4 py-2.5 text-xs font-semibold text-purple-200 hover:bg-purple-500/30 cursor-pointer"
                    >
                      Mark Finished & Rate
                    </button>
                  ) : (
                    <button
                      disabled={c.pending.has(spotlightTitle.id)}
                      onClick={() =>
                        moveTitle(spotlightTitle.id, "watching", 0)
                      }
                      className="rounded-xl border border-sky-500/40 bg-sky-500/20 px-4 py-2.5 text-xs font-semibold text-sky-200 hover:bg-sky-500/30 cursor-pointer"
                    >
                      Start Watching Tonight
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Stage Selector Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-800/80 pb-3">
            <button
              aria-pressed={focusedStage === "all"}
              onClick={() => setFocusedStage("all")}
              className={`rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                focusedStage === "all"
                  ? "bg-amber-500 text-slate-950"
                  : "border border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-800"
              }`}
            >
              All Stages ({filteredTitles.length})
            </button>
            {STATUS_ORDER.map((s) => {
              const meta = STATUS_META[s];
              const count = groupedByStatus[s].length;
              const active = focusedStage === s;
              return (
                <button
                  key={s}
                  aria-pressed={focusedStage === s}
                  onClick={() => setFocusedStage(s)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                    active
                      ? "bg-amber-500 text-slate-950"
                      : "border border-slate-800 bg-slate-900/60 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: meta.accentColor }}
                  />
                  <span>{meta.label}</span>
                  <span className="rounded-full bg-black/25 px-2 py-0.5 font-mono text-xs">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Render Focused Stage(s) */}
          {(focusedStage === "all"
            ? STATUS_ORDER
            : focusedStage
              ? [focusedStage]
              : []
          ).map((stageKey) => {
            const meta = STATUS_META[stageKey];
            const items = groupedByStatus[stageKey];
            return (
              <section
                key={stageKey}
                aria-label={meta.label}
                className={`status-${stageKey} space-y-3`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: meta.accentColor }}
                    />
                    <h3 className="font-serif text-lg font-bold">
                      {meta.label}
                    </h3>
                    <span className="text-xs opacity-60">
                      ({items.length}) · {meta.tagline}
                    </span>
                  </div>
                  <button
                    onClick={() => openAddModal(stageKey)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1 text-xs font-medium hover:border-amber-500 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add to {meta.label}
                  </button>
                </div>

                {items.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {items.map((item) => (
                      <BoardCard
                        key={item.id}
                        title={c.titles?.find((t) => t.id === item.id) ?? item}
                        items={items}
                        c={c}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-800 p-8 text-center text-xs opacity-60">
                    No titles in {meta.label}.
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* VIEW 3: Compact Editorial Table View (Grouped by status, scannable rows) */}
      {viewMode === "table" && (
        <div className="argon-table space-y-6">
          {STATUS_ORDER.map((stageKey) => {
            const meta = STATUS_META[stageKey];
            const items = groupedByStatus[stageKey];
            return (
              <div
                key={stageKey}
                aria-label={meta.label}
                className={`argon-table-stage overflow-hidden rounded-2xl border ${
                  theme === "dark"
                    ? "border-slate-800 bg-slate-900/50"
                    : "border-stone-200 bg-white"
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-800/70 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: meta.accentColor }}
                    />
                    <h3 className="font-serif text-sm font-bold">
                      {meta.label}
                    </h3>
                    <span
                      className={`rounded-full border px-2 py-0.5 font-mono text-[11px] font-bold ${meta.badgeBg} ${meta.badgeText}`}
                    >
                      {items.length}
                    </span>
                  </div>
                  <button
                    onClick={() => openAddModal(stageKey)}
                    className="inline-flex items-center gap-1 text-xs text-amber-400 hover:underline cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add
                  </button>
                </div>

                {items.length === 0 ? (
                  <div className="p-6 text-center text-xs opacity-60">
                    No titles in {meta.label}.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/50">
                    {items.map((t) => {
                      const canRate =
                        t.status === "finished" || t.status === "dropped";
                      const outNow =
                        t.status === "staging" && isOutNow(t, c.watch);
                      return (
                        <div
                          key={t.id}
                          aria-busy={c.pending.has(t.id)}
                          className="argon-table-row flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs hover:bg-slate-500/5 transition"
                        >
                          <div className="argon-table-summary flex items-center gap-3 min-w-0 flex-1">
                            <ViewArtwork c={c} title={t} className="h-12 w-8" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => c.setDetailId(t.id)}
                                  className="font-semibold text-sm hover:text-amber-400 truncate cursor-pointer"
                                >
                                  {t.title}
                                </button>
                                {outNow && (
                                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                    Out Now!
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] opacity-65 flex flex-wrap items-center gap-2 mt-0.5">
                                <span>
                                  {cards.showType ? TYPE_LABELS[t.type] : ""}
                                </span>
                                {t.year && <span>· {t.year}</span>}
                                {t.genres && <span>· {t.genres}</span>}
                                {t.addedByName && (
                                  <span>· Added by {t.addedByName}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {t.imdbRating && (
                              <a
                                href={imdbLinkOrSearch(t).url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-400"
                              >
                                <Star className="h-3 w-3 fill-amber-400" />
                                {t.imdbRating.toFixed(1)}
                              </a>
                            )}

                            {t.trailerKey && (
                              <button
                                aria-label={`Watch ${t.title} trailer`}
                                onClick={() => setActiveTrailerTitle(t)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] hover:border-amber-500 cursor-pointer"
                              >
                                <Play className="h-3 w-3" /> Trailer
                              </button>
                            )}

                            {canRate && (
                              <div className="flex items-center gap-1">
                                {(
                                  [
                                    "not_for_me",
                                    "liked",
                                    "loved",
                                  ] as TitleRating[]
                                ).map((r) => (
                                  <button
                                    key={r}
                                    disabled={c.pending.has(t.id)}
                                    aria-label={`${RATING_META[r].label} for ${t.title}`}
                                    aria-pressed={t.rating === r}
                                    onClick={() => rateTitle(t.id, r)}
                                    className={`rounded px-2 py-1 text-[10px] font-medium border cursor-pointer ${
                                      t.rating === r
                                        ? RATING_META[r].activeClass
                                        : "border-slate-800 opacity-60 hover:opacity-100"
                                    }`}
                                  >
                                    {RATING_META[r].label}
                                  </button>
                                ))}
                              </div>
                            )}

                            <select
                              aria-label={`Move ${t.title}`}
                              disabled={c.pending.has(t.id)}
                              value={t.status}
                              onChange={(e) =>
                                moveTitle(
                                  t.id,
                                  e.target.value as TitleStatus,
                                  0,
                                )
                              }
                              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] text-white"
                            >
                              {STATUS_ORDER.map((s) => (
                                <option key={s} value={s}>
                                  {STATUS_META[s].label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
