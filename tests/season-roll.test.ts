// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  applyShowStatusToFrontier,
  deriveShowStatus,
  rollWatchingForward,
  type TitleSeason,
} from "@/lib/seasons";

const season = (
  seasonNumber: number,
  status: TitleSeason["status"],
  overrides: Partial<TitleSeason> = {},
): TitleSeason => ({
  id: `s${seasonNumber}`,
  titleId: "t",
  seasonNumber,
  episodeCount: 10,
  airedEpisodes: 10,
  premiereDate: "2020-01-01",
  finaleDate: "2020-03-01",
  status,
  statusSource: "auto",
  rating: null,
  createdAt: 0,
  updatedAt: 0,
  statusChangedAt: 0,
  ...overrides,
});

describe("rollWatchingForward", () => {
  it("rolls on to the next fully aired season", () => {
    const seasons = [
      season(1, "finished"),
      season(2, "finished"),
      season(3, "ready"),
      season(4, "staging", { airedEpisodes: 0 }),
    ];
    expect(rollWatchingForward(seasons, 2, "binge")).toBe(3);
  });

  it("stays put when the next season is still airing under the binge rule", () => {
    const seasons = [season(1, "finished"), season(2, "staging", { airedEpisodes: 4 })];
    expect(rollWatchingForward(seasons, 1, "binge")).toBeNull();
    expect(rollWatchingForward(seasons, 1, "first_episode")).toBe(2);
  });

  it("leaves a next season the user placed by hand alone", () => {
    const seasons = [
      season(1, "finished"),
      season(2, "staging", { statusSource: "user" }),
    ];
    expect(rollWatchingForward(seasons, 1, "binge")).toBeNull();
  });

  it("ignores backfilled old seasons while a later one is open", () => {
    const seasons = [
      season(1, "finished"),
      season(2, "ready"),
      season(3, "watching"),
      season(4, "ready"),
    ];
    // Wrapping S1 while S2 is still open and S3 is on the go: nothing moves.
    expect(rollWatchingForward(seasons, 1, "binge")).toBeNull();
  });

  it("does nothing at the end of the show", () => {
    const seasons = [season(1, "finished"), season(2, "finished")];
    expect(rollWatchingForward(seasons, 2, "binge")).toBeNull();
    expect(deriveShowStatus(seasons)).toBe("finished");
  });

  it("respects a tracked-season hint", () => {
    const seasons = [season(1, "ready"), season(2, "finished"), season(3, "ready")];
    expect(rollWatchingForward(seasons, 2, "binge", 2)).toBe(3);
    expect(rollWatchingForward(seasons, 2, "binge", null)).toBeNull();
  });
});

describe("applyShowStatusToFrontier with roll-forward", () => {
  it("keeps a bingeing show in watching when finished lands on the frontier", () => {
    const seasons = [season(1, "watching"), season(2, "ready")];
    const result = applyShowStatusToFrontier(seasons, "finished", null, "binge");
    expect(result.rolledTo).toBe(2);
    expect(result.changedSeasonNumbers).toEqual([1, 2]);
    expect(result.showStatus).toBe("watching");
    expect(result.seasons.map((s) => s.status)).toEqual(["finished", "watching"]);
  });

  it("only rolls when the finished season was being watched", () => {
    const seasons = [season(1, "ready"), season(2, "ready")];
    const result = applyShowStatusToFrontier(seasons, "finished", null, "binge");
    expect(result.rolledTo).toBeNull();
    expect(result.showStatus).toBe("ready");
  });

  it("never rolls without a ready-when rule (legacy callers)", () => {
    const seasons = [season(1, "watching"), season(2, "ready")];
    const result = applyShowStatusToFrontier(seasons, "finished");
    expect(result.rolledTo).toBeNull();
    expect(result.showStatus).toBe("ready");
  });

  it("stopping still drops every later season", () => {
    const seasons = [season(1, "watching"), season(2, "ready"), season(3, "staging")];
    const result = applyShowStatusToFrontier(seasons, "dropped", null, "binge");
    expect(result.rolledTo).toBeNull();
    expect(result.showStatus).toBe("dropped");
    expect(result.changedSeasonNumbers).toEqual([1, 2, 3]);
  });
});
