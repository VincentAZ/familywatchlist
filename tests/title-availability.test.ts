import { describe, expect, it } from "vitest";
import { isOutNow } from "@/lib/title-availability";
import { DEFAULT_WATCH_SETTINGS, type TitleSeason } from "@/lib/seasons";
import { makeTitle } from "./fixtures";

const season = (overrides: Partial<TitleSeason> = {}): TitleSeason => ({
  id: "season",
  titleId: "show",
  seasonNumber: 1,
  episodeCount: 10,
  airedEpisodes: 10,
  premiereDate: "2020-01-01",
  finaleDate: "2020-03-01",
  status: "staging",
  statusSource: "user",
  rating: null,
  createdAt: 1,
  updatedAt: 1,
  statusChangedAt: 1,
  ...overrides,
});
const show = (seasons: TitleSeason[]) =>
  makeTitle("show", { type: "series", status: "staging", seasons });

describe("shared Out now prompts", () => {
  it("includes released movies held in Coming Soon, but not future or already moved titles", () => {
    expect(isOutNow(makeTitle("film", { status: "staging" }), null)).toBe(true);
    expect(
      isOutNow(
        makeTitle("film", { status: "staging", releaseDate: "2999-01-01" }),
        null,
      ),
    ).toBe(false);
    expect(isOutNow(makeTitle("film"), null)).toBe(false);
  });
  it("includes a fully aired season that the household manually kept in Coming Soon", () => {
    expect(isOutNow(show([season()]), DEFAULT_WATCH_SETTINGS)).toBe(true);
  });
  it("does not use a show's old premiere or a finished season to claim its next season is available", () => {
    const title = show([
      season({ status: "finished" }),
      season({
        seasonNumber: 2,
        airedEpisodes: 0,
        premiereDate: "2999-01-01",
        finaleDate: "2999-03-01",
      }),
    ]);
    expect(isOutNow(title, DEFAULT_WATCH_SETTINGS)).toBe(false);
  });
  it("respects household readiness and the per-show override", () => {
    const title = show([
      season({ airedEpisodes: 1, finaleDate: "2999-03-01" }),
    ]);
    expect(isOutNow(title, DEFAULT_WATCH_SETTINGS)).toBe(false);
    expect(
      isOutNow(title, {
        ...DEFAULT_WATCH_SETTINGS,
        readyWhen: "first_episode",
      }),
    ).toBe(true);
    expect(
      isOutNow(
        { ...title, readyWhenOverride: "first_episode" },
        DEFAULT_WATCH_SETTINGS,
      ),
    ).toBe(true);
    expect(
      isOutNow(
        { ...title, readyWhenOverride: "binge" },
        { ...DEFAULT_WATCH_SETTINGS, readyWhen: "first_episode" },
      ),
    ).toBe(false);
  });
  it("uses the requested season and does not infer availability from missing season data", () => {
    const title = { ...show([season()]), title: "Example (S2)" };
    expect(isOutNow(title, DEFAULT_WATCH_SETTINGS)).toBe(false);
    expect(isOutNow(show([]), DEFAULT_WATCH_SETTINGS)).toBe(false);
  });
});
