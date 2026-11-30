"use client";

import { useAppearance } from "@/components/AppearanceProvider";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";

const LINKS = [
  { href: "/board", label: "Watchlist" },
  { href: "/settings", label: "Settings" },
];

export default function Nav({
  user,
  plan = "premium",
  billingOn = false,
}: {
  user: {
    name: string | null;
    email: string;
    image: string | null;
    householdName: string;
  };
  plan?: "free" | "plus" | "premium";
  billingOn?: boolean;
}) {
  const pathname = usePathname();
  const { openSelector, appearance } = useAppearance();
  const argon = appearance.layout === "board";
  if (pathname === "/board" && appearance.layout !== "classic") return null;

  return (
    <header
      className={`sticky top-0 z-40 border-b border-wl-line bg-ink/85 backdrop-blur ${argon ? "argon-nav" : ""}`}
    >
      <div className="nav-inner mx-auto flex h-14 w-full max-w-[1400px] items-center gap-2 px-3 sm:px-6">
        <Link
          href="/board"
          className="flex items-center gap-2 font-semibold text-wl-strong"
        >
          <span
            className={argon ? "argon-brand-icon" : "text-xl"}
            aria-hidden="true"
          >
            {argon ? "🎬" : "🍿"}
          </span>
          <span className="hidden sm:inline">
            <span className={argon ? "argon-brand-name" : ""}>Watch List</span>
            {argon && (
              <span className="argon-brand-subtitle">
                Shared Household Screening Room
              </span>
            )}
          </span>
        </Link>
        <span className="hidden truncate rounded-full border border-wl-line bg-wl-hover px-3 py-1 text-xs text-wl-muted md:inline">
          {user.householdName}
        </span>
        {billingOn && plan === "premium" && (
          <span className="hidden rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold sm:inline">
            {plan}
          </span>
        )}

        <nav
          aria-label="Main navigation"
          className="ml-auto flex items-center gap-1"
        >
          <button className="btn btn-ghost" onClick={openSelector}>
            ▦ <span>Layout</span>
          </button>
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                pathname?.startsWith(l.href)
                  ? "bg-wl-hover text-wl-strong"
                  : "text-wl-muted hover:bg-wl-hover hover:text-wl-text"
              }`}
            >
              {l.label}
            </Link>
          ))}
          {billingOn && plan !== "premium" && (
            <Link
              href="/upgrade"
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                pathname?.startsWith("/upgrade")
                  ? "bg-gold/20 text-gold"
                  : "text-gold/90 hover:bg-gold/10 hover:text-gold"
              }`}
            >
              ⭐ Upgrade
            </Link>
          )}
        </nav>

        <div className="nav-account flex items-center gap-2 border-l border-wl-line pl-2">
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.image}
              alt=""
              className="h-7 w-7 rounded-full"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gold/20 text-xs font-bold text-gold">
              {(user.name || user.email)[0]?.toUpperCase()}
            </div>
          )}
          <span className="hidden max-w-32 truncate text-sm text-wl-muted lg:inline">
            {user.name || user.email}
          </span>
          <button
            className="btn btn-ghost btn-sm text-wl-muted"
            onClick={() => signOut({ callbackUrl: "/login" })}
          >
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
