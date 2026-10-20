"use client";
import { useWatchlist } from "@/components/watchlist/useWatchlist";
import { useAppearance } from "@/components/AppearanceProvider";
import ClassicLayout from "@/components/watchlist/ClassicLayout";
import TrailerDialog from "@/components/watchlist/TrailerDialog";
import TitleCard from "@/components/TitleCard";
import TitleDialog from "@/components/TitleDialog";
import RatePrompt from "@/components/RatePrompt";
import WidgetsStrip from "@/components/WidgetsStrip";
import QuickStartGuide from "@/components/QuickStartGuide";
import { useCustomization } from "@/components/CustomizationProvider";
import { Modal, Spinner } from "@/components/ui";
import ReferenceWatchlist from "@/components/watchlist/ReferenceWatchlist";
import SeasonRatingDialog from "@/components/watchlist/SeasonRatingDialog";
import ActiveFilters from "@/components/watchlist/ActiveFilters";

export default function Board() {
  const c = useWatchlist();
  const { appearance } = useAppearance();
  const custom = useCustomization();
  const detail = c.titles?.find((t) => t.id === c.detailId);
  const seasonRatingTitle = c.titles?.find(
    (t) => t.id === c.seasonRating?.titleId,
  );
  const trailer = c.titles?.find((t) => t.id === c.trailerId);
  const guide = c.titles && (
    <QuickStartGuide
      titles={c.titles}
      missingCount={c.missingCount}
      fetching={Boolean(c.fetching)}
      onAdd={() => {
        c.setAddStatus("ready");
        c.setAdding(true);
      }}
      onFetch={c.goFetch}
      onBrowse={() => {
        c.setQuery("");
        c.setStatusFilter("ready");
        document.getElementById("board-ready")?.focus();
      }}
      onRate={(title) => c.setRatePrompt({ title })}
    />
  );
  return (
    <div className="layout-full">
      {appearance.layout !== "classic" && <ReferenceWatchlist c={c} />}
      <div className="watchlist-content min-w-0">
        {appearance.layout === "classic" && (
          <>
            <WidgetsStrip titles={c.titles ?? []} />
            <div className="watchlist-toolbar mb-4 flex flex-wrap items-center gap-3">
              <h1 className="text-xl font-bold text-wl-strong">
                The watchlist
              </h1>
              <input
                type="search"
                aria-label="Search your list"
                className="input max-w-64"
                placeholder="Search your list…"
                value={c.query}
                onChange={(e) => c.setQuery(e.target.value)}
              />
              <div className="ml-auto flex items-center gap-2">
                <button
                  className="btn btn-ghost"
                  onClick={c.goFetch}
                  disabled={!c.titles || Boolean(c.fetching)}
                  title="Fetch missing posters, trailers & IMDb info, and fix broken artwork"
                >
                  {c.fetching ? (
                    <>
                      <Spinner /> Fetching {c.fetching.done}/{c.fetching.total}…
                    </>
                  ) : (
                    <>
                      🐾 Go fetch{" "}
                      {c.missingCount > 0 && (
                        <span className="rounded-full bg-gold/20 px-1.5 text-xs text-gold">
                          {c.missingCount}
                        </span>
                      )}
                    </>
                  )}
                </button>
                <button
                  className="btn btn-primary"
                  onClick={() => {
                    c.setAddStatus("ready");
                    c.setAdding(true);
                  }}
                >
                  + Add title
                </button>
              </div>
            </div>
            {c.error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-wl-danger"
              >
                {c.error}{" "}
                <button
                  className="btn btn-sm ml-3"
                  onClick={() => c.store.load()}
                >
                  Reload list
                </button>
                <button
                  className="btn btn-sm ml-2"
                  onClick={c.store.clearError}
                >
                  Dismiss
                </button>
              </div>
            )}
            {[
              { text: c.fetchNote, clear: () => c.setFetchNote(null) },
              { text: c.seasonNote, clear: () => c.setSeasonNote(null) },
              {
                text: c.movedNames.length
                  ? `${c.movedNames.join(", ")} moved to ${custom.columns.ready.label}.`
                  : null,
                clear: c.store.clearMoved,
              },
            ].map(
              (note, i) =>
                note.text && (
                  <p
                    key={i}
                    role="status"
                    className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-gold/25 bg-gold/[0.08] p-3 text-sm text-wl-text"
                  >
                    <span>{note.text}</span>
                    <button aria-label="Dismiss notice" onClick={note.clear}>
                      ✕
                    </button>
                  </p>
                ),
            )}
            <ActiveFilters c={c} />
            {guide}
            <div
              className="status-filters mb-4 flex gap-2 overflow-x-auto pb-1"
              aria-label="Filter by status"
            >
              <button
                className="btn btn-sm shrink-0"
                aria-pressed={c.statusFilter === "all"}
                onClick={() => c.setStatusFilter("all")}
              >
                All titles <span>{c.titles?.length ?? 0}</span>
              </button>
              {custom.columnOrder
                .filter((s) => !custom.columns[s].hidden)
                .map((s) => (
                  <button
                    key={s}
                    className="btn btn-sm shrink-0"
                    aria-pressed={c.statusFilter === s}
                    onClick={() => c.setStatusFilter(s)}
                  >
                    {custom.columns[s].label}{" "}
                    <span>
                      {c.titles?.filter((t) => t.status === s).length ?? 0}
                    </span>
                  </button>
                ))}
            </div>
            {!c.filtered ? (
              <div className="flex items-center gap-2 py-16 text-wl-muted">
                <Spinner /> Loading your list…
              </div>
            ) : (
              <ClassicLayout c={c} />
            )}
          </>
        )}
        {c.adding && (
          <TitleDialog
            mode="add"
            initialStatus={c.addStatus}
            onClose={() => c.setAdding(false)}
            onSave={(payload) =>
              c.store.mutate("new", payload, { method: "POST" })
            }
            onSaved={() => c.setAdding(false)}
          />
        )}
        {c.editing && (
          <TitleDialog
            mode="edit"
            initial={c.editing}
            onClose={() => c.setEditing(null)}
            onSave={(payload) => c.store.mutate(c.editing!.id, payload)}
            onRemove={() =>
              c.store.mutate(c.editing!.id, undefined, { method: "DELETE" })
            }
            onSaved={() => c.setEditing(null)}
            onDeleted={() => {
              c.setEditing(null);
              c.setDetailId(null);
            }}
          />
        )}
        {c.seasonRating && seasonRatingTitle && (
          <SeasonRatingDialog
            title={seasonRatingTitle}
            rating={c.seasonRating.rating}
            onClose={() => c.setSeasonRating(null)}
            onSave={(season, rating) =>
              c.store.mutate(seasonRatingTitle.id, { rating }, { season })
            }
          />
        )}
        {c.ratePrompt && (
          <RatePrompt
            title={c.ratePrompt.title}
            seasonNumber={c.ratePrompt.seasonNumber}
            onClose={() => c.setRatePrompt(null)}
            onRate={async (rating) => {
              await c.store.mutate(
                c.ratePrompt!.title.id,
                { rating },
                { season: c.ratePrompt!.seasonNumber },
              );
            }}
            onRated={() => c.setRatePrompt(null)}
          />
        )}
        {detail && (
          <Modal title={detail.title} onClose={() => c.setDetailId(null)} wide>
            <TitleCard {...c.cardProps(detail, undefined, true)} />
          </Modal>
        )}
        {trailer?.trailerKey && (
          <TrailerDialog title={trailer} onClose={() => c.setTrailerId(null)} />
        )}
      </div>
    </div>
  );
}
