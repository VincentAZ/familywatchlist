"use client";
import Link from "next/link";
import Poster from "@/components/Poster";
import { useCustomization } from "@/components/CustomizationProvider";
import { useAppearance } from "@/components/AppearanceProvider";
import { TYPE_LABELS, RATING_META, type Title, type Status } from "@/lib/types";
import { ordered } from "@/lib/watchlist-order";
import type { WatchlistController } from "./useWatchlist";

export function CollectionSidebar({ c }: { c: WatchlistController }) {
  const custom = useCustomization();
  const { openSelector } = useAppearance();
  return (
    <aside className="collection-sidebar">
      <div className="sidebar-intro">
        <span className="sidebar-mark" aria-hidden>
          ▣
        </span>
        <strong>watchlist.</strong>
      </div>
      <p className="eyebrow">Your collection</p>
      <nav aria-label="Collection views">
        <button
          aria-pressed={c.statusFilter === "all"}
          onClick={() => c.setStatusFilter("all")}
        >
          <span>Everything</span>
          <span>{c.titles?.length ?? 0}</span>
        </button>
        {custom.columnOrder
          .filter((s) => !custom.columns[s].hidden)
          .map((status) => (
            <button
              key={status}
              aria-pressed={c.statusFilter === status}
              onClick={() => c.setStatusFilter(status)}
            >
              <span>
                <i
                  className="status-dot"
                  style={{ backgroundColor: custom.columns[status].color }}
                />
                {custom.columns[status].label}
              </span>
              <span>
                {c.titles?.filter((t) => t.status === status).length ?? 0}
              </span>
            </button>
          ))}
      </nav>
      <div className="sidebar-links">
        <p className="eyebrow">Your space</p>
        <button onClick={openSelector}>▦ Layout & appearance</button>
        <Link href="/settings">⚙ Household & settings</Link>
      </div>
      <div className="sidebar-note">
        <strong>
          Good stories.
          <br />
          Better together.
        </strong>
        <p>Your next favorite is already on the list.</p>
      </div>
    </aside>
  );
}

function PosterTile({
  title,
  c,
  items,
}: {
  title: Title;
  c: WatchlistController;
  items: Title[];
}) {
  const custom = useCustomization();
  const cards = custom.cards;
  const actions = c.cardProps(title, items);
  return (
    <article
      className={`poster-tile poster-${cards.posterSize}`}
      aria-busy={actions.pending}
    >
      {cards.posterSize !== "hidden" && (
        <div className="poster-art">
          <button
            onClick={() => c.setDetailId(title.id)}
            className="poster-open"
            aria-label={`Show ${title.title} details`}
          >
            <Poster
              title={title.title}
              posterUrl={title.posterUrl}
              type={title.type}
              className="h-full w-full"
              glyphClassName="text-4xl"
              onFailed={actions.onPosterFailed}
            />
          </button>
          {title.trailerKey && (
            <button
              className="poster-trailer"
              aria-label={`Watch ${title.title} trailer`}
              onClick={actions.onTrailer}
            >
              ▶ <span>Trailer</span>
            </button>
          )}
          {title.rating && (
            <span
              className="poster-rating"
              title={RATING_META[title.rating].label}
            >
              {RATING_META[title.rating].emoji}
            </span>
          )}
        </div>
      )}
      <div className="poster-caption">
        <button
          className="poster-title"
          onClick={() => c.setDetailId(title.id)}
        >
          {title.title}
        </button>
        <p className="poster-meta">
          {cards.showYear && title.year && <span>{title.year}</span>}
          {cards.showType && title.type !== "unknown" && (
            <span>{TYPE_LABELS[title.type]}</span>
          )}
          {cards.showImdbRating && title.imdbRating != null && (
            <span className="text-gold">★ {title.imdbRating.toFixed(1)}</span>
          )}
        </p>
        {cards.showGenres && title.genres && (
          <p className="poster-genres">{title.genres}</p>
        )}
        <fieldset
          disabled={actions.pending}
          className="poster-actions"
          aria-label={`${title.title} actions`}
        >
          <select
            value={title.status}
            onChange={(e) => actions.onMove(e.target.value as Status)}
            aria-label={`Move ${title.title}`}
          >
            {custom.columnOrder.map((s) => (
              <option value={s} key={s}>
                {custom.columns[s].label}
                {custom.columns[s].hidden ? " (hidden)" : ""}
              </option>
            ))}
          </select>
          <button
            onClick={actions.onMoveUp}
            disabled={!actions.onMoveUp}
            aria-label={`Move ${title.title} up`}
          >
            ↑
          </button>
          <button
            onClick={actions.onMoveDown}
            disabled={!actions.onMoveDown}
            aria-label={`Move ${title.title} down`}
          >
            ↓
          </button>
          <button
            onClick={() => c.setDetailId(title.id)}
            aria-label={`More actions for ${title.title}`}
          >
            ⋯
          </button>
        </fieldset>
      </div>
    </article>
  );
}

export default function PosterLayouts({
  c,
  kind,
  guide,
}: {
  c: WatchlistController;
  kind: "spotlight" | "shelves";
  guide?: React.ReactNode;
}) {
  const custom = useCustomization();
  const filtering = Boolean(c.query.trim()) || c.statusFilter !== "all";
  const featured =
    kind === "spotlight" && !filtering && !custom.columns.ready.hidden
      ? ordered(c.filtered ?? [], "ready")[0]
      : undefined;
  const statuses = custom.columnOrder.filter(
    (s) =>
      !custom.columns[s].hidden &&
      (c.statusFilter === "all" || c.statusFilter === s),
  );
  return (
    <div className={`poster-layout ${kind}-layout`}>
      {kind === "spotlight" && (
        <div className="spotlight-heading">
          <p className="eyebrow">Less scrolling. More watching.</p>
          <h2>Your next good story.</h2>
          <p>
            A place for everything you want to watch. And everyone you watch
            with.
          </p>
        </div>
      )}
      {featured && (
        <section
          className={`spotlight-feature ${custom.cards.posterSize === "hidden" ? "feature-no-art" : ""}`}
          aria-label="Featured pick"
        >
          {custom.cards.posterSize !== "hidden" && (
            <div className="feature-art">
              <Poster
                title={featured.title}
                posterUrl={featured.posterUrl}
                type={featured.type}
                className="h-full w-full"
                rounded="rounded-none"
                onFailed={() => {
                  void c.store.repairPoster(featured);
                }}
              />
            </div>
          )}
          <div className="feature-copy">
            <p className="eyebrow">✦ The evening, sorted</p>
            <h3>{featured.title}</h3>
            <p className="feature-meta">
              {custom.cards.showImdbRating && featured.imdbRating && (
                <>★ {featured.imdbRating} · </>
              )}
              {custom.cards.showYear && featured.year}
              {custom.cards.showGenres &&
                featured.genres &&
                ` · ${featured.genres}`}
            </p>
            <p className="feature-description">
              {featured.description ||
                "A little time together. A new story to get lost in."}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                className="btn btn-primary"
                disabled={c.pending.has(featured.id)}
                onClick={() => c.move(featured, "watching")}
              >
                ▶ Let’s watch this
              </button>
              {featured.trailerKey && (
                <button
                  className="btn feature-trailer"
                  onClick={() => c.setTrailerId(featured.id)}
                >
                  ▷ Watch trailer
                </button>
              )}
              <button
                className="feature-details"
                onClick={() => c.setDetailId(featured.id)}
              >
                Details ↗
              </button>
            </div>
          </div>
        </section>
      )}
      {kind === "spotlight" && guide}
      <div className="collection-rows">
        {statuses.map((status) => {
          const meta = custom.columns[status];
          const items = ordered(c.filtered ?? [], status);
          const row = kind === "shelves" && c.statusFilter === "all";
          return (
            <section
              key={status}
              id={`board-${status}`}
              tabIndex={-1}
              className="collection-section"
              aria-label={meta.label}
            >
              <header className="collection-heading">
                <h2>
                  <i
                    className="status-dot"
                    style={{ backgroundColor: meta.color }}
                  />
                  {meta.emoji && `${meta.emoji} `}
                  {meta.label}
                </h2>
                <span>{items.length}</span>
                <p>{meta.hint}</p>
                {row && items.length > 0 && (
                  <button onClick={() => c.setStatusFilter(status)}>
                    View all {items.length} →
                  </button>
                )}
                {c.statusFilter !== "all" && (
                  <button onClick={() => c.setStatusFilter("all")}>
                    ← Everything
                  </button>
                )}
              </header>
              {items.length ? (
                <div
                  className={`${row ? "poster-row" : "poster-grid"} size-${custom.cards.posterSize}`}
                >
                  {items.map((title) => (
                    <PosterTile
                      key={title.id}
                      title={title}
                      c={c}
                      items={items}
                    />
                  ))}
                </div>
              ) : (
                <div className="collection-empty">
                  <p>
                    {c.query
                      ? "No matches in this stage."
                      : `Nothing in ${meta.label} yet.`}
                  </p>
                  {!c.titles?.length && (
                    <button
                      className="btn btn-sm mt-2"
                      onClick={() => c.setAdding(true)}
                    >
                      Add your first title
                    </button>
                  )}
                </div>
              )}
            </section>
          );
        })}
        {!statuses.length && (
          <p className="collection-empty">
            This stage is hidden. Choose Everything to see your visible stages.
          </p>
        )}
      </div>
    </div>
  );
}
