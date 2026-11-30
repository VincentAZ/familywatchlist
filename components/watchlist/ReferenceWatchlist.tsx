"use client";
import { Clapperboard, Columns3, LayoutGrid, List, Search, Sparkles } from "./ReferenceIcons";
import { useAppearance } from "@/components/AppearanceProvider";
import { useCustomization } from "@/components/CustomizationProvider";
import WidgetsStrip from "@/components/WidgetsStrip";
import { Spinner } from "@/components/ui";
import { FooterCopyright, FooterVersion } from "@/components/FooterDetails";

import { isOutNow } from "@/lib/title-availability";
import type { WatchlistController } from "./useWatchlist";
import {
  AstraSidebar,
  FableRail,
  MobileNavigation,
  ReferenceHeader,
  SearchField,
  openAssistant,
} from "./ReferenceChrome";
import AstraContent, {
  PosterCollection,
  StatusFilters,
} from "./ReferencePosters";
import ReferenceGuide from "./ReferenceGuide";
import ArgonBoard from "./ArgonBoard";
import ArgonViews from "./ArgonViews";
import ActiveFilters from "./ActiveFilters";
import { useHouseholdIdentity } from "./HouseholdIdentity";

function Notices({ c }: { c: WatchlistController }) {
  const custom = useCustomization();
  return (
    <>
      {c.error && (
        <div className="ref-notice" role="alert">
          {c.error}
          <button onClick={() => c.store.load()}>Reload list</button>
          <button onClick={c.store.clearError}>Dismiss</button>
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
        (n, i) =>
          n.text && (
            <div key={i} className="ref-notice" role="status">
              {n.text}
              <button aria-label="Dismiss notice" onClick={n.clear}>
                ×
              </button>
            </div>
          ),
      )}
    </>
  );
}
function BoardControls({ c }: { c: WatchlistController }) {
  const titles = c.titles ?? [];
  const outNow = titles.filter((t) => isOutNow(t, c.watch)).length;
  const members = [
    ...new Set(
      titles.map((t) => t.addedByName).filter((s): s is string => Boolean(s)),
    ),
  ];
  return (
    <div className="ref-board-controls">
      <div className="ref-board-filters">
        <SearchField c={c} />
        <div className="ref-quick-filters">
          <button
            aria-pressed={c.quickFilter === "all"}
            onClick={() => {
              c.setQuickFilter("all");
              c.setStatusFilter("all");
            }}
          >
            All ({titles.length})
          </button>
          {outNow > 0 && (
            <button
              className="ref-out-now-filter"
              aria-pressed={c.quickFilter === "out_now"}
              onClick={() =>
                c.setQuickFilter(
                  c.quickFilter === "out_now" ? "all" : "out_now",
                )
              }
            >
              <Sparkles size={12} />
              Out Now ({outNow})
            </button>
          )}
          <button
            className="ref-missing-filter"
            aria-pressed={c.quickFilter === "missing_meta"}
            onClick={() =>
              c.setQuickFilter(
                c.quickFilter === "missing_meta" ? "all" : "missing_meta",
              )
            }
          >
            Missing Metadata
          </button>
          {members.map((name) => (
            <button
              key={name}
              aria-pressed={c.quickFilter === name}
              onClick={() =>
                c.setQuickFilter(c.quickFilter === name ? "all" : name)
              }
            >
              +{name.split(" ")[0]}
            </button>
          ))}
        </div>
      </div>
      <div className="ref-board-views" aria-label="Board views">
        {[
          { key: "columns", label: "5-Stage Board", Icon: Columns3 },
          { key: "posters", label: "Poster Wall", Icon: Sparkles },
          { key: "focus", label: "Stage Shelves", Icon: LayoutGrid },
          { key: "table", label: "Compact List", Icon: List },
        ].map(({ key, label, Icon }) => (
          <button
            key={key}
            aria-pressed={c.boardView === key}
            onClick={() => c.setBoardView(key as typeof c.boardView)}
          >
            <Icon size={14} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
export default function ReferenceWatchlist({ c }: { c: WatchlistController }) {
  const { appearance, tone } = useAppearance();
  const { billingOn } = useHouseholdIdentity();
  const astra = appearance.layout === "spotlight",
    fable = appearance.layout === "shelves";
  return (
    <div className={`ref-watchlist ref-${appearance.layout}`}>
      {astra ? <AstraSidebar c={c} /> : <ReferenceHeader c={c} />}
      <div className="ref-workspace">
        {fable && <FableRail c={c} />}
        <div className="ref-page-content">
          <WidgetsStrip titles={c.titles ?? []} />
          <Notices c={c} />
          <ActiveFilters c={c} />
          {astra ? (
            <AstraContent c={c} />
          ) : (
            <>
              <ReferenceGuide c={c} />
              {fable ? (
                <>
                  <StatusFilters c={c} mobile />
                  <PosterCollection c={c} kind="shelves" />
                </>
              ) : (
                <>
                  <BoardControls c={c} />
                  {c.boardView === "columns" ? (
                    <ArgonBoard c={c} />
                  ) : (
                    <ArgonViews c={c} />
                  )}
                </>
              )}
            </>
          )}
          {!c.titles && (
            <div className="ref-loading">
              <Spinner />
              Loading your list…
            </div>
          )}
          {fable && (
            <footer className="ref-fable-footer">
              <span>
                <FooterCopyright />
              </span>
              <a href="/guides">Guides</a>
              <a href="/terms">Terms</a>
              <a href="/privacy">Privacy</a>
              <FooterVersion />
            </footer>
          )}
          {astra && (
            <footer className="ref-astra-footer">
              <span>
                Made for your next “one more episode.”
                <br />
                <FooterCopyright /> · <FooterVersion />
              </span>
              <span>
                <a href="/guides">Guides</a> · <a href="/terms">Terms</a> ·{" "}
                <a href="/privacy">Privacy</a>
              </span>
            </footer>
          )}
        </div>
      </div>
      {!astra && !fable && (
        <footer className={`ref-argon-footer mt-12 border-t py-6 text-xs ${tone === "dark" ? "border-slate-800/70 text-slate-500" : "border-stone-200 text-stone-500"}`}>
          <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6">
            <div className="flex items-center gap-2">
              <Clapperboard className="h-3.5 w-3.5 text-amber-500/70" />
              <span>
                <FooterCopyright /> · Watch List · <FooterVersion />
              </span>
            </div>
            <nav className="flex flex-wrap items-center justify-center gap-5" aria-label="Watchlist footer">
              <a href="/terms" className="hover:underline">Terms of Service</a>
              <a href="/privacy" className="hover:underline">Privacy Policy</a>
              <a href="/settings" className="hover:underline">Household Settings</a>
              {billingOn && <a href="/upgrade" className="hover:underline">Plans & Pricing</a>}
            </nav>
          </div>
        </footer>
      )}
      {astra ? (
        <button
          className="ref-astra-help"
          aria-label="Open assistant"
          onClick={openAssistant}
        >
          <Sparkles size={18} />
          <span>A little help choosing?</span>
          <span className="ref-help-shortcut">AI</span>
        </button>
      ) : (
        <MobileNavigation c={c} />
      )}
    </div>
  );
}
