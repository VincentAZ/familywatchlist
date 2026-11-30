import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { GUIDES } from "@/lib/guides";
import { meteringEnabled, monthlyIncludedCredits } from "@/lib/credits";

// Public landing page. Signed-in users go straight to their board; everyone
// else (including Google's site reviewer) gets a real content page. No ad
// units here on purpose: AdSense treats mostly-navigational marketing pages
// as "screens without publisher content".

export const metadata: Metadata = {
  description:
    "A free shared watch list for your household. Track shows and movies across five stages — coming soon, ready, watching, finished, stopped — with posters, trailers and release dates fetched for you.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Watch List — shared TV & movie tracker",
    description:
      "One shared list for everything your household watches, from 'coming soon' to 'loved it'.",
    type: "website",
    images: ["/board.png"],
  },
};

const FEATURES: Array<{ emoji: string; title: string; body: string }> = [
  {
    emoji: "🎬",
    title: "A board, not a pile",
    body: "Five stages — Coming Soon, Ready to Watch, Watching, Finished, Stopped — so the list reflects real life. Drag cards as things change.",
  },
  {
    emoji: "🖼️",
    title: "Posters & trailers, fetched for you",
    body: "Type a title and it's matched to IMDb: ★ rating, plot, high-res poster art and an official trailer you can watch right on the card.",
  },
  {
    emoji: "👪",
    title: "One list for the whole household",
    body: "Invite your family by email. Everyone sees and edits the same board, with 'added by' attribution so you know whose pick that was.",
  },
  {
    emoji: "📅",
    title: "Release-date radar",
    body: "Unreleased movies and next seasons sit in Coming Soon with their date — and get an 'Out now' nudge the moment they drop.",
  },
  {
    emoji: "⭐",
    title: "Ratings that mean something",
    body: "Rate everything you finish: Not for me, Liked, or Loved!! Your history becomes the family's memory of what worked.",
  },
  {
    emoji: "🤖",
    title: "An assistant that knows your taste",
    body: "On Premium, ask the AI for tonight's pick based on what you loved, or just say 'add Dune: Part Two' and it's on the board.",
  },
];

// Mirrors the tier copy in components/UpgradePanel.tsx. Paid prices are
// Stripe-dynamic, so the landing page shows taglines only.
const TIERS: Array<{ name: string; tagline: string; features: string[]; highlight?: boolean }> = [
  {
    name: "Free",
    tagline: "Everything you need to track together",
    features: [
      "Shared household watchlist",
      "IMDb search & posters",
      "No ads",
      "Try the AI assistant free",
    ],
  },
  {
    name: "Premium",
    tagline: "The full experience",
    features: [
      "Everything in Free",
      "AI assistant: picks for tonight from what you loved",
      "Add, move & rate titles by chatting",
      "Monthly AI credits included",
    ],
    highlight: true,
  },
];

export default async function LandingPage() {
  // DB-backed: a token whose user row is gone renders this page instead of
  // bouncing to /board (whose layout would send it straight back here).
  if (await getSessionUser()) redirect("/board");
  const included = meteringEnabled() ? monthlyIncludedCredits() : 0;
  const tiers = TIERS.map((tier) =>
    tier.name === "Premium" && included > 0
      ? {
          ...tier,
          features: tier.features.map((f) =>
            f === "Monthly AI credits included"
              ? `${included} AI credits included every month`
              : f,
          ),
        }
      : tier,
  );

  return (
    <main className="mx-auto w-full max-w-[1100px] px-4 pb-20 sm:px-6">
      {/* Hero */}
      <section className="pt-14 text-center sm:pt-20">
        <h1 className="mx-auto max-w-3xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
          One shared list for everything your household watches
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-base text-slate-400">
          Stop asking &ldquo;what was that show we wanted to see?&rdquo; Watch List is a free,
          shared TV &amp; movie tracker: five stages from{" "}
          <span className="text-slate-200">coming soon</span> to{" "}
          <span className="text-slate-200">loved it</span>, with posters, trailers and release
          dates fetched for you.
        </p>
        <div className="mt-7 flex items-center justify-center gap-3">
          <a href="/signup" className="btn btn-primary">
            Start your list — free
          </a>
          <a href="/login" className="btn btn-ghost">
            Sign in
          </a>
        </div>
        <div className="card mt-10 overflow-hidden p-1.5 sm:p-2">
          <img
            src="/board.png"
            alt="The Watch List board: title cards with posters organized into Coming Soon, Ready to Watch, Watching, Finished and Stopped columns"
            width={1440}
            height={900}
            className="w-full rounded-lg"
          />
        </div>
      </section>

      {/* Features */}
      <section className="mt-16 sm:mt-24">
        <h2 className="text-center text-2xl font-bold text-white">
          Built for how families actually watch
        </h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <div key={f.title} className="card p-5">
              <div className="text-2xl">{f.emoji}</div>
              <h3 className="mt-2 font-semibold text-white">{f.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section className="mt-16 sm:mt-24">
        <h2 className="text-center text-2xl font-bold text-white">Free forever, fancier if you like</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-sm text-slate-400">
          The watchlist is free for your whole household, with no ads. Premium adds the AI
          assistant — current prices are in the app.
        </p>
        <div className="mx-auto mt-8 grid max-w-2xl gap-4 sm:grid-cols-2">
          {tiers.map((tier) => (
            <div
              key={tier.name}
              className={`card flex flex-col p-5 ${tier.highlight ? "border-gold/40 bg-gold/[0.04]" : ""}`}
            >
              <h3 className="font-semibold text-white">{tier.name}</h3>
              <p className="mt-1 text-xs text-slate-500">{tier.tagline}</p>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-300">
                {tier.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <span className={tier.highlight ? "text-gold" : "text-emerald-400"}>✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Guides teaser */}
      <section className="mt-16 sm:mt-24">
        <h2 className="text-center text-2xl font-bold text-white">Watch smarter</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-sm text-slate-400">
          Practical guides on running a watch list your family will actually use.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {GUIDES.slice(0, 4).map((g) => (
            <Link key={g.slug} href={`/guides/${g.slug}`} className="card block p-5 transition hover:border-gold/30">
              <h3 className="font-semibold text-white">{g.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{g.description}</p>
            </Link>
          ))}
        </div>
        <p className="mt-6 text-center">
          <Link href="/guides" className="text-sm text-gold hover:underline">
            All guides →
          </Link>
        </p>
      </section>

      {/* Final CTA */}
      <section className="mt-16 text-center sm:mt-24">
        <div className="card mx-auto max-w-2xl px-6 py-10">
          <div className="text-4xl">🍿</div>
          <h2 className="mt-3 text-2xl font-bold text-white">Movie night starts here</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
            Create your list, invite the family, and never lose track of a show again.
          </p>
          <a href="/signup" className="btn btn-primary mt-6">
            Get started — it&apos;s free
          </a>
        </div>
      </section>
    </main>
  );
}
