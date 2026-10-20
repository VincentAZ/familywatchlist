// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Title } from "@/lib/types";
import type { TitleSeason } from "@/lib/seasons";
const repo = vi.hoisted(() => ({
  getTitle: vi.fn(),
  updateTitle: vi.fn(),
  syncSeasonStatuses: vi.fn(),
  updateSeason: vi.fn(),
}));
vi.mock("@/lib/repo", () => repo);
import { mutateTitle } from "@/lib/title-mutations";
import { deriveShowStatus } from "@/lib/seasons";
let state: Title;
beforeEach(() => {
  vi.clearAllMocks();
  state = {
    id: "show",
    title: "Fixture show",
    type: "series",
    status: "ready",
    rating: null,
    seasons: [
      { seasonNumber: 1, status: "ready", rating: null, statusSource: "user" },
      {
        seasonNumber: 2,
        status: "staging",
        rating: null,
        statusSource: "auto",
      },
    ] as TitleSeason[],
  } as Title;
  repo.getTitle.mockImplementation(async () => state);
  repo.updateTitle.mockImplementation(
    async (_id, _household, patch) => (state = { ...state, ...patch }),
  );
  repo.syncSeasonStatuses.mockImplementation(
    async (_id, _household, seasons) => {
      state.seasons = seasons;
    },
  );
  repo.updateSeason.mockImplementation(async (_id, _household, n, patch) => {
    state.seasons = state.seasons!.map((s) =>
      s.seasonNumber === n ? { ...s, ...patch } : s,
    );
    state.status = deriveShowStatus(state.seasons)!;
    return {
      title: state,
      season: state.seasons.find((s) => s.seasonNumber === n),
    };
  });
});
describe("shared HTTP/assistant title mutation", () => {
  it("moves the frontier, so later reconciliation preserves the move", async () => {
    const result = await mutateTitle("show", "home", { status: "watching" });
    expect(result.title.seasons![0].status).toBe("watching");
    expect(deriveShowStatus(result.title.seasons!)).toBe("watching");
    expect(repo.syncSeasonStatuses).toHaveBeenCalledWith(
      "show",
      "home",
      expect.any(Array),
      "user",
    );
  });
  it("finishes and rates the completed season even when the show advances", async () => {
    const result = await mutateTitle("show", "home", {
      status: "finished",
      rating: "loved",
    });
    expect(result.changedSeasons).toEqual([1]);
    expect(result.title.status).toBe("staging");
    expect(result.title.seasons![0].rating).toBe("loved");
    expect(result.title.rating).toBeNull();
  });
  it("stopping the show stops the remaining seasons", async () => {
    const result = await mutateTitle("show", "home", { status: "dropped" });
    expect(result.changedSeasons).toEqual([1, 2]);
    expect(result.title.status).toBe("dropped");
  });
  it("rejects invalid notes before changing anything", async () => {
    await expect(
      mutateTitle("show", "home", { notes: "x".repeat(4001) }),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.updateTitle).not.toHaveBeenCalled();
    expect(repo.syncSeasonStatuses).not.toHaveBeenCalled();
  });
  it("rejects premature ratings and household-inaccessible titles", async () => {
    await expect(
      mutateTitle("show", "home", { rating: "loved" }),
    ).rejects.toMatchObject({ status: 400 });
    repo.getTitle.mockResolvedValue(null);
    await expect(
      mutateTitle("show", "other", { status: "watching" }),
    ).rejects.toMatchObject({ status: 404 });
  });
  it("keeps movie ratings on the title", async () => {
    state = { ...state, type: "movie", seasons: [] };
    expect(
      (
        await mutateTitle("show", "home", {
          status: "finished",
          rating: "liked",
        })
      ).title.rating,
    ).toBe("liked");
  });
});
