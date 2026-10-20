// Registry of the public guide articles. The guides index, the individual
// article shells, the landing page teaser and the sitemap all read from this
// one list, so adding a guide = one entry here + one page.tsx.

export type GuideMeta = {
  slug: string;
  title: string;
  /** Meta description + index blurb (aim for ~140-160 chars). */
  description: string;
  /** Human-readable "Last updated" line. */
  updated: string;
};

export const GUIDES: GuideMeta[] = [
  {
    slug: "family-watch-list",
    title: "How to organize a family watch list everyone actually uses",
    description:
      "A practical system for building a shared household watch list — one list, clear stages, and habits that keep the whole family using it.",
    updated: "July 18, 2026",
  },
  {
    slug: "five-stage-method",
    title: "The five-stage method: track shows from coming soon to finished",
    description:
      "Why five stages — Coming Soon, Ready, Watching, Finished, Stopped — beat a single to-watch pile, and how to run your list like a board.",
    updated: "July 18, 2026",
  },
  {
    slug: "stop-losing-track-of-shows",
    title: "How to stop losing track of shows across streaming services",
    description:
      "Shows scattered across five streaming apps? Here's how to keep one source of truth for what you're watching, no matter where it streams.",
    updated: "July 18, 2026",
  },
  {
    slug: "what-to-watch-tonight",
    title: "How to decide what to watch tonight (without 40 minutes of scrolling)",
    description:
      "Beat decision fatigue: simple rules for picking tonight's show or movie fast, from a ready-to-watch shortlist to tie-breakers that work.",
    updated: "July 18, 2026",
  },
  {
    slug: "never-miss-a-premiere",
    title: "Never miss a season premiere again",
    description:
      "How to track unreleased movies and upcoming seasons so new episodes never slip past you — release dates, radar lists, and out-now nudges.",
    updated: "July 18, 2026",
  },
  {
    slug: "rate-what-you-watch",
    title: "Why rating what you finish makes your next pick better",
    description:
      "A three-level rating habit — not for me, liked, loved — turns your watch history into better recommendations for the whole household.",
    updated: "July 18, 2026",
  },
  {
    slug: "watching-with-kids",
    title: "Managing a shared family queue when you're watching with kids",
    description:
      "Keeping grown-up shows, family movie nights and kids' picks in one shared queue — without losing track of who's watching what with whom.",
    updated: "July 18, 2026",
  },
  {
    slug: "escape-the-spreadsheet",
    title: "Moving your watch list out of spreadsheets and notes apps",
    description:
      "Spreadsheets and notes apps are where watch lists go to die. How to migrate to a purpose-built tracker without losing what you've logged.",
    updated: "July 18, 2026",
  },
];

export function getGuide(slug: string): GuideMeta {
  const guide = GUIDES.find((g) => g.slug === slug);
  if (!guide) throw new Error(`Unknown guide slug: ${slug}`);
  return guide;
}
