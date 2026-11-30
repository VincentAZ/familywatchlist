"use client";
import {
  RATINGS,
  RATING_META,
  STATUSES,
  type Status,
  type Rating,
} from "@/lib/types";
import {
  seasonChipLabel,
  seasonIsFullyAired,
  type TitleSeason,
} from "@/lib/seasons";
import { hexToRgba } from "@/lib/customization";
import { useCustomization } from "@/components/CustomizationProvider";
import { useAppearance } from "@/components/AppearanceProvider";
import { displayTheme, readableAccent } from "@/lib/display-theme";
export function SeasonChip({
  season,
  active,
  onClick,
}: {
  season: TitleSeason;
  active: boolean;
  onClick: () => void;
}) {
  const custom = useCustomization();
  const { appearance, tone } = useAppearance();
  const color = readableAccent(
    custom.columns[season.status].color,
    displayTheme(custom, tone, appearance.layout).vars["--color-panel-2"],
  );

  // Availability at a glance, independent of theme colors: solid = all
  // episodes out, pulsing dot = airing now, dashed + dim = not out yet.
  const fullyAired = seasonIsFullyAired(season);
  const airing = !fullyAired && season.airedEpisodes > 0;
  const upcoming = !fullyAired && season.airedEpisodes === 0;
  const availability = fullyAired
    ? "all episodes out"
    : airing
      ? "airing now"
      : "not out yet";

  const label = `S${season.seasonNumber}: ${custom.columns[season.status].label} · ${availability} · ${seasonChipLabel(season)}`;
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold transition pointer-coarse:px-3 pointer-coarse:py-1.5 pointer-coarse:text-xs ${
        upcoming ? "border-dashed" : ""
      } ${active ? "ring-1 ring-white/40" : upcoming ? "opacity-55 hover:opacity-90" : "opacity-90 hover:opacity-100"}`}
      style={{
        backgroundColor: hexToRgba(color, 0.15),
        borderColor: hexToRgba(color, upcoming ? 0.5 : 0.35),
        color,
      }}
    >
      {season.seasonNumber}
      {airing && (
        <span
          className="ml-1 inline-block h-1 w-1 animate-pulse rounded-full bg-current align-middle"
          aria-hidden
        />
      )}
      {season.rating ? (
        <span className="ml-0.5">{RATING_META[season.rating].emoji}</span>
      ) : null}
    </button>
  );
}

export function SeasonPanel({
  season,
  roll = null,
  onUpdate,
}: {
  season: TitleSeason;
  /** Watching just rolled on from this season to `to` — offer the exits. */
  roll?: { to: number; onPark: () => void; onStop: () => void } | null;
  onUpdate: (patch: { status?: Status; rating?: Rating | null }) => void;
}) {
  const custom = useCustomization();
  const { appearance, tone } = useAppearance();
  const color = readableAccent(
    custom.columns[season.status].color,
    displayTheme(custom, tone, appearance.layout).vars["--color-panel-2"],
  );
  const ratable = season.status === "finished" || season.status === "dropped";

  return (
    <div className="rounded-lg border border-wl-line bg-wl-hover p-2">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-wl-text">
            Season {season.seasonNumber}
          </div>
          <div className="text-[11px] text-wl-subtle">
            {seasonChipLabel(season)}
          </div>
        </div>
        <span
          className="chip text-[10px]"
          style={{
            borderColor: hexToRgba(custom.columns[season.status].color, 0.35),
            backgroundColor: hexToRgba(
              custom.columns[season.status].color,
              0.12,
            ),
            color,
          }}
        >
          {custom.columns[season.status].label}
        </span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {custom.columnOrder
          .filter((s) => s !== season.status)
          .map((s) => (
            <button
              key={s}
              className="rounded-md border border-wl-line bg-wl-hover px-2 py-0.5 text-[11px] text-wl-muted hover:bg-wl-hover pointer-coarse:px-3 pointer-coarse:py-1.5"
              onClick={() => onUpdate({ status: s })}
            >
              {custom.columns[s].label}
            </button>
          ))}
      </div>
      <div className="mt-2 flex items-center gap-1">
        {RATINGS.map((r) => {
          const active = season.rating === r;
          return (
            <button
              key={r}
              // Rating an unwatched season implies you've seen it — mark it
              // finished and rate it in one tap (backfilling old seasons).
              onClick={() =>
                ratable
                  ? onUpdate({ rating: active ? null : r })
                  : onUpdate({ status: "finished", rating: r })
              }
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
        <span className="ml-1 text-[11px] text-wl-subtle">
          {!ratable
            ? `rating marks it ${custom.columns.finished.label}`
            : !season.rating
              ? "rate season"
              : ""}
        </span>
      </div>
      {roll && (
        <div
          role="status"
          className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-wl-line pt-2 text-[11px] text-wl-subtle"
        >
          <span>
            ↪ Rolled on to S{roll.to} · still in{" "}
            {custom.columns.watching.label}
          </span>
          <span className="flex flex-wrap gap-1">
            <button
              type="button"
              className="rounded-md border border-wl-line bg-wl-hover px-2 py-0.5 text-[11px] text-wl-muted hover:text-wl-text pointer-coarse:px-3 pointer-coarse:py-1.5"
              onClick={roll.onPark}
              title={`Not bingeing right now — park S${roll.to} in ${custom.columns.ready.label}`}
            >
              Park in {custom.columns.ready.label}
            </button>
            <button
              type="button"
              className="rounded-md border border-wl-line bg-wl-hover px-2 py-0.5 text-[11px] text-wl-muted hover:text-wl-text pointer-coarse:px-3 pointer-coarse:py-1.5"
              onClick={roll.onStop}
              title={`Done with the show — S${roll.to} onward go to ${custom.columns.dropped.label}`}
            >
              Stop here
            </button>
          </span>
        </div>
      )}
    </div>
  );
}
