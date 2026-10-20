"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { WatchlistStore } from "@/lib/watchlist-store";
import { orderFor, ordered, type OrderAnchor } from "@/lib/watchlist-order";
import { missingMeta, type Title, type Status, type Rating } from "@/lib/types";
import {
  effectiveTargetSeason,
  frontierSeason,
  isEpisodic,
} from "@/lib/seasons";
import { useCustomization } from "@/components/CustomizationProvider";
import { fetchSummary } from "./summaries";
import { isOutNow } from "@/lib/title-availability";

export function useWatchlist() {
  const custom = useCustomization();
  const [store] = useState(() => new WatchlistStore());
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  const { titles } = snapshot;
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<Status | "all">("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [quickFilter, setQuickFilter] = useState("all");
  const [posterView, setPosterView] = useState<"grid" | "list">("grid");
  const [boardView, setBoardView] = useState<
    "columns" | "posters" | "focus" | "table"
  >("columns");
  const [boardFocusedStage, setBoardFocusedStage] = useState<Status | "all">(
    "ready",
  );
  const [boardMobileStatus, setBoardMobileStatus] = useState<Status>(
    custom.columnOrder.find((s) => !custom.columns[s].hidden) ?? "ready",
  );
  const [adding, setAdding] = useState(false);
  const [addStatus, setAddStatus] = useState<Status>("ready");
  const [editing, setEditing] = useState<Title | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [seasonRating, setSeasonRating] = useState<{
    titleId: string;
    rating: Rating;
  } | null>(null);
  const [trailerId, setTrailerId] = useState<string | null>(null);
  const [cardState, setCardState] = useState<
    Record<string, { expanded: boolean; season: number | null }>
  >({});
  const [ratePrompt, setRatePrompt] = useState<{
    title: Title;
    seasonNumber?: number;
  } | null>(null);
  const [fetching, setFetching] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [fetchNote, setFetchNote] = useState<string | null>(null);
  const [seasonNote, setSeasonNote] = useState<string | null>(null);
  useEffect(() => {
    void store.load();
    const refresh = () => {
      void store.load();
    };
    window.addEventListener("watchlist:refresh", refresh);
    return () => window.removeEventListener("watchlist:refresh", refresh);
  }, [store]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (
      titles?.filter(
        (t) =>
          (statusFilter === "all" || t.status === statusFilter) &&
          (typeFilter === "all" ||
            t.type === typeFilter ||
            (typeFilter === "series" && t.type === "mini_series")) &&
          (quickFilter === "all" ||
            (quickFilter === "out_now"
              ? isOutNow(t, snapshot.watch)
              : quickFilter === "missing_meta"
                ? missingMeta(t).length > 0
                : t.addedByName === quickFilter)) &&
          (!q ||
            [t.title, t.description, t.addedByName, t.genres, t.notes].some(
              (v) => v?.toLowerCase().includes(q),
            )),
      ) ?? null
    );
  }, [titles, query, statusFilter, typeFilter, quickFilter, snapshot.watch]);
  const missingCount = (titles ?? []).filter(
    (t) => missingMeta(t).length,
  ).length;
  // UI handlers deliberately consume rejected promises; the store retains the error and rolls back.
  const run = (action: Promise<unknown>) => {
    void action.catch(() => {});
  };
  async function moveAction(
    title: Title,
    status: Status,
    anchor: OrderAnchor = "first",
  ) {
    const sortOrder = orderFor(
      store.getSnapshot().titles ?? [],
      title.id,
      status,
      anchor,
    );
    const j = await store.mutate(
      title.id,
      title.status === status ? { sortOrder } : { status, sortOrder },
      { optimistic: { status, sortOrder } },
    );
    const updated = j.title!;
    const changedSeasons = j.changedSeasons ?? [];
    if (
      title.status !== status &&
      isEpisodic(updated) &&
      updated.status !== status
    ) {
      const target = effectiveTargetSeason(
        updated.title,
        updated.seasons ?? [],
      );
      const next = frontierSeason(updated.seasons ?? [], target);
      setSeasonNote(
        changedSeasons.length
          ? `Marked S${changedSeasons.join(", S")} of “${updated.title}” as ${custom.columns[status].label} — the show is now in ${custom.columns[updated.status].label}${next ? ` (next up S${next.seasonNumber})` : ""}.`
          : `“${updated.title}” follows its seasons — it stays in ${custom.columns[updated.status].label}${target ? ` while waiting on S${target}` : ""}.`,
      );
    }
    if (
      title.status !== status &&
      (status === "finished" || status === "dropped")
    ) {
      const season = updated.seasons?.find(
        (s) =>
          changedSeasons.includes(s.seasonNumber) &&
          s.status === status &&
          !s.rating,
      );
      if (season)
        setRatePrompt({ title: updated, seasonNumber: season.seasonNumber });
      else if (!updated.seasons?.length && !updated.rating)
        setRatePrompt({ title: updated });
    }
  }
  const move = (title: Title, status: Status, anchor?: OrderAnchor) =>
    run(moveAction(title, status, anchor));
  async function updateSeason(
    title: Title,
    seasonNumber: number,
    patch: { status?: Status; rating?: Rating | null },
  ) {
    const result = await store.mutate(title.id, patch, {
      season: seasonNumber,
    });
    if (
      (patch.status === "finished" || patch.status === "dropped") &&
      !patch.rating &&
      !result.title?.seasons?.find((s) => s.seasonNumber === seasonNumber)
        ?.rating
    ) {
      setRatePrompt({ title: result.title!, seasonNumber });
    }
  }
  async function remove(title: Title) {
    if (!window.confirm(`Delete “${title.title}” from the list?`)) return;
    await store.mutate(title.id, undefined, { method: "DELETE" });
    if (detailId === title.id) setDetailId(null);
  }
  async function goFetch() {
    if (fetching || !titles) return;
    setFetching({ done: 0, total: titles.length });
    setFetchNote(null);
    const found: Record<string, number> = {};
    let updated = 0,
      dead = 0,
      missing = 0;
    try {
      await store.sweep((batch) => {
        updated += batch.updated ?? 0;
        dead += batch.deadPosters ?? 0;
        missing += (batch.misses ?? []).length;
        for (const [key, count] of Object.entries<number>(batch.found ?? {}))
          found[key] = (found[key] ?? 0) + count;
        setFetching({ done: batch.processed, total: batch.total });
      });
      setFetchNote(fetchSummary(found, updated, dead, missing));
    } catch (e) {
      setFetchNote(
        e instanceof Error ? e.message : "Fetch failed. Please try again.",
      );
    } finally {
      setFetching(null);
    }
  }
  async function fillGaps(title: Title, checkPoster = false) {
    setFetchNote(null);
    try {
      const result = await store.fillGaps(title, checkPoster);
      const gaps = result.title ? missingMeta(result.title) : [];
      setFetchNote(
        result.skipped === "disabled"
          ? "Metadata lookup isn't configured on this server. You can still edit title details yourself."
          : result.skipped === "recent"
            ? `“${title.title}” was checked recently. Try again later, or edit its details.`
            : gaps.length
              ? `Checked “${title.title}”. Some details are still unavailable.`
              : `Updated the details for “${title.title}”.`,
      );
    } catch (e) {
      setFetchNote(
        e instanceof Error
          ? e.message
          : "Couldn't fetch details. Please retry.",
      );
    }
  }
  function rateFromCard(title: Title, rating: Rating) {
    if (!isEpisodic(title)) {
      run(
        store.mutate(title.id, {
          rating: title.rating === rating ? null : rating,
        }),
      );
      return;
    }
    const seasons = title.seasons ?? [];
    if (seasons.length === 1) {
      const season = seasons[0];
      run(
        updateSeason(title, season.seasonNumber, {
          rating: season.rating === rating ? null : rating,
        }),
      );
    } else if (seasons.length > 1) {
      setSeasonRating({ titleId: title.id, rating });
    } else {
      setDetailId(title.id);
    }
  }
  function cardProps(
    t: Title,
    items = ordered(filtered ?? [], t.status),
    details = false,
  ) {
    const index = items.findIndex((item) => item.id === t.id);
    const saved = cardState[t.id] ?? { expanded: false, season: null };
    return {
      title: t,
      watchSettings: snapshot.watch,
      pending: snapshot.pending.has(t.id),
      expanded: details || saved.expanded,
      fixedExpanded: details,
      onExpanded: (expanded: boolean) =>
        setCardState((prev) => ({
          ...prev,
          [t.id]: { ...(prev[t.id] ?? saved), expanded },
        })),
      selectedSeason: saved.season,
      onSelectSeason: (season: number | null) =>
        setCardState((prev) => ({
          ...prev,
          [t.id]: { ...(prev[t.id] ?? saved), season },
        })),
      onMove: (status: Status) => move(t, status),
      onMoveUp:
        index > 0
          ? () => move(t, t.status, { id: items[index - 1].id, side: "before" })
          : undefined,
      onMoveDown:
        index >= 0 && index < items.length - 1
          ? () => move(t, t.status, { id: items[index + 1].id, side: "after" })
          : undefined,
      onRate: (rating: Rating) =>
        run(
          store.mutate(t.id, { rating: t.rating === rating ? null : rating }),
        ),
      onSeasonUpdate: (
        number: number,
        patch: { status?: Status; rating?: Rating | null },
      ) => run(updateSeason(t, number, patch)),
      onReadyWhen: (value: string) =>
        run(store.mutate(t.id, { readyWhenOverride: value || null })),
      onEdit: () => setEditing(t),
      onDelete: () => run(remove(t)),
      onPosterFailed: () => {
        void store.repairPoster(t);
      },
      onTrailer: () => setTrailerId(t.id),
    };
  }
  return {
    ...snapshot,
    store,
    query,
    setQuery,
    statusFilter,
    setStatusFilter,
    typeFilter,
    setTypeFilter,
    quickFilter,
    setQuickFilter,
    posterView,
    setPosterView,
    boardView,
    boardFocusedStage,
    setBoardFocusedStage,
    setBoardView,
    filtered,
    addStatus,
    setAddStatus,
    adding,
    setAdding,
    editing,
    setEditing,
    boardMobileStatus,
    setBoardMobileStatus,
    detailId,
    setDetailId,
    trailerId,
    setTrailerId,
    ratePrompt,
    setRatePrompt,
    fetching,
    fetchNote,
    setFetchNote,
    seasonNote,
    setSeasonNote,
    missingCount,
    goFetch,
    move,
    cardProps,
    fillGaps,
    rateFromCard,
    seasonRating,
    setSeasonRating,
  };
}
export type WatchlistController = ReturnType<typeof useWatchlist>;
