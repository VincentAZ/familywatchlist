import Link from "next/link";

// Header for the logged-out/public pages (landing, guides). Sign in and Get
// started are deliberately plain <a> tags, not <Link>: they force a full
// document load, so the AdSense script loaded on content pages can never
// follow a client-side navigation onto the auth screens (AdSense forbids ads
// on screens without publisher content — that's what got the site flagged).
export default function PublicHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-ink/85 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-[1100px] items-center gap-5 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 text-sm font-bold tracking-tight text-white">
          <span className="text-xl">🍿</span> Watch List
        </Link>
        <nav className="flex flex-1 items-center gap-4 text-sm">
          <Link href="/guides" className="text-slate-400 transition hover:text-white">
            Guides
          </Link>
        </nav>
        <a href="/login" className="btn btn-ghost btn-sm">
          Sign in
        </a>
        <a href="/signup" className="btn btn-primary btn-sm">
          Get started
        </a>
      </div>
    </header>
  );
}
