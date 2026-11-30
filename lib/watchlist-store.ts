import { missingMeta, type Title } from "@/lib/types";
import type { WatchSettings } from "@/lib/seasons";

export type WatchlistSnapshot = {
  titles: Title[] | null;
  watch: WatchSettings | null;
  movedNames: string[];
  error: string | null;
  pending: ReadonlySet<string>;
};
export type MutationResult = {
  title?: Title;
  changedSeasons?: number[];
  [key: string]: unknown;
};

/** Lifetime belongs to the watchlist, never to a renderer or a card. */
export class WatchlistStore {
  private state: WatchlistSnapshot = {
    titles: null,
    watch: null,
    movedNames: [],
    error: null,
    pending: new Set(),
  };
  private listeners = new Set<() => void>();
  private revision = 0;
  private versions = new Map<string, number>();
  private reading: Promise<void> | null = null;
  private refreshQueued = false;
  private enrichment = new Map<string, Promise<void>>();
  private attempted = new Set<string>();
  private manualEnrichment = new Map<string, Promise<MutationResult>>();
  private autoStarted = false;
  private autoPaused = false;
  constructor(private request: typeof fetch = (...args) => fetch(...args)) {}
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private publish(patch: Partial<WatchlistSnapshot>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }
  clearError = () => this.publish({ error: null });
  /** Surface a client-side failure (e.g. a drop target that vanished). */
  report = (error: string) => this.publish({ error });
  clearMoved = () => this.publish({ movedNames: [] });
  private async json(url: string, init?: RequestInit): Promise<any> {
    const response = await this.request(url, init);
    const value = await response.json().catch(() => null);
    if (!response.ok)
      throw new Error(
        value?.error ?? "Couldn't save this change. Please try again.",
      );
    return value ?? {};
  }
  load = (): Promise<void> => {
    if (this.state.pending.size) {
      this.refreshQueued = true;
      return Promise.resolve();
    }
    if (this.reading) return this.reading;
    const revision = this.revision;
    this.reading = (async () => {
      try {
        const result = await this.json("/api/titles");
        if (revision !== this.revision || this.state.pending.size) {
          this.refreshQueued = true;
          return;
        }
        this.publish({
          titles: result.titles,
          watch: result.watch ?? null,
          error: null,
          movedNames: result.movedNames?.length
            ? result.movedNames
            : this.state.movedNames,
        });
        if (!this.autoStarted) {
          this.autoStarted = true;
          void this.enrichMissing();
        }
      } catch (e) {
        this.publish({
          error:
            e instanceof Error
              ? e.message
              : "Couldn't load your list. Please retry.",
        });
      } finally {
        this.reading = null;
        if (this.refreshQueued && !this.state.pending.size) {
          this.refreshQueued = false;
          void this.load();
        }
      }
    })();
    return this.reading;
  };
  async mutate(
    id: string,
    patch?: Record<string, unknown>,
    options: {
      method?: "POST" | "PATCH" | "DELETE";
      season?: number;
      enrich?: boolean;
      optimistic?: Partial<Title>;
    } = {},
  ): Promise<MutationResult> {
    if (this.state.pending.has(id))
      throw new Error(
        "This title is still saving. Please try again in a moment.",
      );
    const method = options.method ?? "PATCH";
    const previous = this.state.titles?.find((t) => t.id === id);
    const previousIndex =
      this.state.titles?.findIndex((t) => t.id === id) ?? -1;
    this.revision++;
    this.versions.set(id, (this.versions.get(id) ?? 0) + 1);
    this.publish({
      pending: new Set([...this.state.pending, id]),
      error: null,
      titles:
        method === "DELETE"
          ? (this.state.titles?.filter((t) => t.id !== id) ?? null)
          : options.optimistic
            ? (this.state.titles?.map((t) =>
                t.id === id ? { ...t, ...options.optimistic } : t,
              ) ?? null)
            : this.state.titles,
    });
    try {
      const url = options.enrich
        ? `/api/titles/${encodeURIComponent(id)}/enrich`
        : method === "POST"
          ? "/api/titles"
          : `/api/titles/${encodeURIComponent(id)}${options.season != null ? `/seasons/${options.season}` : ""}`;
      const result = await this.json(url, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(patch ? { body: JSON.stringify(patch) } : {}),
      });
      if (result.title)
        this.replace(result.title, method === "POST" && !options.enrich);
      if (patch && "readyWhenOverride" in patch) this.refreshQueued = true;
      return result;
    } catch (e) {
      if (previous) {
        const titles = [...(this.state.titles ?? [])];
        const index = titles.findIndex((t) => t.id === id);
        if (index >= 0) titles[index] = previous;
        else titles.splice(Math.max(0, previousIndex), 0, previous);
        this.publish({ titles });
      }
      this.publish({
        error:
          e instanceof Error ? e.message : "Connection lost. Please try again.",
      });
      throw e;
    } finally {
      this.revision++;
      const pending = new Set(this.state.pending);
      pending.delete(id);
      this.publish({ pending });
      if (this.refreshQueued && !pending.size && !this.reading) {
        this.refreshQueued = false;
        void this.load();
      }
    }
  }
  private replace(title: Title, allowNew = false) {
    const titles = this.state.titles ?? [];
    this.publish({
      titles: titles.some((t) => t.id === title.id)
        ? titles.map((t) => (t.id === title.id ? title : t))
        : allowNew
          ? [...titles, title]
          : titles,
    });
  }
  private async enrichMissing() {
    const queue = (this.state.titles ?? []).filter(
      (t) =>
        missingMeta(t).length &&
        (!t.enrichedAt || Date.now() - t.enrichedAt > 86_400_000),
    );
    await Promise.all(
      Array.from({ length: 3 }, async () => {
        while (queue.length && !this.autoPaused) {
          const title = queue.shift()!;
          await this.enrich(title, false);
        }
      }),
    );
  }
  /** Explicit card lookup shares mutation lifetime and error recovery across layouts. */
  fillGaps = (title: Title, checkPoster = false): Promise<MutationResult> => {
    const active = this.manualEnrichment.get(title.id);
    if (active) return active;
    const operation = (async () => {
      await this.enrichment.get(title.id);
      if (this.autoPaused)
        throw new Error(
          "Go fetch is running. Please try this title when it finishes.",
        );
      return this.mutate(
        title.id,
        { checkPoster },
        { method: "POST", enrich: true },
      );
    })().finally(() => this.manualEnrichment.delete(title.id));
    this.manualEnrichment.set(title.id, operation);
    return operation;
  };
  repairPoster = (title: Title) => this.enrich(title, true);
  private enrich(title: Title, checkPoster: boolean): Promise<void> {
    const key = `${title.id}:${checkPoster ? title.posterUrl : "metadata"}`;
    if (
      this.attempted.has(key) ||
      this.autoPaused ||
      this.state.pending.has(title.id)
    )
      return Promise.resolve();
    // A repair joins a metadata request already in flight; verify once after it settles.
    const existing = this.enrichment.get(title.id);
    if (existing)
      return existing.then(() => {
        const current = this.state.titles?.find((t) => t.id === title.id);
        if (checkPoster && current?.posterUrl === title.posterUrl)
          return this.enrich(current, true);
      });
    this.attempted.add(key);
    const version = this.versions.get(title.id) ?? 0;
    const promise = (async () => {
      try {
        const result = await this.json(
          `/api/titles/${encodeURIComponent(title.id)}/enrich`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ checkPoster }),
          },
        );
        if (
          version === (this.versions.get(title.id) ?? 0) &&
          !this.state.pending.has(title.id) &&
          result.title
        ) {
          this.revision++;
          this.replace(result.title);
        }
      } catch {
        /* Automatic metadata is optional; explicit Go fetch reports failures. */
      } finally {
        this.enrichment.delete(title.id);
      }
    })();
    this.enrichment.set(title.id, promise);
    return promise;
  }
  async sweep(onBatch: (batch: any) => void) {
    if (this.autoPaused) return;
    this.autoPaused = true;
    await Promise.allSettled([
      ...this.enrichment.values(),
      ...this.manualEnrichment.values(),
    ]);
    let offset = 0;
    try {
      do {
        this.revision++;
        const batch = await this.json("/api/titles/enrich", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offset }),
        });
        this.revision++;
        onBatch(batch);
        await this.load();
        if (batch.nextOffset == null) break;
        offset = batch.nextOffset;
      } while (true);
    } finally {
      this.autoPaused = false;
    }
  }
}
