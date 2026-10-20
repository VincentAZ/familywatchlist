import Link from "next/link";
import type { Metadata } from "next";
import { GUIDES, getGuide } from "@/lib/guides";
import GuideAd from "@/components/GuideAd";

// Shared shell for the public guide articles: reading column, title block,
// prose styling (`.guide-prose` in globals.css), an end-of-article ad unit,
// related-guide links and a signup CTA. Article pages supply semantic HTML
// (h2/p/ul/strong/a) as children and optionally drop a <GuideAd /> mid-body.

/** Builds the page's Metadata from the guide registry entry. */
export function guideMetadata(slug: string): Metadata {
  const guide = getGuide(slug);
  return {
    title: guide.title,
    description: guide.description,
    alternates: { canonical: `/guides/${slug}` },
    openGraph: {
      title: guide.title,
      description: guide.description,
      type: "article",
      images: ["/board.png"],
    },
  };
}

export default function GuideArticle({
  slug,
  children,
}: {
  slug: string;
  children: React.ReactNode;
}) {
  const guide = getGuide(slug);
  // Deterministic "more guides": the next three in registry order.
  const index = GUIDES.findIndex((g) => g.slug === slug);
  const related = [1, 2, 3].map((offset) => GUIDES[(index + offset) % GUIDES.length]);

  return (
    <main className="mx-auto max-w-2xl px-4 py-12 text-sm leading-relaxed text-slate-300 sm:px-6">
      <Link href="/guides" className="text-gold hover:underline">
        ← All guides
      </Link>
      <h1 className="mt-4 text-2xl font-bold text-white">{guide.title}</h1>
      <p className="mt-1 text-xs text-slate-500">Last updated: {guide.updated}</p>

      <article className="guide-prose mt-3">{children}</article>

      <GuideAd />

      <div className="card mt-10 flex flex-wrap items-center gap-3 px-4 py-3">
        <span className="text-xl">🍿</span>
        <p className="min-w-0 flex-1">
          <b className="text-slate-100">Put this into practice.</b> Watch List is a free shared
          watch list for your household — five stages, auto-fetched posters, and everyone on the
          same page.
        </p>
        <a href="/signup" className="btn btn-primary btn-sm shrink-0">
          Start your list
        </a>
      </div>

      <h2 className="mt-10 text-base font-semibold text-white">More guides</h2>
      <ul className="mt-3 space-y-2">
        {related.map((g) => (
          <li key={g.slug}>
            <Link href={`/guides/${g.slug}`} className="text-gold hover:underline">
              {g.title}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
