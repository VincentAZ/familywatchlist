import type { Metadata } from "next";
import Link from "next/link";
import { GUIDES } from "@/lib/guides";

// Guides index. No ad unit here: it's a navigation page, and AdSense flags
// ads on screens whose main purpose is navigation.

export const metadata: Metadata = {
  title: "Guides",
  description:
    "Practical guides to tracking what you watch: organizing a family watch list, beating what-to-watch fatigue, and never missing a premiere.",
  alternates: { canonical: "/guides" },
};

export default function GuidesIndexPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="text-2xl font-bold text-white">Guides</h1>
      <p className="mt-2 text-sm leading-relaxed text-slate-400">
        Practical, no-fluff guides on tracking what your household watches — building a list
        people actually use, picking faster, and never losing a show again.
      </p>
      <ul className="mt-8 space-y-4">
        {GUIDES.map((g) => (
          <li key={g.slug}>
            <Link href={`/guides/${g.slug}`} className="card block p-5 transition hover:border-gold/30">
              <h2 className="font-semibold text-white">{g.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{g.description}</p>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
