import { afterEach, expect, it, vi } from "vitest";
import { searchImdb } from "@/lib/imdb-search";

const film = { id: "tt35621542", l: "Remain", qid: "movie", y: 2027 };
const partial = { id: "tt4991112", l: "They Remain", qid: "movie", y: 2018 };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("ranks exact titles first, keeps distinct adaptations, and excludes people and games", async () => {
  const series = { id: "tt37344004", l: "Remain", qid: "tvMiniSeries" };
  vi.stubGlobal("fetch", async () => Response.json({ d: [
    partial, { id: "nm1234567", l: "Remain" }, film, series,
    { id: "tt1234567", l: "Remain", qid: "videoGame" },
  ] }));
  expect((await searchImdb(" reMAin ")).map((item) => item.imdbId)).toEqual([film.id, series.id, partial.id]);
  expect(await searchImdb("remain", "series")).toMatchObject([{ imdbId: series.id, type: "mini_series" }]);
});

it.each([film.id, `https://www.imdb.com/title/${film.id}/?ref_=share`])(
  "looks up %s by ID and discards unrelated suggestions",
  async (input) => {
    const fetcher = vi.fn(async () => Response.json({ d: [partial, film] }));
    vi.stubGlobal("fetch", fetcher);
    expect(await searchImdb(input)).toMatchObject([{ imdbId: film.id, title: "Remain", year: "2027" }]);
    expect(fetcher).toHaveBeenCalledWith(expect.stringContaining(`/t/${film.id}.json`), expect.anything());
  },
);

it("falls back to OMDb by exact ID when IMDb suggests a different title", async () => {
  vi.stubEnv("OMDB_API_KEY", "fixture");
  const fetcher = vi.fn()
    .mockResolvedValueOnce(Response.json({ d: [partial] }))
    .mockResolvedValueOnce(Response.json({ imdbID: film.id, Title: film.l, Type: "movie" }));
  vi.stubGlobal("fetch", fetcher);
  expect(await searchImdb(film.id)).toMatchObject([{ imdbId: film.id }]);
  expect(fetcher.mock.calls[1][0].searchParams.get("i")).toBe(film.id);
});

it("uses OMDb name search during an IMDb outage and reports a second provider failure", async () => {
  vi.stubEnv("OMDB_API_KEY", "fixture");
  const fetcher = vi.fn().mockImplementation(async (url: URL | string) =>
    url instanceof URL
      ? Response.json({ Search: [{ imdbID: film.id, Title: film.l, Type: "movie" }] })
      : new Response(null, { status: 503 }),
  );
  vi.stubGlobal("fetch", fetcher);
  expect(await searchImdb("Remain")).toMatchObject([{ imdbId: film.id }]);
  expect(fetcher.mock.calls[1][0].searchParams.get("s")).toBe("remain");
  fetcher.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(
    Response.json({ Response: "False", Error: "Request limit reached!" }),
  );
  await expect(searchImdb("Remain")).rejects.toThrow();
});

it("surfaces an OMDb exact match when IMDb only has partial matches and deduplicates shared IDs", async () => {
  vi.stubEnv("OMDB_API_KEY", "fixture");
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(Response.json({ d: [partial] }))
    .mockResolvedValueOnce(Response.json({ Search: [partial, film].map((item) => ({
      imdbID: item.id, Title: item.l, Type: item.qid,
    })) })));
  expect((await searchImdb("remain")).map((item) => item.imdbId)).toEqual([film.id, partial.id]);
});
