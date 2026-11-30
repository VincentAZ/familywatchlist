"use client";

import { useEffect, useId, useState } from "react";
import { Modal, Spinner } from "@/components/ui";
import Poster from "@/components/Poster";
import {
  RATINGS,
  RATING_META,
  STATUSES,
  TITLE_TYPES,
  TYPE_LABELS,
  parseImdbId,
  type Title,
  type TitleSearchItem,
  type Status,
} from "@/lib/types";
import { useCustomization } from "@/components/CustomizationProvider";
import type { OmdbDetails } from "@/lib/omdb";
import { isEpisodic } from "@/lib/seasons";

type FormState = {
  title: string;
  type: string;
  status: string;
  rating: string;
  description: string;
  imdbId: string;
  imdbUrl: string;
  imdbRating: string;
  posterUrl: string;
  releaseDate: string;
  year: string;
  genres: string;
  watchProviders: string;
  notes: string;
};

function toForm(t?: Title): FormState {
  return {
    title: t?.title ?? "",
    type: t?.type ?? "unknown",
    status: t?.status ?? "ready",
    rating: t?.rating ?? "",
    description: t?.description ?? "",
    imdbId: t?.imdbId ?? "",
    imdbUrl: t?.imdbUrl ?? "",
    imdbRating: t?.imdbRating != null ? String(t.imdbRating) : "",
    posterUrl: t?.posterUrl ?? "",
    releaseDate: t?.releaseDate ?? "",
    year: t?.year ?? "",
    genres: t?.genres ?? "",
    watchProviders: t?.watchProviders ?? "",
    notes: t?.notes ?? "",
  };
}

export default function TitleDialog({
  mode,
  initial,
  initialStatus = "ready",
  onClose,
  onSaved,
  onDeleted,
  onSave,
  onRemove,
}: {
  mode: "add" | "edit";
  initial?: Title;
  initialStatus?: Status;
  onClose: () => void;
  onSaved: () => void;
  onDeleted?: () => void;
  onSave?: (payload: Record<string, unknown>) => Promise<unknown>;
  onRemove?: () => Promise<unknown>;
}) {
  const custom = useCustomization();
  const fieldId = useId();
  const [form, setForm] = useState<FormState>(() => ({
    ...toForm(initial),
    status: initial?.status ?? initialStatus,
  }));
  const [busy, setBusy] = useState<"lookup" | "saving" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ratingTouched, setRatingTouched] = useState(false);
  const episodic = isEpisodic({
    type: form.type as Title["type"],
    title: form.title,
  });

  const [searchQ, setSearchQ] = useState("");
  const [results, setResults] = useState<TitleSearchItem[] | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setResults(null);
    setSearchError(null);
    setSearching(false);
    const q = searchQ.trim();
    if (mode !== "add" || !q) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/lookup?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const data = await res.json();
        if (controller.signal.aborted) return;
        if (res.ok && Array.isArray(data.results)) {
          setResults(data.results);
        } else {
          setSearchError(data.error ?? "IMDb search is unavailable. Please try again.");
        }
      } catch {
        if (!controller.signal.aborted) setSearchError("IMDb search is unavailable. Please try again.");
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQ, mode]);

  async function pick(item: TitleSearchItem) {
    setResults(null);
    setSearchQ("");
    setBusy("lookup");
    let details: OmdbDetails | null = null;
    try {
      const res = await fetch(
        `/api/lookup?imdbId=${encodeURIComponent(item.imdbId)}`,
      );
      if (res.ok) details = (await res.json()).details;
    } catch {
      // The selected IMDb result still supplies enough information to add it.
    }
    setForm((f) => ({
      ...f,
      title: item.title,
      type: details?.type === "documentary" ? "documentary" : item.type,
      description: details?.description ?? "",
      imdbId: item.imdbId,
      imdbUrl: `https://www.imdb.com/title/${item.imdbId}/`,
      imdbRating: details?.imdbRating != null ? String(details.imdbRating) : "",
      posterUrl: item.posterUrl ?? details?.posterUrl ?? "",
      releaseDate: details?.releaseDate ?? "",
      year: item.year ?? details?.year ?? "",
      genres: details?.genre ?? "",
    }));
    setBusy(null);
  }

  function set<K extends keyof FormState>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy("saving");
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        title: form.title,
        type: form.type,
        status: form.status,
        description: form.description,
        imdbId: parseImdbId(form.imdbUrl) ?? form.imdbId,
        imdbUrl: form.imdbUrl,
        imdbRating: form.imdbRating,
        posterUrl: form.posterUrl,
        releaseDate: form.releaseDate,
        year: form.year,
        genres: form.genres,
        watchProviders: form.watchProviders,
        notes: form.notes,
      };
      if (mode === "edit") {
        // A series carries no title-level rating (its verdict is derived from
        // season ratings), so sending the dialog's blank chip back would wipe
        // the last finished season's rating. Only send what the user set.
        if (!episodic || ratingTouched) {
          payload.rating =
            form.status === "finished" || form.status === "dropped"
              ? form.rating || null
              : null;
        }
      }
      if (onSave) {
        await onSave(payload);
        onSaved();
        return;
      }
      const res = await fetch(
        mode === "add" ? "/api/titles" : `/api/titles/${initial!.id}`,
        {
          method: mode === "add" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        setError(j?.error ?? "Save failed");
        return;
      }
      onSaved();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Connection lost. Please try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function del() {
    if (!initial || !onDeleted) return;
    if (!window.confirm(`Delete “${initial.title}” from the list?`)) return;
    setBusy("saving");
    setError(null);
    try {
      if (onRemove) {
        await onRemove();
        onDeleted();
        return;
      }
      const res = await fetch(`/api/titles/${initial.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(
          j?.error ?? "Couldn't delete this title. Please try again.",
        );
      }
      onDeleted();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Connection lost. Please try again.",
      );
    } finally {
      setBusy(null);
    }
  }

  const ratable = form.status === "finished" || form.status === "dropped";
  const saveLabel = mode === "add" ? "Add to list" : "Save changes";

  return (
    <Modal
      title={mode === "add" ? "Add a show or movie" : "Edit title"}
      onClose={onClose}
      wide
    >
      {mode === "add" && (
        <div className="mb-4">
          <label className="label" htmlFor={`${fieldId}-lookup`}>
            Search IMDb
          </label>
          <div className="relative">
            <input
              className="input"
              placeholder="Enter a title, IMDb link, or tt ID"
              id={`${fieldId}-lookup`}
              value={searchQ}
              disabled={Boolean(busy)}
              onChange={(e) => setSearchQ(e.target.value)}
              autoFocus
            />
            {searching && <Spinner className="absolute right-3 top-2.5" />}
            {results && results.length > 0 && (
              <div className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-wl-line bg-panel-2 shadow-xl">
                {results.map((r) => (
                  <button
                    key={r.imdbId}
                    type="button"
                    className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-wl-hover"
                    onClick={() => pick(r)}
                  >
                    <Poster
                      title={r.title}
                      posterUrl={r.posterUrl}
                      type={r.type}
                      className="h-12 w-8 shrink-0"
                      glyphClassName="text-sm"
                      rounded="rounded"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm text-wl-text">
                        {r.title}
                      </span>
                      <span className="text-xs text-wl-subtle">
                        {r.year ?? ""}{" "}
                        {r.type !== "unknown" ? `· ${TYPE_LABELS[r.type]}` : ""}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <p aria-live="polite" className="mt-1 text-xs text-wl-subtle">
            {searchError ?? (results?.length === 0
              ? "No matches. Try an IMDb link or enter the title manually."
              : "Pick a result to fill in its details, or enter the title manually.")}
          </p>
        </div>
      )}
      <form onSubmit={save} className="space-y-3">
        <div className="flex gap-3">
          <Poster
            title={form.title || "Untitled"}
            posterUrl={form.posterUrl}
            type={form.type as Title["type"]}
            className="h-36 w-24 shrink-0"
            glyphClassName="text-3xl"
            rounded="rounded-lg"
          />
          <div className="flex-1 space-y-3">
            <div>
              <label className="label" htmlFor={`${fieldId}-title`}>
                Title *
              </label>
              <input
                className="input"
                required
                id={`${fieldId}-title`}
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                placeholder="e.g. Dune: Part Two"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor={`${fieldId}-type`}>
                  Type
                </label>
                <select
                  className="input"
                  id={`${fieldId}-type`}
                  value={form.type}
                  onChange={(e) => set("type", e.target.value)}
                >
                  {TITLE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t === "unknown" ? "Not sure" : TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor={`${fieldId}-status`}>
                  Status
                </label>
                <select
                  className="input"
                  id={`${fieldId}-status`}
                  value={form.status}
                  onChange={(e) => set("status", e.target.value)}
                >
                  {custom.columnOrder.map((s) => (
                    <option key={s} value={s}>
                      {custom.columns[s].label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>

        {ratable && mode === "edit" && (
          <div>
            <label className="label">Your rating</label>
            <div className="flex gap-2">
              {RATINGS.map((r) => (
                <button
                  type="button"
                  key={r}
                  className={`chip cursor-pointer px-3 py-1.5 text-sm ${
                    form.rating === r
                      ? "border-gold/50 bg-gold/20 text-gold"
                      : "border-wl-line bg-wl-hover text-wl-muted hover:bg-wl-hover"
                  }`}
                  onClick={() => {
                    setRatingTouched(true);
                    set("rating", form.rating === r ? "" : r);
                  }}
                >
                  {RATING_META[r].emoji} {RATING_META[r].label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="label" htmlFor={`${fieldId}-description`}>
            Description
          </label>
          <textarea
            className="input min-h-20"
            id={`${fieldId}-description`}
            value={form.description}
            onChange={(e) => set("description", e.target.value)}
            placeholder="What's it about?"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="label" htmlFor={`${fieldId}-imdbUrl`}>
              IMDb link
            </label>
            <input
              className="input"
              id={`${fieldId}-imdbUrl`}
              value={form.imdbUrl}
              onChange={(e) => set("imdbUrl", e.target.value)}
              placeholder="https://www.imdb.com/title/tt…"
            />
          </div>
          <div>
            <label className="label" htmlFor={`${fieldId}-imdbRating`}>
              IMDb rating
            </label>
            <input
              className="input"
              type="number"
              min={0}
              max={10}
              step={0.1}
              id={`${fieldId}-imdbRating`}
              value={form.imdbRating}
              onChange={(e) => set("imdbRating", e.target.value)}
              placeholder="0–10"
            />
          </div>
          <div>
            <label className="label" htmlFor={`${fieldId}-year`}>
              Year
            </label>
            <input
              className="input"
              id={`${fieldId}-year`}
              value={form.year}
              onChange={(e) => set("year", e.target.value)}
              placeholder="2024"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={`${fieldId}-genres`}>
              Genres
            </label>
            <input
              className="input"
              id={`${fieldId}-genres`}
              value={form.genres}
              onChange={(e) => set("genres", e.target.value)}
              placeholder="e.g. Drama, Dark Comedy, Period Piece"
            />
          </div>
          <div>
            <label className="label" htmlFor={`${fieldId}-watchProviders`}>
              Where to watch
            </label>
            <input
              className="input"
              id={`${fieldId}-watchProviders`}
              value={form.watchProviders}
              onChange={(e) => set("watchProviders", e.target.value)}
              placeholder="e.g. Netflix, Hulu (auto-filled when possible)"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor={`${fieldId}-releaseDate`}>
              Release date
            </label>
            <input
              className="input"
              type="date"
              id={`${fieldId}-releaseDate`}
              value={form.releaseDate.length === 10 ? form.releaseDate : ""}
              onChange={(e) => set("releaseDate", e.target.value)}
            />
            <p className="mt-1 text-[11px] text-wl-subtle">
              Used for “Coming Soon” titles.
            </p>
          </div>
          <div>
            <label className="label" htmlFor={`${fieldId}-posterUrl`}>
              Poster URL
            </label>
            <input
              className="input"
              id={`${fieldId}-posterUrl`}
              value={form.posterUrl}
              onChange={(e) => set("posterUrl", e.target.value)}
              placeholder="https://…jpg"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor={`${fieldId}-notes`}>
            Notes
          </label>
          <textarea
            className="input min-h-16"
            id={`${fieldId}-notes`}
            value={form.notes}
            onChange={(e) => set("notes", e.target.value)}
            placeholder="Private notes for the household — who recommended it, watch order, etc."
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-wl-danger"
          >
            {error}
          </p>
        )}

        <div className="flex items-center justify-between pt-1">
          {mode === "edit" ? (
            <button type="button" className="btn btn-danger" onClick={del}>
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              disabled={Boolean(busy) || !form.title.trim()}
              type="submit"
            >
              {busy === "lookup"
                ? "Loading details…"
                : busy === "saving"
                  ? "Saving…"
                  : saveLabel}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
