// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { WatchlistStore } from "@/lib/watchlist-store";
import { orderFor, ordered } from "@/lib/watchlist-order";
import { makeTitle } from "./fixtures";
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status });
const deferred = () => {
  let resolve!: (r: Response) => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<Response>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("shared watchlist", () => {
  it("surfaces a client-side failure through the same error channel as the network", () => {
    const store = new WatchlistStore(vi.fn());
    const seen: (string | null)[] = [];
    store.subscribe(() => seen.push(store.getSnapshot().error));
    store.report("The destination changed. Please try moving this title again.");
    expect(store.getSnapshot().error).toMatch(/destination changed/);
    store.clearError();
    expect(seen).toEqual([
      "The destination changed. Please try moving this title again.",
      null,
    ]);
  });
  it("deduplicates concurrent loads and retains one subscription-independent snapshot", async () => {
    const req = deferred(),
      fetcher = vi.fn(() => req.promise),
      store = new WatchlistStore(fetcher);
    const a = store.load(),
      b = store.load();
    expect(a).toBe(b);
    req.resolve(json({ titles: [makeTitle()] }));
    await a;
    const unsub = store.subscribe(() => {});
    unsub();
    store.subscribe(() => {});
    await settle();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().titles).toHaveLength(1);
  });
  it("restores a rejected deletion without losing another successful edit", async () => {
    const deletion = deferred(),
      a = makeTitle(),
      b = makeTitle("b");
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({ titles: [a, b] }))
      .mockReturnValueOnce(deletion.promise)
      .mockResolvedValueOnce(json({ title: { ...b, notes: "saved" } }));
    const store = new WatchlistStore(fetcher);
    await store.load();
    const failed = store
      .mutate(a.id, undefined, { method: "DELETE" })
      .catch((e) => e);
    expect(store.getSnapshot().titles).toHaveLength(1);
    await store.mutate(b.id, { notes: "saved" });
    deletion.reject(new Error("Offline"));
    await failed;
    expect(store.getSnapshot().titles?.find((t) => t.id === a.id)).toEqual(a);
    expect(store.getSnapshot().titles?.find((t) => t.id === b.id)?.notes).toBe(
      "saved",
    );
    expect(store.getSnapshot().error).toBe("Offline");
  });
  it("rejects HTTP errors and rolls back an optimistic move", async () => {
    const a = makeTitle(),
      fetcher = vi
        .fn()
        .mockResolvedValueOnce(json({ titles: [a] }))
        .mockResolvedValueOnce(json({ error: "Denied" }, 403));
    const store = new WatchlistStore(fetcher);
    await store.load();
    await expect(
      store.mutate(
        a.id,
        { status: "finished" },
        { optimistic: { status: "finished" } },
      ),
    ).rejects.toThrow("Denied");
    expect(store.getSnapshot().titles?.[0].status).toBe("ready");
    expect(store.getSnapshot().pending.size).toBe(0);
  });
  it("never applies a stale read over a completed mutation and coalesces one fresh read", async () => {
    const a = makeTitle(),
      stale = deferred(),
      fresh = deferred(),
      updated = { ...a, notes: "saved" };
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({ titles: [a] }))
      .mockReturnValueOnce(stale.promise)
      .mockResolvedValueOnce(json({ title: updated }))
      .mockReturnValueOnce(fresh.promise);
    const store = new WatchlistStore(fetcher);
    await store.load();
    const load = store.load();
    await store.mutate(a.id, { notes: "saved" });
    stale.resolve(json({ titles: [a] }));
    await load;
    expect(store.getSnapshot().titles?.[0].notes).toBe("saved");
    expect(fetcher).toHaveBeenCalledTimes(4);
    fresh.resolve(json({ titles: [updated] }));
    await settle();
    expect(store.getSnapshot().titles?.[0].notes).toBe("saved");
  });
  it("deduplicates broken-poster repair across remounts", async () => {
    const a = makeTitle(),
      repair = deferred(),
      fetcher = vi
        .fn()
        .mockResolvedValueOnce(json({ titles: [a] }))
        .mockReturnValueOnce(repair.promise);
    const store = new WatchlistStore(fetcher);
    await store.load();
    const p = store.repairPoster(a);
    const q = store.repairPoster(a);
    repair.resolve(json({ title: a }));
    await Promise.all([p, q]);
    await store.repairPoster(a);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("does not retry missing metadata on each layout mount or refresh", async () => {
    const a = makeTitle("a", { posterUrl: null, enrichedAt: null }),
      fetcher = vi
        .fn()
        .mockResolvedValueOnce(json({ titles: [a] }))
        .mockResolvedValueOnce(json({ title: a }))
        .mockResolvedValueOnce(json({ titles: [a] }));
    const store = new WatchlistStore(fetcher);
    await store.load();
    await settle();
    await store.load();
    await settle();
    expect(
      fetcher.mock.calls.filter(([url]) => url.endsWith("/enrich")),
    ).toHaveLength(1);
  });
  it("discards stale enrichment after an edit", async () => {
    const a = makeTitle(),
      response = deferred(),
      fetcher = vi
        .fn()
        .mockResolvedValueOnce(json({ titles: [a] }))
        .mockReturnValueOnce(response.promise)
        .mockResolvedValueOnce(json({ title: { ...a, notes: "new" } }));
    const store = new WatchlistStore(fetcher);
    await store.load();
    const repair = store.repairPoster(a);
    await store.mutate(a.id, { notes: "new" });
    response.resolve(json({ title: a }));
    await repair;
    expect(store.getSnapshot().titles?.[0].notes).toBe("new");
  });
});
describe("filtered ordering", () => {
  const titles = ["a", "b", "c", "d"].map((id, i) =>
    makeTitle(id, { sortOrder: 4096 - i * 1024 }),
  );
  it("moves C below D while hidden B remains between A and D", () => {
    const sortOrder = orderFor(titles, "c", "ready", {
      id: "d",
      side: "after",
    });
    expect(
      ordered(
        titles.map((t) => (t.id === "c" ? { ...t, sortOrder } : t)),
        "ready",
      ).map((t) => t.id),
    ).toEqual(["a", "b", "d", "c"]);
  });
  it("inserts before visible C using the full neighbouring B", () =>
    expect(orderFor(titles, "d", "ready", { id: "c", side: "before" })).toBe(
      2560,
    ));
  it("handles cross-column placement and refuses a vanished anchor", () => {
    expect(orderFor(titles, "outside", "ready", "first")).toBe(5120);
    expect(() =>
      orderFor(titles, "a", "ready", { id: "gone", side: "after" }),
    ).toThrow("destination changed");
  });
});

describe("explicit card metadata lookup", () => {
  it("deduplicates a pending lookup, reports failure, and allows retry without losing the title", async () => {
    const title = makeTitle("gaps", { genres: null }),
      request = deferred();
    const updated = { ...title, genres: "Drama" };
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({ titles: [title] }))
      .mockReturnValueOnce(request.promise)
      .mockResolvedValueOnce(json({ title: updated }));
    const store = new WatchlistStore(fetcher);
    await store.load();
    const first = store.fillGaps(title),
      second = store.fillGaps(title);
    expect(first).toBe(second);
    const rejected = expect(first).rejects.toThrow("Lookup unavailable");
    await settle();
    expect(store.getSnapshot().pending.has(title.id)).toBe(true);
    request.resolve(json({ error: "Lookup unavailable" }, 503));
    await rejected;
    expect(store.getSnapshot().titles).toEqual([title]);
    expect(store.getSnapshot().pending.size).toBe(0);
    await store.fillGaps(title);
    expect(fetcher.mock.calls[2][0]).toBe("/api/titles/gaps/enrich");
    expect(store.getSnapshot().titles).toEqual([updated]);
  });
  it("waits for automatic lookup before applying an explicit update", async () => {
    const title = makeTitle("gaps", { posterUrl: null, enrichedAt: null }),
      automatic = deferred();
    const updated = { ...title, posterUrl: "/replacement.jpg" };
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(json({ titles: [title] }))
      .mockReturnValueOnce(automatic.promise)
      .mockResolvedValueOnce(json({ title: updated }));
    const store = new WatchlistStore(fetcher);
    await store.load();
    const manual = store.fillGaps(title);
    await settle();
    expect(fetcher).toHaveBeenCalledTimes(2);
    automatic.resolve(json({ title }));
    await manual;
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(store.getSnapshot().titles).toEqual([updated]);
  });
});

it("Go fetch waits for a card lookup and still proceeds if that lookup fails", async () => {
  const title = makeTitle("gaps"),
    card = deferred();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(json({ titles: [title] }))
    .mockReturnValueOnce(card.promise)
    .mockResolvedValueOnce(json({ processed: 1, total: 1, nextOffset: null }))
    .mockResolvedValueOnce(json({ titles: [title] }));
  const store = new WatchlistStore(fetcher);
  await store.load();
  const lookup = store.fillGaps(title).catch(() => {});
  await settle();
  const sweep = store.sweep(() => {});
  await settle();
  expect(fetcher).toHaveBeenCalledTimes(2);
  card.resolve(json({ error: "Lookup failed" }, 503));
  await Promise.all([lookup, sweep]);
  expect(fetcher.mock.calls[2][0]).toBe("/api/titles/enrich");
  expect(store.getSnapshot().pending.size).toBe(0);
});
