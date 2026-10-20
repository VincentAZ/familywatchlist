"use client";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ArrowRight,
  Calendar,
  Clock,
  Check,
  ChevronsUp,
  Film,
  Heart,
  List,
  LayoutGrid,
  MoreHorizontal,
  Play,
  Plus,
  Star,
  Sparkles,
  X,
} from "lucide-react";
import Poster from "@/components/Poster";
import { useCustomization } from "@/components/CustomizationProvider";
import { DEFAULT_CUSTOMIZATION } from "@/lib/customization";
import {
  TYPE_LABELS,
  STATUSES,
  missingMeta,
  imdbLinkOrSearch,
  type Title,
  type Status,
} from "@/lib/types";
import { isOutNow } from "@/lib/title-availability";
import { ordered } from "@/lib/watchlist-order";
import { releaseLabel } from "@/lib/release-label";
import type { WatchlistController } from "./useWatchlist";
import { AddButton, FetchButton, SearchField } from "./ReferenceChrome";
import ReferenceGuide from "./ReferenceGuide";
import FableIcon from "./FableIcon";

const astraHints: Record<Status, string> = {
  ready: "Your next great watch",
  watching: "In the middle of something good",
  staging: "On the horizon",
  finished: "The credits have rolled",
  dropped: "Life’s too short for a bad watch",
};

export function PosterTile({
  title: t,
  c,
  items,
  kind,
  overflowTile = false,
  onDragOver,
  onDragEnd,
  dropPosition,
}: {
  title: Title;
  c: WatchlistController;
  items: Title[];
  kind: "spotlight" | "shelves" | "board";
  overflowTile?: boolean;
  onDragOver?: (event: React.DragEvent<HTMLElement>) => void;
  onDragEnd?: () => void;
  dropPosition?: "before" | "after";
}) {
  const custom = useCustomization(),
    actions = c.cardProps(t, items),
    astra = kind === "spotlight";
  const [menu, setMenu] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    cardRef.current
      ?.querySelector<HTMLSelectElement>(".ref-poster-menu select")
      ?.focus();
    const dismiss = (event: PointerEvent) => {
      if (!cardRef.current?.contains(event.target as Node)) setMenu(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenu(false);
        moreRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);
  const released = isOutNow(t, c.watch);
  return (
    <article
      ref={cardRef}
      className={`poster-tile ref-poster-tile poster-${custom.cards.posterSize} ${menu ? "menu-open" : ""}`}
      aria-busy={actions.pending}
      data-shelf-overflow={overflowTile}
      data-drop-position={dropPosition}
      draggable={!actions.pending}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/watchlist-id", t.id);
        event.dataTransfer.effectAllowed = "move";
      }}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
    >
      {custom.cards.posterSize !== "hidden" && (
        <div
          className="ref-poster-art poster-art"
          data-trailer={Boolean(t.trailerKey)}
          data-rating={Boolean(t.rating)}
        >
          <button
            className="ref-poster-open"
            onClick={() => c.setDetailId(t.id)}
            aria-label={`Show ${t.title} details`}
          >
            <Poster
              title={t.title}
              posterUrl={t.posterUrl}
              type={t.type}
              className="h-full w-full"
              rounded="rounded-none"
              fallbackStyle={
                astra
                  ? "editorial"
                  : kind === "shelves"
                    ? "letters"
                    : "illustrated"
              }
              onFailed={actions.onPosterFailed}
            />
            <span className="ref-poster-shade" />
            {astra && (
              <span className="ref-poster-open-label">
                View details <ArrowUpRight size={16} />
              </span>
            )}
          </button>
          {astra && custom.cards.showImdbRating && t.imdbRating != null && (
            <a
              className="ref-art-rating"
              href={imdbLinkOrSearch(t).url}
              target="_blank"
              rel="noreferrer"
            >
              <Star size={12} fill="currentColor" />
              {t.imdbRating.toFixed(1)}
            </a>
          )}
          {t.trailerKey && (
            <button
              className="ref-poster-trailer"
              aria-label={`Watch ${t.title} trailer`}
              onClick={() => c.setTrailerId(t.id)}
            >
              {astra ? (
                <Play size={13} fill="currentColor" />
              ) : (
                <FableIcon name="play" />
              )}
              {!astra && "Trailer"}
            </button>
          )}
          {t.rating && (
            <span
              className={`ref-poster-rating rating-${t.rating}`}
              title={
                t.rating === "loved"
                  ? "Loved!!"
                  : t.rating === "liked"
                    ? "Liked"
                    : "Not for me"
              }
            >
              {kind === "shelves" ? (
                t.rating === "loved" ? (
                  "Loved!!"
                ) : t.rating === "liked" ? (
                  "Liked"
                ) : (
                  "Not for me"
                )
              ) : t.rating === "loved" ? (
                <Heart size={astra ? 13 : 12} fill="currentColor" />
              ) : t.rating === "liked" ? (
                astra ? (
                  <Check size={13} />
                ) : (
                  "👍"
                )
              ) : astra ? (
                "—"
              ) : (
                "😕"
              )}
            </span>
          )}
          {!astra && missingMeta(t).length > 0 && (
            <span className="ref-missing">Details missing</span>
          )}
        </div>
      )}
      <div className="ref-poster-caption">
        <div className="ref-poster-title-row">
          <button
            className="ref-poster-title"
            onClick={() => c.setDetailId(t.id)}
          >
            {t.title}
          </button>
          <button
            className="ref-poster-more"
            ref={moreRef}
            aria-label={`More actions for ${t.title}`}
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            {kind === "shelves" ? (
              <FableIcon name="dots" />
            ) : (
              <MoreHorizontal size={astra ? 18 : 17} />
            )}
          </button>
        </div>
        <div className="ref-poster-meta">
          {astra && custom.cards.showYear && t.year && <span>{t.year}</span>}
          {astra &&
            custom.cards.showYear &&
            t.year &&
            custom.cards.showType && <i>·</i>}
          {custom.cards.showType && (
            <span>
              {astra && t.type === "mini_series"
                ? "Mini series"
                : TYPE_LABELS[t.type]}
            </span>
          )}
          {!astra && custom.cards.showYear && t.year && (
            <>
              <i>·</i>
              <span>{t.year}</span>
            </>
          )}
          {!astra && custom.cards.showImdbRating && t.imdbRating != null && (
            <>
              <i>·</i>
              <a
                href={imdbLinkOrSearch(t).url}
                target="_blank"
                rel="noreferrer"
              >
                {kind === "shelves" ? (
                  <>
                    <FableIcon name="star" />
                    <span className="ref-mobile-rating-star" aria-hidden="true">
                      ★
                    </span>
                  </>
                ) : (
                  <Star size={10} />
                )}
                {t.imdbRating.toFixed(1)}
              </a>
            </>
          )}
        </div>
        {astra && custom.cards.showGenres && (
          <p className="ref-poster-genres">
            {t.genres || "Details to be discovered"}
          </p>
        )}
        {kind === "shelves" && (
          <div className="ref-mobile-tags">
            {t.trailerKey && (
              <button
                aria-label={`Watch ${t.title} trailer`}
                onClick={() => c.setTrailerId(t.id)}
              >
                <FableIcon name="play" />
                Trailer
              </button>
            )}
            {t.rating && (
              <span>
                {t.rating === "loved"
                  ? "Loved!!"
                  : t.rating === "liked"
                    ? "Liked"
                    : "Not for me"}
              </span>
            )}
            {missingMeta(t).length > 0 && (
              <span className="ref-mobile-missing">Details missing</span>
            )}
            {released && <span className="ref-mobile-out-now">Out now</span>}
            {!released && t.status === "staging" && t.releaseDate && (
              <span>Releases {releaseLabel(t.releaseDate)}</span>
            )}
          </div>
        )}
        {released ? (
          <button
            className="ref-poster-out-now"
            disabled={actions.pending}
            onClick={() => c.move(t, "ready")}
          >
            {astra && <span className="ref-out-dot" />}
            Out now · Move to{" "}
            {custom.columns.ready.label ===
            DEFAULT_CUSTOMIZATION.columns.ready.label
              ? astra
                ? "ready"
                : "Ready"
              : custom.columns.ready.label}
            {astra && <ArrowRight size={12} />}
          </button>
        ) : (
          t.status === "staging" &&
          t.releaseDate && (
            <p className="ref-poster-release">
              {astra ? (
                <Clock size={12} />
              ) : kind === "shelves" ? (
                <FableIcon name="cal" />
              ) : (
                <Calendar size={12} />
              )}
              {!astra && "Releases "}
              {releaseLabel(t.releaseDate)}
            </p>
          )
        )}
      </div>
      {menu && (
        <div
          className="ref-poster-menu"
          role="group"
          aria-label={`Actions for ${t.title}`}
        >
          <fieldset disabled={actions.pending}>
            <label>
              Move to
              <select
                aria-label={`Move ${t.title}`}
                value={t.status}
                onChange={(e) => {
                  actions.onMove(e.target.value as Title["status"]);
                  setMenu(false);
                }}
              >
                {custom.columnOrder.map((s) => (
                  <option value={s} key={s}>
                    {custom.columns[s].label}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <button
                aria-label={`Move ${t.title} to top`}
                onClick={() => {
                  c.move(t, t.status, "first");
                  setMenu(false);
                }}
              >
                <ChevronsUp size={14} />
              </button>
              <button
                aria-label={`Move ${t.title} up`}
                disabled={!actions.onMoveUp}
                onClick={() => {
                  actions.onMoveUp?.();
                  setMenu(false);
                }}
              >
                <ArrowUp size={14} />
              </button>
              <button
                aria-label={`Move ${t.title} down`}
                disabled={!actions.onMoveDown}
                onClick={() => {
                  actions.onMoveDown?.();
                  setMenu(false);
                }}
              >
                <ArrowDown size={14} />
              </button>
            </div>
            <button
              onClick={() => {
                actions.onEdit();
                setMenu(false);
              }}
            >
              Edit details
            </button>
            <button
              onClick={() => {
                c.setDetailId(t.id);
                setMenu(false);
              }}
            >
              Details & seasons
            </button>
            <button onClick={actions.onDelete}>Delete</button>
            <button onClick={() => setMenu(false)}>Close menu</button>
          </fieldset>
        </div>
      )}
    </article>
  );
}
export function StatusFilters({
  c,
  mobile = false,
}: {
  c: WatchlistController;
  mobile?: boolean;
}) {
  const custom = useCustomization();
  const defaultMobile = !custom.columns.ready.hidden
    ? "ready"
    : custom.columnOrder.find((s) => !custom.columns[s].hidden);
  return (
    <nav
      className={`ref-status-filters ${mobile ? "ref-mobile-status" : ""}`}
      aria-label="Filter by status"
    >
      <button
        className={mobile ? "ref-mobile-all" : ""}
        aria-pressed={c.statusFilter === "all"}
        onClick={() => c.setStatusFilter("all")}
      >
        All titles <span>{c.titles?.length || 0}</span>
      </button>
      {custom.columnOrder
        .filter((s) => !custom.columns[s].hidden)
        .map((s) => (
          <button
            key={s}
            aria-pressed={
              c.statusFilter === s ||
              (mobile && c.statusFilter === "all" && s === defaultMobile)
            }
            onClick={() => c.setStatusFilter(s)}
          >
            <i className={`ref-status-dot status-${s}`} />
            {mobile &&
            s === "ready" &&
            custom.columns[s].label === "Ready to Watch"
              ? "Ready"
              : custom.columns[s].label}
            <span>{c.titles?.filter((t) => t.status === s).length || 0}</span>
          </button>
        ))}
    </nav>
  );
}
export function PosterCollection({
  c,
  kind,
  wall = false,
}: {
  c: WatchlistController;
  kind: "spotlight" | "shelves" | "board";
  wall?: boolean;
}) {
  const custom = useCustomization();
  const [drop, setDrop] = useState<{ status: Status; index: number } | null>(
    null,
  );
  function onDrop(
    event: React.DragEvent,
    status: Status,
    items: Title[],
  ) {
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
  function itemDropIndex(
    event: React.DragEvent<HTMLElement>,
    index: number,
  ) {
    const box = event.currentTarget.getBoundingClientRect();
    const container = event.currentTarget.parentElement;
    const style = container ? getComputedStyle(container) : null;
    const columns = style?.gridTemplateColumns
      ?.split(" ")
      .filter(Boolean).length;
    const horizontal =
      style?.display === "grid"
        ? Boolean(columns && columns > 1)
        : style?.flexDirection?.startsWith("row") ?? false;
    const before = horizontal
      ? (event.clientX - box.left) / box.width +
          (event.clientY - box.top) / box.height <
        1
      : event.clientY < box.top + box.height / 2;
    return before ? index : index + 1;
  }
  // Astra leads with tonight's choices when the household uses the default order.
  // An explicitly rearranged household keeps that order in every renderer.
  const displayOrder =
    kind === "spotlight" &&
    custom.columnOrder.every((s, i) => s === STATUSES[i])
      ? (["ready", "watching", "staging", "finished", "dropped"] as Status[])
      : custom.columnOrder;
  const stages = displayOrder.filter(
    (s) =>
      !custom.columns[s].hidden &&
      (c.statusFilter === "all" || c.statusFilter === s),
  );
  const mobileStatus =
    c.statusFilter === "all"
      ? !custom.columns.ready.hidden
        ? "ready"
        : stages[0]
      : c.statusFilter;
  if (wall)
    return (
      <div className="ref-poster-wall ref-poster-grid">
        {stages.flatMap((status) => {
          const items = ordered(c.filtered ?? [], status);
          return items.map((t) => (
            <PosterTile key={t.id} title={t} c={c} items={items} kind={kind} />
          ));
        })}
      </div>
    );
  return (
    <div
      className={`ref-collections ${kind === "spotlight" && c.posterView === "list" ? "ref-list-view" : ""}`}
    >
      {stages.map((status) => {
        const items = ordered(c.filtered ?? [], status),
          meta = custom.columns[status];
        const outNowCount =
          kind === "shelves"
            ? items.filter((t) => isOutNow(t, c.watch)).length
            : 0;
        return (
          <section
            key={status}
            id={`board-${status}`}
            tabIndex={-1}
            aria-label={meta.label}
            className="ref-collection"
            data-drag-target={drop?.status === status}
            data-mobile-active={kind !== "shelves" || status === mobileStatus}
            onDragOver={(event) => {
              event.preventDefault();
              setDrop((current) =>
                current?.status === status
                  ? current
                  : { status, index: items.length },
              );
            }}
            onDragLeave={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node | null,
                )
              )
                setDrop((current) =>
                  current?.status === status ? null : current,
                );
            }}
            onDrop={(event) => onDrop(event, status, items)}
          >
            <header className="ref-collection-heading">
              <h2>
                <i className={`ref-status-dot status-${status}`} />
                {meta.label}
                <span>{items.length}</span>
              </h2>
              {outNowCount > 0 && (
                <span className="ref-shelf-out-count">
                  · {outNowCount} out now
                </span>
              )}
              {kind === "spotlight" && (
                <p>
                  {meta.hint === DEFAULT_CUSTOMIZATION.columns[status].hint
                    ? astraHints[status]
                    : meta.hint}
                </p>
              )}
              {kind === "shelves" &&
                items.length > 6 &&
                c.statusFilter === "all" && (
                  <button onClick={() => c.setStatusFilter(status)}>
                    View all {items.length} <FableIcon name="chevR" />
                  </button>
                )}
              {kind !== "spotlight" && c.statusFilter !== "all" && (
                <button onClick={() => c.setStatusFilter("all")}>
                  {kind === "shelves" ? (
                    <>
                      <FableIcon name="chevL" /> Everything
                    </>
                  ) : (
                    "← Everything"
                  )}
                </button>
              )}
              {kind === "spotlight" && (
                <button
                  aria-label={`Add title to ${meta.label}`}
                  onClick={() => {
                    c.setAddStatus(status);
                    c.setAdding(true);
                  }}
                >
                  <Plus size={15} />
                </button>
              )}
            </header>
            {items.length ? (
              <div
                className={`ref-poster-grid size-${custom.cards.posterSize}`}
              >
                {items.map((t, index) => (
                  <PosterTile
                    key={t.id}
                    title={t}
                    c={c}
                    items={items}
                    kind={kind}
                    onDragOver={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setDrop({
                        status,
                        index: itemDropIndex(event, index),
                      });
                    }}
                    onDragEnd={() => setDrop(null)}
                    dropPosition={
                      drop?.status !== status
                        ? undefined
                        : drop.index === index
                          ? "before"
                          : index === items.length - 1 &&
                              drop.index === items.length
                            ? "after"
                            : undefined
                    }
                    overflowTile={
                      kind === "shelves" &&
                      c.statusFilter === "all" &&
                      index >= 6
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="ref-empty">
                <Film size={23} />
                {c.query
                  ? "No matching titles."
                  : `Nothing in ${meta.label} yet.`}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
export default function AstraContent({ c }: { c: WatchlistController }) {
  const custom = useCustomization();
  const filtered =
    Boolean(c.query.trim()) ||
    c.statusFilter !== "all" ||
    c.quickFilter !== "all" ||
    c.typeFilter !== "all";
  const featured =
    !filtered && !custom.columns.ready.hidden
      ? ordered(c.titles ?? [], "ready")[0]
      : undefined;
  // The featured title uses its saved poster, with no additional metadata request.
  const featuredArt = featured?.posterUrl;
  return (
    <>
      <div className="ref-astra-heading">
        <div>
          <p className="ref-eyebrow">LESS SCROLLING. MORE WATCHING.</p>
          <h1>Your next good story.</h1>
          <p>
            A place for everything you want to watch. And everyone you watch
            with.
          </p>
        </div>
        <AddButton c={c} />
      </div>
      {featured && (
        <section className="ref-astra-hero" aria-label="Featured pick">
          {custom.cards.posterSize !== "hidden" && (
            <div className="ref-hero-art">
              <Poster
                title={featured.title}
                posterUrl={featuredArt}
                type={featured.type}
                className="h-full w-full"
                rounded="rounded-none"
                onFailed={() => {
                  if (featuredArt === featured.posterUrl)
                    void c.store.repairPoster(featured);
                }}
              />
            </div>
          )}
          <div className="ref-hero-vignette" />
          <div className="ref-hero-copy">
            <p className="ref-hero-kicker">
              <i />
              THE EVENING, SORTED
            </p>
            <h2>{featured.title}</h2>
            <div className="ref-hero-meta">
              {custom.cards.showImdbRating && (
                <>
                  <Star size={13} fill="currentColor" />
                  <b>{featured.imdbRating || "—"}</b>
                  <span>IMDb</span>
                  <i />
                </>
              )}
              {custom.cards.showYear && (
                <>
                  {featured.year}
                  <i />
                </>
              )}
              {custom.cards.showGenres && (
                <>
                  {featured.genres?.split(",")[0]}
                  <i />
                </>
              )}
              {custom.cards.showType && TYPE_LABELS[featured.type]}
            </div>
            <p className="ref-hero-description">{featured.description}</p>
            <div className="ref-hero-actions">
              <button
                disabled={c.pending.has(featured.id)}
                onClick={() => c.move(featured, "watching")}
              >
                <Play size={15} fill="currentColor" />
                Let’s watch this
              </button>
              <button
                onClick={() =>
                  featured.trailerKey
                    ? c.setTrailerId(featured.id)
                    : c.setDetailId(featured.id)
                }
              >
                <Play size={15} />
                {featured.trailerKey ? "Watch trailer" : "See details"}
              </button>
            </div>
          </div>
          <span className="ref-hero-footnote">
            <Sparkles size={14} />A big-screen kind of night
          </span>
          <button
            className="ref-hero-details"
            aria-label={`Details for ${featured.title}`}
            onClick={() => c.setDetailId(featured.id)}
          >
            <ArrowUpRight size={20} />
          </button>
        </section>
      )}
      <ReferenceGuide c={c} />
      <section className="ref-astra-library">
        <header className="ref-library-heading">
          <div>
            <h2>
              The watchlist <span>{c.titles?.length || 0}</span>
            </h2>
            <p>Collected with good intentions. Watched together.</p>
          </div>
          <FetchButton c={c} />
        </header>
        <StatusFilters c={c} />
        <div className="ref-astra-filterbar">
          <SearchField c={c} placeholder="Find a title, a mood, a memory…" />
          <select
            aria-label="Filter title type"
            value={c.typeFilter}
            onChange={(e) => c.setTypeFilter(e.target.value)}
          >
            <option value="all">All types</option>
            <option value="movie">Movies</option>
            <option value="series">TV & mini series</option>
            <option value="documentary">Documentaries</option>
            <option value="other">Other</option>
            <option value="unknown">Unknown</option>
          </select>
          <div className="ref-poster-toggle">
            <button
              aria-label="Grid view"
              aria-pressed={c.posterView === "grid"}
              onClick={() => c.setPosterView("grid")}
            >
              <LayoutGrid size={16} />
            </button>
            <button
              aria-label="List view"
              aria-pressed={c.posterView === "list"}
              onClick={() => c.setPosterView("list")}
            >
              <List size={18} />
            </button>
          </div>
        </div>
        <PosterCollection c={c} kind="spotlight" />
      </section>
    </>
  );
}
