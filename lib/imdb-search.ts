import { omdbDetails, omdbEnabled, omdbSearch } from "@/lib/omdb";
import { parseImdbId, type TitleSearchItem, type TitleType } from "@/lib/types";

type Suggestion = {
  id?: string;
  l?: string;
  qid?: string;
  y?: number;
  i?: { imageUrl?: string };
};

const titleTypes = new Map<string, TitleType>([
  ["movie", "movie"], ["tvMovie", "movie"], ["short", "movie"],
  ["tvShort", "movie"], ["video", "movie"], ["tvSpecial", "movie"],
  ["tvSeries", "series"], ["tvMiniSeries", "mini_series"],
]);

async function imdbSuggestions(query: string): Promise<TitleSearchItem[]> {
  const term = query.toLowerCase();
  const prefix = /^[a-z0-9]/.exec(term)?.[0] ?? "_";
  const url = `https://v3.sg.media-imdb.com/suggestion/${prefix}/${encodeURIComponent(term)}.json`;
  const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw new Error(`IMDb suggestions failed (${response.status})`);
  const data = await response.json();
  if (!Array.isArray(data.d)) throw new Error("Invalid IMDb suggestion response");

  return (data.d as Suggestion[]).flatMap((hit) => {
    const type = titleTypes.get(hit.qid ?? "");
    if (!type || !hit.l || !hit.id || !/^tt\d+$/.test(hit.id)) return [];
    return [{
      imdbId: hit.id,
      title: hit.l,
      type,
      year: hit.y ? String(hit.y) : null,
      posterUrl: hit.i?.imageUrl?.replace(/\._V1_\.jpg$/, "._V1_SX600.jpg") ?? null,
    }];
  });
}

export async function searchImdb(input: string, type?: "movie" | "series"): Promise<TitleSearchItem[]> {
  const imdbId = parseImdbId(input);
  const query = imdbId ?? input.trim().toLowerCase();
  if (!query || query.length > 300) return [];
  const matches = (item: TitleSearchItem) =>
    (!imdbId || item.imdbId === imdbId) &&
    (!type || item.type === type || (type === "series" && item.type === "mini_series"));

  let results: TitleSearchItem[] = [];
  try {
    results = (await imdbSuggestions(query)).filter(matches);
  } catch (error) {
    if (!omdbEnabled()) throw error;
  }
  const exact = (item: TitleSearchItem) => imdbId ? item.imdbId === imdbId : item.title.toLowerCase() === query;
  if (omdbEnabled() && !results.some(exact)) {
    try {
      if (imdbId) {
        const details = await omdbDetails(imdbId);
        if (details && matches(details)) results.push(details);
      } else {
        const more = await omdbSearch(query, type);
        const seen = new Set(results.map((item) => item.imdbId));
        results.push(...more.filter((item) => !seen.has(item.imdbId)));
      }
    } catch (error) {
      if (!results.length) throw error;
    }
  }

  // Preserve provider relevance among equally good matches.
  return results.sort((a, b) => Number(exact(b)) - Number(exact(a)));
}
