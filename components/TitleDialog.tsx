"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Modal, Spinner } from "@/components/ui";
import Poster from "@/components/Poster";
import {
  RATINGS,
  RATING_META,
  STATUSES,
  TITLE_TYPES,
  TYPE_LABELS,
  type Title,
  type Status,
} from "@/lib/types";
import { useCustomization } from "@/components/CustomizationProvider";

type SearchItem = {
  imdbId: string;
  title: string;
  year: string | null;
  type: string;
  posterUrl: string | null;
};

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
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // OMDb search (add mode)
  const [lookupEnabled, setLookupEnabled] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [results, setResults] = useState<SearchItem[] | null>(null);
  const [searching, setSearching] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    fetch("/api/lookup")
      .then((r) => r.json())
      .then((j) => setLookupEnabled(Boolean(j.enabled)))
      .catch(() => setLookupEnabled(false));
  }, []);

  useEffect(() => {
    if (!lookupEnabled || mode !== "add") return;
    if (debounce.current) clearTimeout(debounce.current);
    const q = searchQ.trim();
    if (q.length < 2) {
      setResults(null);
      return;
    }
    debounce.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/lookup?q=${encodeURIComponent(q)}`);
        const j = await res.json();
        setResults(j.results ?? []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, [searchQ, lookupEnabled, mode]);

  async function pick(item: SearchItem) {
    setResults(null);
    setSearchQ("");
    setBusy(true);
    try {
      const res = await fetch(
        `/api/lookup?imdbId=${encodeURIComponent(item.imdbId)}`,
      );
      const j = await res.json();
      const d = j.details;
      if (d) {
        setForm((f) => ({
          ...f,
          title: d.title || item.title,
          type: d.type ?? f.type,
          description: d.description ?? "",
          imdbId: d.imdbId ?? item.imdbId,
          imdbUrl: d.imdbUrl ?? "",
          imdbRating: d.imdbRating != null ? String(d.imdbRating) : "",
          posterUrl: d.posterUrl ?? "",
          releaseDate: d.releaseDate ?? "",
          year: d.year ?? "",
          genres: d.genre ?? "",
        }));
      } else {
        setForm((f) => ({
          ...f,
          title: item.title,
          imdbId: item.imdbId,
          year: item.year ?? "",
        }));
      }
    } finally {
      setBusy(false);
    }
  }

  function set<K extends keyof FormState>(key: K, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload: Record<string, unknown> = {
        title: form.title,
        type: form.type,
        status: form.status,
        description: form.description,
        imdbId: form.imdbId,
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
        payload.rating =
          form.status === "finished" || form.status === "dropped"
            ? form.rating || null
            : null;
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
      setBusy(false);
    }
  }

  async function del() {
    if (!initial || !onDeleted) return;
    if (!window.confirm(`Delete “${initial.title}” from the list?`)) return;
    setBusy(true);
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
      setBusy(false);
    }
  }

  const ratable = form.status === "finished" || form.status === "dropped";

  return (
    <Modal
      title={mode === "add" ? "Add a show or movie" : "Edit title"}
      onClose={onClose}
      wide
    >
      {mode === "add" && lookupEnabled && (
        <div className="mb-4">
          <label className="label" htmlFor={`${fieldId}-lookup`}>
            Search IMDb
          </label>
          <div className="relative">
            <input
              className="input"
              placeholder="Start typing a title… e.g. Severance"
              id={`${fieldId}-lookup`}
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              autoFocus
            />
            {searching && <Spinner className="absolute right-3 top-2.5" />}
            {results && (
              <div className="absolute z-10 mt-1 max-h-72 w-full overflow-y-auto rounded-lg border border-wl-line bg-panel-2 shadow-xl">
                {results.length === 0 ? (
                  <p className="px-3 py-3 text-sm text-wl-subtle">
                    No matches — fill in manually below.
                  </p>
                ) : (
                  results.map((r) => (
                    <button
                      key={r.imdbId}
                      type="button"
                      className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-wl-hover"
                      onClick={() => pick(r)}
                    >
                      <Poster
                        title={r.title}
                        posterUrl={r.posterUrl}
                        type={r.type as Title["type"]}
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
                          {r.type !== "unknown" ? `· ${r.type}` : ""}
                        </span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
          <p className="mt-1 text-xs text-wl-subtle">
            Pick a result to auto-fill everything, or fill the form manually.
          </p>
        </div>
      )}
      {mode === "add" && !lookupEnabled && (
        <p className="mb-4 rounded-lg border border-wl-line bg-wl-hover px-3 py-2 text-xs text-wl-muted">
          Tip: set <code className="text-gold">OMDB_API_KEY</code> to enable
          IMDb search & auto-fill (posters, ratings, plots).
        </p>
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
                  onClick={() => set("rating", form.rating === r ? "" : r)}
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
              disabled={busy || !form.title.trim()}
              type="submit"
            >
              {busy
                ? "Saving…"
                : mode === "add"
                  ? "Add to list"
                  : "Save changes"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
