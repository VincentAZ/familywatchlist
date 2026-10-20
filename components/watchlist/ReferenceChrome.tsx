"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  Bookmark,
  Clapperboard,
  Crown,
  Moon,
  LayoutGrid,
  Search,
  Plus,
  RefreshCw,
  Sparkles,
  Settings,
  Star,
  Users,
  ChevronDown,
  ChevronRight,
  Menu,
  X,
  HelpCircle,
  ArrowUpRight,
  LogOut,
  List,
  Sun,
} from "./ReferenceIcons";
import { useAppearance } from "@/components/AppearanceProvider";
import { useCustomization } from "@/components/CustomizationProvider";
import { useHouseholdIdentity } from "./HouseholdIdentity";
import type { WatchlistController } from "./useWatchlist";
import FableIcon from "./FableIcon";

export const openAssistant = () =>
  window.dispatchEvent(new Event("assistant:open"));
export const showGuide = () =>
  window.dispatchEvent(new Event("watchlist:show-guide"));
export function AddButton({ c }: { c: WatchlistController }) {
  const { appearance } = useAppearance();
  return (
    <button
      className="ref-button ref-primary ref-add"
      aria-label="+ Add title"
      onClick={() => {
        c.setAddStatus("ready");
        c.setAdding(true);
      }}
    >
      {appearance.layout === "shelves" ? (
        <FableIcon name="plus" />
      ) : (
        <Plus size={16} />
      )}
      <span>
        {appearance.layout === "spotlight"
          ? "Add a title"
          : appearance.layout === "board"
            ? "Add Title"
            : "Add title"}
      </span>
    </button>
  );
}
export function FetchButton({ c }: { c: WatchlistController }) {
  const { appearance } = useAppearance();
  return (
    <button
      className="ref-button ref-fetch"
      onClick={c.goFetch}
      disabled={!c.titles || Boolean(c.fetching)}
      title="Fetch missing posters, trailers & IMDb info, and fix broken artwork"
    >
      {appearance.layout === "shelves" ? (
        <FableIcon
          name="refresh"
          className={c.fetching ? "animate-spin" : ""}
        />
      ) : (
        <RefreshCw size={14} className={c.fetching ? "animate-spin" : ""} />
      )}
      {c.fetching
        ? `Fetching ${c.fetching.done}/${c.fetching.total}…`
        : "Go fetch"}
      {!c.fetching && c.missingCount > 0 && (
        <span className="ref-count">{c.missingCount}</span>
      )}
    </button>
  );
}
export function SearchField({
  c,
  placeholder,
}: {
  c: WatchlistController;
  placeholder?: string;
}) {
  const { appearance } = useAppearance();
  const spotlight = appearance.layout === "spotlight";
  const search = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!spotlight) return;
    const focusSearch = (event: KeyboardEvent) => {
      const target = event.target;
      if (
        event.key !== "/" ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.isComposing ||
        event.defaultPrevented ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            target.closest("input, textarea, select"))) ||
        document.querySelector(
          'dialog[open], [role="dialog"], [role="alertdialog"]',
        )
      )
        return;
      event.preventDefault();
      search.current?.focus();
    };
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, [spotlight]);
  return (
    <label className="ref-search">
      {appearance.layout === "shelves" ? (
        <FableIcon name="search" />
      ) : (
        <Search size={16} />
      )}
      <input
        ref={search}
        aria-keyshortcuts={spotlight ? "/" : undefined}
        type="search"
        aria-label="Search your list"
        placeholder={
          placeholder || "Search title, plot, genre, or who added it…"
        }
        value={c.query}
        onChange={(e) => c.setQuery(e.target.value)}
      />
      {c.query ? (
        <button aria-label="Clear search" onClick={() => c.setQuery("")}>
          <X size={14} />
        </button>
      ) : spotlight ? (
        <kbd aria-hidden="true">/</kbd>
      ) : null}
    </label>
  );
}
function LayoutButton() {
  const { openSelector } = useAppearance();
  return (
    <button
      className="ref-button ref-layout"
      aria-label="▦ Layout"
      onClick={openSelector}
    >
      <LayoutGrid size={14} />
      <span>Layout</span>
    </button>
  );
}
function Avatar({
  name,
  index = 0,
  initials = false,
}: {
  name: string;
  index?: number;
  initials?: boolean;
}) {
  return (
    <span className={`ref-avatar avatar-${index % 3}`}>
      {initials
        ? name
            .trim()
            .split(/\s+/)
            .map((part) => part[0])
            .join("")
            .slice(0, 2)
        : name.slice(0, 1)}
    </span>
  );
}
export function AvatarStack() {
  const { members } = useHouseholdIdentity();
  return (
    <span className="ref-avatar-stack">
      {members.slice(0, 3).map((m, i) => (
        <span title={m.name} key={m.id}>
          <Avatar name={m.name} index={i} />
        </span>
      ))}
    </span>
  );
}
function Account({ board = false }: { board?: boolean }) {
  const identity = useHouseholdIdentity();
  return (
    <details className="ref-account">
      <summary aria-label="Account menu">
        <Avatar name={identity.name} initials={board} />
        <span className="ref-account-name">{identity.name.split(" ")[0]}</span>
      </summary>
      <div className="ref-account-menu">
        <strong>{identity.name}</strong>
        <Link href="/settings">Household & Settings</Link>
        <LayoutButton />
        <button onClick={() => signOut({ callbackUrl: "/login" })}>
          <LogOut size={14} />
          Sign out
        </button>
        {board && (
          <div className="ref-account-legal">
            <Link href="/guides">Guides</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
          </div>
        )}
      </div>
    </details>
  );
}
export function ReferenceHeader({ c }: { c: WatchlistController }) {
  const { appearance, openSelector, tone } = useAppearance();
  const identity = useHouseholdIdentity();
  if (appearance.layout === "spotlight") return null;
  const board = appearance.layout === "board";
  return (
    <header
      className={`ref-header ${board ? "ref-argon-header" : "ref-fable-header"}`}
    >
      <div className="ref-header-inner">
        <Link href="/board" className="ref-brand">
          <span className="ref-brand-mark">
            {board ? (
              <Clapperboard size={20} strokeWidth={2.2} />
            ) : (
              <FableIcon name="logo" />
            )}
          </span>
          <span>
            <span className="ref-brand-line">
              Watch List
              {board && identity.billingOn && identity.plan !== "free" && (
                <span className="ref-plan" data-plan={identity.plan}>
                  <Crown size={10} />
                  {identity.plan}
                </span>
              )}
            </span>
            {board && <small>Shared Household Screening Room</small>}
          </span>
        </Link>
        <Link href="/settings" className="ref-household">
          {board && <Users size={14} />}
          <span>{identity.householdName}</span>
          {board && (
            <>
              <b>{identity.role}</b>
              {identity.role === "owner" && <small>Rename</small>}
            </>
          )}
        </Link>
        {!board && (
          <SearchField
            c={c}
            placeholder="Search titles, plots or who added them"
          />
        )}
        <nav className="ref-main-nav" aria-label="Main navigation">
          {board && (
            <Link className="ref-active" href="/board">
              <Clapperboard size={14} />
              Watchlist
            </Link>
          )}
          <Link href="/settings">
            <Settings size={14} />
            {board ? "Household & Settings" : "Settings"}
          </Link>
          {identity.billingOn && (
            <Link href="/upgrade">
              {board ? <Crown size={14} /> : <Star size={14} />}
              Plans
            </Link>
          )}
          <LayoutButton />
        </nav>
        <div className="ref-header-actions">
          <FetchButton c={c} />
          <AddButton c={c} />
          <button
            className="ref-button ref-assistant"
            aria-label="Open assistant"
            onClick={openAssistant}
          >
            {board ? <Sparkles size={15} /> : <FableIcon name="spark" />}
            Assistant
          </button>
          {board && identity.billingOn && identity.plan !== "premium" && (
            <Link href="/upgrade" className="ref-upgrade">
              <Crown size={14} />
              Upgrade
            </Link>
          )}
          {board && (
            <button
              className="ref-appearance-icon"
              aria-label="Choose appearance"
              onClick={openSelector}
            >
              {tone === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          )}
          {board ? (
            <div className="ref-identity-controls">
              <Account board />
              <button
                className="ref-sign-out"
                aria-label="Sign out of Watch List"
                title="Sign out"
                onClick={() => signOut({ callbackUrl: "/login" })}
              >
                <LogOut size={16} />
              </button>
            </div>
          ) : (
            <Account />
          )}
        </div>
      </div>
    </header>
  );
}
export function AstraSidebar({ c }: { c: WatchlistController }) {
  const [menu, setMenu] = useState(false);
  const sidebar = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!menu) return;
    const previous = document.activeElement as HTMLElement | null;
    sidebar.current
      ?.querySelector<HTMLButtonElement>(".ref-mobile-close")
      ?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setMenu(false);
      }
      if (event.key !== "Tab") return;
      const items = Array.from(
        sidebar.current?.querySelectorAll<HTMLElement>(
          "a[href],button:not(:disabled),summary",
        ) ?? [],
      ).filter((el) => el.getClientRects().length);
      const first = items[0],
        last = items.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", keyboard);
    const desktop = window.matchMedia("(min-width:761px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setMenu(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => {
      document.removeEventListener("keydown", keyboard);
      desktop.removeEventListener("change", closeOnDesktop);
      if (previous?.isConnected) previous.focus();
    };
  }, [menu]);
  const identity = useHouseholdIdentity();
  return (
    <>
      <aside
        ref={sidebar}
        className={`ref-astra-sidebar ${menu ? "is-open" : ""}`}
        role={menu ? "dialog" : undefined}
        aria-modal={menu ? true : undefined}
        aria-label={menu ? "Navigation" : undefined}
      >
        <Link className="ref-astra-brand" href="/board">
          <span>
            <Bookmark size={21} strokeWidth={2.3} />
          </span>
          watchlist<b>.</b>
        </Link>
        <button
          className="ref-mobile-close"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        >
          <X size={20} />
        </button>
        <Link href="/settings" className="ref-astra-household">
          <Users size={18} />
          <span>
            <strong>{identity.householdName}</strong>
            <small>
              {identity.members.length}{" "}
              {identity.members.length === 1 ? "person" : "people"} · one good
              list
            </small>
          </span>
          <ChevronDown size={14} />
        </Link>
        <p className="ref-nav-label">YOUR SPACE</p>
        <nav className="ref-astra-nav" aria-label="Main navigation">
          <button
            className="active"
            onClick={() => {
              c.setStatusFilter("all");
              setMenu(false);
            }}
          >
            <LayoutGrid size={19} />
            Watchlist<span>{c.titles?.length || 0}</span>
          </button>
          <Link href="/settings">
            <Settings size={19} />
            Settings
          </Link>
          {identity.billingOn && (
            <Link href="/upgrade">
              <Star size={19} />
              Plans
            </Link>
          )}
        </nav>
        <div className="ref-sidebar-divider" />
        <p className="ref-nav-label ref-inspiration">A LITTLE INSPIRATION</p>
        <button className="ref-astra-assistant" onClick={openAssistant}>
          <Sparkles size={19} />
          Ask the assistant<span>AI</span>
        </button>
        <div className="ref-astra-bottom">
          <div className="ref-astra-note">
            <span>✦</span>
            <h3>
              Good stories.
              <br />
              Better together.
            </h3>
            <p>
              Your next favorite is
              <br />
              already on the list.
            </p>
            <button
              onClick={() => {
                c.setStatusFilter("ready");
                setMenu(false);
              }}
            >
              Find tonight’s watch <ArrowUpRight size={15} />
            </button>
          </div>
          <button className="ref-guide-link" onClick={showGuide}>
            <HelpCircle size={17} />
            Quick start guide
          </button>
          <Link className="ref-astra-profile" href="/settings">
            <Avatar name={identity.name} />
            <span>
              <strong>{identity.name.split(" ")[0]}</strong>
              <small>
                {identity.billingOn ? identity.plan : "Your account"}
              </small>
            </span>
            <Settings size={16} />
          </Link>
          <div className="ref-astra-legal">
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <span>© 2026 Watch List</span>
          </div>
        </div>
      </aside>
      {menu && (
        <button
          className="ref-sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <header className="ref-astra-topbar">
        <div>
          <button
            className="ref-mobile-menu"
            aria-label="Open navigation"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Menu size={20} />
          </button>
          <span>Your space</span>
          <ChevronRight size={13} />
          <strong>Watchlist</strong>
        </div>
        <div>
          <LayoutButton />
          <AvatarStack />
          <Link
            className="ref-invite"
            href="/settings"
            aria-label="Invite household member"
          >
            <Plus size={15} />
          </Link>
        </div>
      </header>
    </>
  );
}
export function FableRail({ c }: { c: WatchlistController }) {
  const custom = useCustomization();
  const identity = useHouseholdIdentity();
  return (
    <aside className="ref-fable-rail">
      <nav aria-label="Collection views">
        <button
          className={c.statusFilter === "all" ? "active" : ""}
          aria-pressed={c.statusFilter === "all"}
          onClick={() => c.setStatusFilter("all")}
        >
          <FableIcon name="list" />
          Everything<span>{c.titles?.length || 0}</span>
        </button>
        <div className="ref-rail-gap" />
        {custom.columnOrder
          .filter((s) => !custom.columns[s].hidden)
          .map((s) => (
            <button
              key={s}
              className={c.statusFilter === s ? "active" : ""}
              aria-pressed={c.statusFilter === s}
              onClick={() => c.setStatusFilter(s)}
            >
              <i className={`ref-status-dot status-${s}`} />
              {custom.columns[s].label}
              <span>{c.titles?.filter((t) => t.status === s).length || 0}</span>
            </button>
          ))}
      </nav>
      <section className="ref-household-panel">
        <h2>Household</h2>
        <AvatarStack />
        <p>
          {identity.members
            .map((m) => m.name.split(" ")[0])
            .join(", ")
            .replace(/, ([^,]*)$/, " and $1")}{" "}
          {identity.members.length === 1 ? "shares" : "share"} this list.
        </p>
        <Link href="/settings">Invite someone</Link>
      </section>
    </aside>
  );
}
export function MobileNavigation({ c }: { c: WatchlistController }) {
  const { openSelector, appearance } = useAppearance();
  const fable = appearance.layout === "shelves";
  return (
    <nav className="ref-mobile-nav" aria-label="Mobile navigation">
      <button onClick={() => c.setStatusFilter("all")}>
        {fable ? <FableIcon name="list" /> : <List size={20} />}
        List
      </button>
      <button
        aria-label="Add title from mobile navigation"
        onClick={() => {
          c.setAddStatus("ready");
          c.setAdding(true);
        }}
      >
        {fable ? <FableIcon name="plus" /> : <Plus size={20} />}
        Add
      </button>
      <button
        aria-label="Open assistant from mobile navigation"
        onClick={openAssistant}
      >
        {fable ? <FableIcon name="spark" /> : <Sparkles size={20} />}
        Assistant
      </button>
      <button aria-label="Layout from mobile navigation" onClick={openSelector}>
        <LayoutGrid size={20} />
        Layout
      </button>
      <Link href="/settings">
        {fable ? <FableIcon name="gear" /> : <Settings size={20} />}
        Settings
      </Link>
    </nav>
  );
}
