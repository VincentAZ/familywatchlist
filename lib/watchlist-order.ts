import type { Status, Title } from "@/lib/types";

export type OrderAnchor =
  | { id: string; side: "before" | "after" }
  | "first"
  | "last";
export function ordered(titles: Title[], status: Status): Title[] {
  return titles
    .filter((t) => t.status === status)
    .sort((a, b) => b.sortOrder - a.sortOrder || a.id.localeCompare(b.id));
}

/** Resolve visible neighbours by ID against the complete, unfiltered column. */
export function orderFor(
  titles: Title[],
  movingId: string,
  status: Status,
  anchor: OrderAnchor,
): number {
  const rest = ordered(titles, status).filter((t) => t.id !== movingId);
  let index = anchor === "first" ? 0 : rest.length;
  if (typeof anchor === "object") {
    const at = rest.findIndex((t) => t.id === anchor.id);
    if (at < 0)
      throw new Error(
        "The destination changed. Please try moving this title again.",
      );
    index = at + (anchor.side === "after" ? 1 : 0);
  }
  const above = rest[index - 1],
    below = rest[index];
  if (above && below) return (above.sortOrder + below.sortOrder) / 2;
  return above
    ? above.sortOrder - 1024
    : below
      ? below.sortOrder + 1024
      : Date.now();
}
