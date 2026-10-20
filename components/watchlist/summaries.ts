export function joinTitleNames(names: string[]): string {
  if (names.length <= 2) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

// Human summary of a "Go fetch" sweep, from per-field fill counts.
export function fetchSummary(
  found: Record<string, number>,
  updated: number,
  deadPosters: number,
  stillMissing: number,
): string {
  const n = (k: string) => found[k] ?? 0;
  const plural = (count: number, word: string) =>
    `${count} ${word}${count === 1 ? "" : "s"}`;
  const parts: string[] = [];
  if (n("posterUrl")) parts.push(plural(n("posterUrl"), "poster"));
  if (n("trailerKey")) parts.push(plural(n("trailerKey"), "trailer"));
  if (n("imdbRating")) parts.push(plural(n("imdbRating"), "rating"));
  if (n("imdbId")) parts.push(plural(n("imdbId"), "IMDb match"));
  if (n("watchProviders"))
    parts.push(plural(n("watchProviders"), "streaming service"));
  const rest =
    n("description") + n("year") + n("releaseDate") + n("type") + n("genres");
  if (rest) parts.push(plural(rest, "other detail"));

  let msg = parts.length
    ? `🐾 Go fetch brought back ${parts.join(", ")} (${plural(updated, "title")} updated)`
    : "🐾 Nothing new to fetch — every title already has its art and info";
  if (deadPosters) msg += ` · ${plural(deadPosters, "dead poster link")} found`;
  if (stillMissing) {
    msg += ` · ${stillMissing} title${stillMissing === 1 ? "" : "s"} still missing art or a trailer (no match found)`;
  }
  return msg;
}
