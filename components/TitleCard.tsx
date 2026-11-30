"use client";

import { useEffect, useState } from "react";
import {
  RATINGS,
  RATING_META,
  STATUSES,
  TYPE_LABELS,
  imdbLink,
  imdbLinkOrSearch,
  isReleased,
  type Rating,
  type Status,
  type Title,
} from "@/lib/types";
import {
  deriveShowRating,
  effectiveTargetSeason,
  frontierSeason,
  isEpisodic,
  type WatchSettings,
} from "@/lib/seasons";
import Poster from "@/components/Poster";
import { useCustomization } from "@/components/CustomizationProvider";
import { SeasonChip, SeasonPanel } from "@/components/watchlist/SeasonControls";

export default function TitleCard({
  title: t,
  watchSettings,
  onMove,
  onMoveUp,
  onMoveDown,
  onRate,
  onSeasonUpdate,
  seasonRoll = null,
  onEdit,
  onDelete,
  onReadyWhen,
  onPosterFailed,
  onTrailer,
  pending = false,
  fixedExpanded = false,
  expanded,
  onExpanded,
  selectedSeason,
  onSelectSeason,
}: {
  title: Title;
  watchSettings?: WatchSettings | null;
  onMove: (s: Status) => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onRate: (r: Rating) => void;
  onSeasonUpdate?: (
    seasonNumber: number,
    patch: { status?: Status; rating?: Rating | null },
  ) => void;
  /** Set while the selected season was just wrapped up and watching rolled on. */
  seasonRoll?: { to: number; onPark: () => void; onStop: () => void } | null;
  onEdit: () => void;
  onDelete: () => void;
  onReadyWhen: (value: string) => void;
  onPosterFailed: () => void;
  onTrailer: () => void;
  pending?: boolean;
  fixedExpanded?: boolean;
  expanded: boolean;
  onExpanded: (value: boolean) => void;
  selectedSeason: number | null;
  onSelectSeason: (value: number | null) => void;
}) {
  const custom = useCustomization();
  const cards = custom.cards;
  const [menu, setMenu] = useState(false);
  const trailer = t.trailerKey,
    imdbUrl = imdbLink(t),
    star = t.imdbRating;
  const poster = t.posterUrl,
    genres = t.genres,
    desc = t.description,
    providers = t.watchProviders;
  const episodic = isEpisodic(t);
  const seasons = t.seasons ?? [];
  const targetSeason = effectiveTargetSeason(t.title, seasons);
  const frontier = frontierSeason(seasons, targetSeason);
  const showRating = episodic ? deriveShowRating(seasons) : null;

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu]);

  // Prefer the resolved exact link; fall back to a search only until it lands.
  const imdb = imdbUrl ? { url: imdbUrl, exact: true } : imdbLinkOrSearch(t);
  const released = t.status === "staging" && isReleased(t);
  const ratable =
    !episodic && (t.status === "finished" || t.status === "dropped");

  return (
    <article
      aria-busy={pending}
      draggable={!pending}
      onDragStart={(e) => {
        if (pending) {
          e.preventDefault();
          return;
        }
        e.dataTransfer.setData("text/watchlist-id", t.id);
        e.dataTransfer.effectAllowed = "move";

        // Give the browser a single, clipped card to capture for the drag image.
        const card = e.currentTarget;
        const bounds = card.getBoundingClientRect();
        const preview = card.cloneNode(true) as HTMLElement;
        preview.inert = true;
        Object.assign(preview.style, {
          position: "fixed",
          left: `${bounds.left}px`,
          top: `${bounds.top}px`,
          width: `${bounds.width}px`,
          height: `${bounds.height}px`,
          margin: "0",
          contain: "paint",
          overflow: "hidden",
          pointerEvents: "none",
        });
        card.after(preview);
        e.dataTransfer.setDragImage(
          preview,
          e.clientX - bounds.left,
          e.clientY - bounds.top,
        );
        requestAnimationFrame(() => preview.remove());
      }}
      className="title-card group relative cursor-grab rounded-xl border border-wl-line bg-panel-2 p-2.5 shadow-sm transition hover:border-wl-line active:cursor-grabbing"
    >
      <fieldset disabled={pending} className="min-w-0 border-0 p-0">
        <div className="flex gap-2.5">
          {/* Poster; if a trailer exists, clicking opens the theater view. */}
          {cards.posterSize !== "hidden" && (
            <button
              type="button"
              className={`group/poster relative shrink-0 overflow-hidden rounded-lg ${
                cards.posterSize === "compact" ? "h-16 w-11" : "h-24 w-16"
              }`}
              onClick={() => (trailer ? onTrailer() : onEdit())}
              title={trailer ? "Watch trailer" : "Edit details"}
              aria-label={
                trailer ? `Watch ${t.title} trailer` : `Edit ${t.title}`
              }
            >
              <Poster
                title={t.title}
                posterUrl={poster}
                type={t.type}
                className="h-full w-full transition group-hover/poster:scale-[1.04]"
                glyphClassName="text-2xl"
                rounded="rounded-lg"
                onFailed={onPosterFailed}
              />
              {trailer && (
                <span className="absolute bottom-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-[9px] text-wl-strong backdrop-blur-sm transition group-hover/poster:bg-gold group-hover/poster:text-black">
                  ▶
                </span>
              )}
            </button>
          )}

          <div className="min-w-0 flex-1">
            <button
              className="block w-full truncate text-left text-[14px] font-semibold leading-snug text-wl-text hover:text-gold"
              onClick={onEdit}
              title={t.title}
            >
              {t.title}
            </button>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-wl-muted">
              {cards.showType && t.type !== "unknown" && (
                <span>{TYPE_LABELS[t.type]}</span>
              )}
              {cards.showYear && t.year && <span>{t.year}</span>}
              {cards.showImdbRating && star != null && (
                <a
                  href={imdb.url}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-gold hover:underline"
                  onClick={(e) => e.stopPropagation()}
                  title="IMDb rating"
                >
                  ★ {star.toFixed(1)}
                </a>
              )}
              {showRating && (
                <span
                  title={`Your household: ${RATING_META[showRating.rating].label} — from ${showRating.count} rated season${showRating.count === 1 ? "" : "s"}`}
                  aria-label={`Household rating: ${RATING_META[showRating.rating].label}, from ${showRating.count} rated season${showRating.count === 1 ? "" : "s"}`}
                >
                  {RATING_META[showRating.rating].emoji}
                </span>
              )}
            </div>

            {cards.showGenres && genres && (
              <div
                className="mt-0.5 truncate text-[11px] text-wl-subtle"
                title={genres}
              >
                {genres}
              </div>
            )}

            {episodic && seasons.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1 pointer-coarse:gap-1.5">
                {seasons.map((s) => (
                  <SeasonChip
                    key={s.seasonNumber}
                    season={s}
                    active={selectedSeason === s.seasonNumber}
                    onClick={() => {
                      onExpanded(true);
                      onSelectSeason(
                        selectedSeason === s.seasonNumber
                          ? null
                          : s.seasonNumber,
                      );
                    }}
                  />
                ))}
              </div>
            )}

            {episodic && seasons.length === 0 && (
              <p className="mt-1.5 text-[11px] text-wl-subtle">
                {t.seasonsCheckedAt
                  ? "No season info found yet"
                  : "Checking seasons…"}
              </p>
            )}

            {t.status === "staging" && !episodic && t.releaseDate && (
              <div className="mt-1.5 text-xs text-wl-muted">
                {released ? (
                  <button
                    className="chip border-emerald-400/30 bg-emerald-500/15 text-wl-success hover:bg-emerald-500/25"
                    onClick={() => onMove("ready")}
                  >
                    🎉 Out now — move to {custom.columns.ready.label}
                  </button>
                ) : (
                  <span>📅 {t.releaseDate}</span>
                )}
              </div>
            )}

            {ratable && (
              <div className="mt-1.5 flex items-center gap-1">
                {RATINGS.map((r) => {
                  const active = t.rating === r;
                  return (
                    <button
                      key={r}
                      onClick={() => onRate(r)}
                      title={RATING_META[r].label}
                      aria-label={RATING_META[r].label}
                      aria-pressed={active}
                      className={`flex h-7 w-7 items-center justify-center rounded-full border text-sm transition pointer-coarse:h-10 pointer-coarse:w-10 ${
                        active
                          ? "border-gold/60 bg-gold/20"
                          : "border-wl-line bg-wl-hover opacity-45 grayscale hover:opacity-100 hover:grayscale-0"
                      }`}
                    >
                      {RATING_META[r].emoji}
                    </button>
                  );
                })}
                {!t.rating && (
                  <span className="ml-1 text-[11px] text-wl-subtle">
                    rate it
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="relative flex shrink-0 flex-col items-center">
            <button
              className="rounded-md px-1.5 py-0.5 text-wl-subtle opacity-0 transition hover:bg-wl-hover hover:text-wl-text focus:opacity-100 group-hover:opacity-100 pointer-coarse:px-3 pointer-coarse:py-2 pointer-coarse:opacity-100"
              onClick={() => setMenu((m) => !m)}
              aria-label={`Actions for ${t.title}`}
              aria-expanded={menu}
            >
              ⋯
            </button>
            {menu && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setMenu(false)}
                />
                <div className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-lg border border-wl-line bg-panel-2 py-1 shadow-xl">
                  <button
                    className="block w-full px-3 py-1.5 text-left text-sm text-wl-text hover:bg-wl-hover"
                    onClick={() => {
                      setMenu(false);
                      onEdit();
                    }}
                  >
                    ✏️ Edit details
                  </button>
                  {trailer && (
                    <button
                      className="block w-full px-3 py-1.5 text-left text-sm text-wl-text hover:bg-wl-hover"
                      onClick={() => {
                        setMenu(false);
                        onTrailer();
                      }}
                    >
                      ▶️ Watch trailer
                    </button>
                  )}
                  <a
                    className="block w-full px-3 py-1.5 text-left text-sm text-wl-text hover:bg-wl-hover"
                    href={imdb.url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => setMenu(false)}
                  >
                    {imdb.exact ? "🎬 Open on IMDb" : "🔎 Find on IMDb"}
                  </a>
                  {(onMoveUp || onMoveDown) && (
                    <div className="my-1 border-t border-wl-line" />
                  )}
                  {onMoveUp && (
                    <button
                      className="block w-full px-3 py-1.5 text-left text-sm text-wl-text hover:bg-wl-hover"
                      onClick={() => {
                        setMenu(false);
                        onMoveUp();
                      }}
                    >
                      ↑ Move up
                    </button>
                  )}
                  {onMoveDown && (
                    <button
                      className="block w-full px-3 py-1.5 text-left text-sm text-wl-text hover:bg-wl-hover"
                      onClick={() => {
                        setMenu(false);
                        onMoveDown();
                      }}
                    >
                      ↓ Move down
                    </button>
                  )}
                  <div className="my-1 border-t border-wl-line px-3 pt-1 text-[10px] uppercase tracking-wider text-wl-subtle">
                    Move to
                  </div>
                  {custom.columnOrder
                    .filter((s) => s !== t.status)
                    .map((s) => (
                      <button
                        key={s}
                        className="block w-full px-3 py-1.5 text-left text-sm text-wl-text hover:bg-wl-hover"
                        onClick={() => {
                          setMenu(false);
                          onMove(s);
                        }}
                      >
                        {custom.columns[s].label}
                      </button>
                    ))}
                  <div className="my-1 border-t border-wl-line" />
                  <button
                    className="block w-full px-3 py-1.5 text-left text-sm text-wl-danger hover:bg-rose-500/10"
                    onClick={() => {
                      setMenu(false);
                      onDelete();
                    }}
                  >
                    🗑 Delete
                  </button>
                </div>
              </>
            )}
            {!fixedExpanded && (
              <button
                className="mt-1 flex h-10 w-10 items-center justify-center rounded-lg text-wl-muted transition hover:bg-wl-hover hover:text-wl-strong"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onExpanded(!expanded)}
                aria-expanded={expanded}
                aria-label={
                  expanded
                    ? `Hide ${t.title} details`
                    : `Show ${t.title} details`
                }
                title={expanded ? "Hide details" : "Show details"}
              >
                <svg
                  viewBox="0 0 24 24"
                  className={`h-6 w-6 transition-transform duration-200 ${
                    expanded ? "rotate-180" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Expandable details: grid-rows 0fr→1fr animates height without JS measuring. */}
        <div
          inert={!expanded}
          className={`grid transition-[grid-template-rows] duration-200 ease-out ${
            expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
          }`}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="mt-2 space-y-2 border-t border-wl-line pt-2">
              {cards.showWhereToWatch && (
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-wl-subtle">
                    Where to watch
                  </div>
                  {providers ? (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {providers
                        .split(",")
                        .map((p) => p.trim())
                        .filter(Boolean)
                        .map((p) => (
                          <span
                            key={p}
                            className="rounded-full border border-wl-line bg-wl-hover px-2 py-0.5 text-[11px] text-wl-text"
                          >
                            {p}
                          </span>
                        ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-[11px] text-wl-subtle">
                      No streaming service found yet.
                    </p>
                  )}
                </div>
              )}
              {desc && (
                <p className="text-xs leading-relaxed text-wl-muted">{desc}</p>
              )}
              {t.releaseDate && t.status !== "staging" && (
                <p className="text-[11px] text-wl-subtle">
                  📅 Released {t.releaseDate}
                </p>
              )}
              {episodic && watchSettings && (
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-wl-subtle">
                  <span>Ready when</span>
                  <select
                    className="rounded-md border border-wl-line bg-wl-hover px-1.5 py-0.5 text-[11px] text-wl-muted"
                    value={t.readyWhenOverride ?? ""}
                    onChange={(e) => onReadyWhen(e.target.value)}
                    aria-label={`When ${t.title} counts as ready`}
                  >
                    <option value="">
                      {watchSettings.readyWhen === "first_episode"
                        ? "first episode drops (household default)"
                        : "all episodes are out (household default)"}
                    </option>
                    <option value="binge">all episodes are out</option>
                    <option value="first_episode">first episode drops</option>
                  </select>
                  <span>
                    {watchSettings.autoMove === "none"
                      ? "· auto-move off "
                      : ""}
                    {targetSeason ? `· tracking S${targetSeason} ` : ""}
                    {frontier ? `· next up S${frontier.seasonNumber}` : ""}
                  </span>
                </div>
              )}
              {episodic &&
                selectedSeason != null &&
                onSeasonUpdate &&
                (() => {
                  const season = seasons.find(
                    (s) => s.seasonNumber === selectedSeason,
                  );
                  if (!season) return null;
                  return (
                    <SeasonPanel
                      season={season}
                      roll={seasonRoll}
                      onUpdate={(patch) =>
                        onSeasonUpdate(selectedSeason, patch)
                      }
                    />
                  );
                })()}
              {t.notes && (
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-wl-subtle">
                    Notes
                  </div>
                  <p className="mt-0.5 whitespace-pre-wrap text-xs text-wl-muted">
                    {t.notes}
                  </p>
                </div>
              )}
              <button
                className="text-[11px] text-wl-subtle transition hover:text-gold"
                onClick={onEdit}
              >
                ✏️ Edit details
              </button>
            </div>
          </div>
        </div>
      </fieldset>
    </article>
  );
}
