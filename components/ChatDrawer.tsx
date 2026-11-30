"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Poster from "@/components/Poster";
import type { Title } from "@/lib/types";

type SearchItem = {
  imdbId: string;
  title: string;
  year: string | null;
  type: string;
  posterUrl: string | null;
};

type Details = {
  imdbId: string;
  title: string;
  description: string | null;
  imdbRating: number | null;
  posterUrl: string | null;
  year: string | null;
  genre: string | null;
  runtime: string | null;
  actors: string | null;
  imdbUrl: string;
};

type Preview =
  | { kind: "results"; results: SearchItem[] }
  | { kind: "details"; details: Details }
  | { kind: "action"; text: string }
  | { kind: "confirm_delete"; id: string; title: string };

type UiMessage = {
  role: "user" | "assistant";
  text: string;
  previews: Preview[];
  busy?: string | null;
  error?: string | null;
};

const TOOL_LABELS: Record<string, string> = {
  list_library: "Reading your list…",
  search_imdb: "Searching IMDb…",
  get_title_details: "Getting details…",
  add_title: "Adding to the list…",
  update_title: "Updating…",
  delete_title: "Removing…",
  get_customization: "Reading household preferences…",
  update_customization: "Updating household preferences…",
  revert_customization: "Restoring household preferences…",
  create_widget: "Building a widget…",
  update_widget: "Updating the widget…",
  remove_widget: "Removing the widget…",
};

const SUGGESTIONS = [
  "Suggest something for tonight based on what we loved",
  "Add Dune: Part Two from IMDb",
  "What's on our Watching list?",
  "Which upcoming titles are out now?",
  "Help me choose what to watch next",
];

export default function ChatDrawer({
  locked = false,
  trialRemaining = null,
}: {
  locked?: boolean;
  /** Free user on the one-time assistant trial: credits left (as of page load). */
  trialRemaining?: number | null;
}) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener("assistant:open", show);
    return () => window.removeEventListener("assistant:open", show);
  }, []);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [input, setInput] = useState("");
  // Server-reported after each turn; the prop is only the page-load value.
  const [trialLeft, setTrialLeft] = useState<number | null>(trialRemaining);
  const [streaming, setStreaming] = useState(false);
  // Server-derived paywall state; a 402 from the API re-locks mid-session
  // (e.g. a subscription that lapsed while the tab was open).
  const [isLocked, setIsLocked] = useState(locked);
  useEffect(() => setIsLocked(locked), [locked]);
  // Distinct from the paywall: Premium user whose AI-credit balance hit zero.
  const [outOfCredits, setOutOfCredits] = useState<string | null>(null); // top-off URL when set
  const scrollRef = useRef<HTMLDivElement>(null);
  const mutatedRef = useRef(false);
  const customizedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  // Bumped on "New chat" so an in-flight stream that finishes after clear
  // doesn't patch or refresh against the discarded session.
  const sessionRef = useRef(0);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, open]);

  function clearChat() {
    abortRef.current?.abort();
    abortRef.current = null;
    sessionRef.current += 1;
    setMessages([]);
    setInput("");
    setStreaming(false);
    setOutOfCredits(null);
    mutatedRef.current = false;
    customizedRef.current = false;
  }

  function patchLast(fn: (m: UiMessage) => UiMessage) {
    setMessages((prev) => {
      if (prev.length === 0) return prev;
      const next = [...prev];
      next[next.length - 1] = fn(next[next.length - 1]);
      return next;
    });
  }

  async function send(text: string) {
    const content = text.trim();
    if (!content || streaming) return;
    setInput("");
    mutatedRef.current = false;
    customizedRef.current = false;
    const session = sessionRef.current;

    const history = [
      ...messages,
      { role: "user" as const, text: content, previews: [] },
    ];
    setMessages([
      ...history,
      { role: "assistant", text: "", previews: [], busy: "Thinking…" },
    ]);
    setStreaming(true);

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: abort.signal,
        body: JSON.stringify({
          messages: history
            .filter((m) => m.text.trim().length > 0)
            .map((m) => ({ role: m.role, content: m.text })),
        }),
      });

      if (session !== sessionRef.current) return;

      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => null);
        // Both are 402s — check the credits case first. Neither produced a
        // turn: drop the placeholder pair and hand the text back.
        const unsend = () => {
          setMessages(messages);
          setInput(content);
        };
        if (j?.code === "out_of_credits") {
          unsend();
          setOutOfCredits(
            typeof j.topOffUrl === "string" ? j.topOffUrl : "/upgrade",
          );
          return;
        }
        if (res.status === 402 || j?.code === "upgrade_required") {
          unsend();
          setIsLocked(true);
          return;
        }
        patchLast((m) => ({
          ...m,
          busy: null,
          error: j?.error ?? "Something went wrong. Try again.",
        }));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (session !== sessionRef.current) {
          reader.cancel().catch(() => {});
          return;
        }
        buf += decoder.decode(value, { stream: true });
        let idx: number;
        while ((idx = buf.indexOf("\n\n")) !== -1) {
          const frame = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const line = frame.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          let ev: Record<string, unknown>;
          try {
            ev = JSON.parse(line.slice(6));
          } catch {
            continue;
          }
          handleEvent(ev);
        }
      }
    } catch (err) {
      if (session !== sessionRef.current) return;
      if (err instanceof Error && err.name === "AbortError") return;
      patchLast((m) => ({
        ...m,
        busy: null,
        error: "Connection lost. Try again.",
      }));
    } finally {
      if (abortRef.current === abort) abortRef.current = null;
      if (session !== sessionRef.current) return;
      setStreaming(false);
      patchLast((m) => ({ ...m, busy: null }));
      if (mutatedRef.current) {
        window.dispatchEvent(new CustomEvent("watchlist:refresh"));
      }
      if (customizedRef.current) {
        window.dispatchEvent(new CustomEvent("customization:refresh"));
      }
    }
  }

  function handleEvent(ev: Record<string, unknown>) {
    switch (ev.type) {
      case "text":
        patchLast((m) => ({
          ...m,
          busy: null,
          text: m.text + String(ev.text ?? ""),
        }));
        break;
      case "tool_start":
        patchLast((m) => ({
          ...m,
          busy: TOOL_LABELS[String(ev.name)] ?? "Working…",
        }));
        break;
      case "preview":
        if (
          ev.kind === "results" &&
          Array.isArray(ev.results) &&
          ev.results.length > 0
        ) {
          patchLast((m) => ({
            ...m,
            previews: [
              ...m.previews,
              { kind: "results", results: ev.results as SearchItem[] },
            ],
          }));
        } else if (ev.kind === "details" && ev.details) {
          patchLast((m) => ({
            ...m,
            previews: [
              ...m.previews,
              { kind: "details", details: ev.details as Details },
            ],
          }));
        }
        break;
      case "confirm":
        if (ev.action === "delete" && typeof ev.id === "string")
          patchLast((m) => ({
            ...m,
            previews: [
              ...m.previews,
              {
                kind: "confirm_delete",
                id: ev.id as string,
                title: String(ev.title ?? "this title"),
              },
            ],
          }));
        break;
      case "action":
        if (ev.mutated) mutatedRef.current = true;
        if (ev.customized) customizedRef.current = true;
        patchLast((m) => ({
          ...m,
          previews: [
            ...m.previews,
            { kind: "action", text: String(ev.text ?? "Done") },
          ],
        }));
        break;
      case "error":
        patchLast((m) => ({
          ...m,
          busy: null,
          error: String(ev.message ?? "Error"),
        }));
        break;
      case "credits":
        if (typeof ev.trialRemaining === "number")
          setTrialLeft(ev.trialRemaining);
        break;
      case "done":
        patchLast((m) => ({ ...m, busy: null }));
        break;
    }
  }

  return (
    <>
      {/* Launcher */}
      <button
        onClick={() => setOpen((o) => !o)}
        className="watchlist-assistant-launch fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-5 z-40 flex h-13 items-center gap-2 rounded-full border border-gold/30 bg-panel-2 px-4 py-3 text-sm font-semibold text-gold shadow-2xl transition hover:bg-panel"
        aria-label="Open assistant"
      >
        {isLocked ? "🔒" : "✨"} Assistant
      </button>

      {open && (
        <div className="fixed right-0 top-0 z-50 flex h-dvh w-full max-w-md flex-col border-l border-wl-line bg-ink shadow-2xl">
          <header className="flex items-center justify-between border-b border-wl-line px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-wl-strong">
                ✨ Watch List Assistant
              </h2>
              <p className="text-xs text-wl-subtle">
                {trialLeft != null && !isLocked ? (
                  <>
                    Free trial · {trialLeft} credits left ·{" "}
                    <Link
                      href="/upgrade"
                      className="text-gold hover:underline"
                      onClick={() => setOpen(false)}
                    >
                      Upgrade
                    </Link>
                  </>
                ) : (
                  "Previews · suggestions · list management · adds from IMDb"
                )}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {!isLocked && messages.length > 0 && (
                <button
                  className="btn btn-ghost btn-sm text-wl-muted"
                  onClick={clearChat}
                  title="Discard this chat and start a new one"
                >
                  New chat
                </button>
              )}
              <button
                className="btn btn-ghost btn-sm text-wl-muted"
                onClick={() => setOpen(false)}
              >
                ✕
              </button>
            </div>
          </header>

          {outOfCredits ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
              <span className="text-4xl">🪫</span>
              <h3 className="text-base font-semibold text-wl-strong">
                You're out of AI credits
              </h3>
              <p className="text-sm text-wl-muted">
                Your included credits refill with each billing month — or top
                off now and keep chatting. Top-off credits never expire.
              </p>
              <Link
                href={outOfCredits}
                className="btn btn-primary"
                onClick={() => setOpen(false)}
              >
                Buy more credits
              </Link>
              <button
                className="btn btn-ghost btn-sm text-wl-muted"
                onClick={() => setOutOfCredits(null)}
              >
                I've topped off — back to chat
              </button>
            </div>
          ) : isLocked ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
              <span className="text-4xl">🔒</span>
              <h3 className="text-base font-semibold text-wl-strong">
                {trialLeft != null
                  ? "Your free assistant trial is used up"
                  : "The assistant is a Premium feature"}
              </h3>
              <ul className="space-y-1.5 text-sm text-wl-muted">
                <li>“Suggest something for tonight” from what you loved</li>
                <li>Add titles straight from IMDb by chatting</li>
                <li>Move, rate and manage your list hands-free</li>
                <li>Rename columns and adjust your card preferences</li>
              </ul>
              <Link
                href="/upgrade"
                className="btn btn-primary"
                onClick={() => setOpen(false)}
              >
                ⭐ Upgrade to Premium
              </Link>
              <p className="text-xs text-wl-subtle">
                Premium includes a monthly allowance of AI credits.
              </p>
            </div>
          ) : (
            <>
              <div
                ref={scrollRef}
                className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4"
              >
                {messages.length === 0 && (
                  <div className="space-y-2">
                    <p className="text-sm text-wl-muted">
                      Hi! I can preview shows and movies, recommend what to
                      watch next based on what you loved, add titles straight
                      from IMDb, and help manage your list. Choose Light, Dark
                      or System from Layout to change your display colors.
                    </p>
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        className="block w-full rounded-lg border border-wl-line bg-wl-hover px-3 py-2 text-left text-sm text-wl-muted transition hover:border-gold/40 hover:text-gold"
                        onClick={() => send(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}

                {messages.map((m, i) => (
                  <div
                    key={i}
                    className={m.role === "user" ? "flex justify-end" : ""}
                  >
                    <div
                      className={
                        m.role === "user"
                          ? "max-w-[85%] rounded-2xl rounded-br-sm bg-gold/15 px-3 py-2 text-sm text-wl-text"
                          : "max-w-full text-sm text-wl-text"
                      }
                    >
                      {m.text && (
                        <p className="whitespace-pre-wrap leading-relaxed">
                          {m.text}
                        </p>
                      )}

                      {m.previews.map((p, j) => (
                        <PreviewBlock key={j} preview={p} />
                      ))}

                      {m.busy && (
                        <p className="mt-1 flex items-center gap-2 text-xs text-wl-subtle">
                          <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-wl-line border-t-gold" />
                          {m.busy}
                        </p>
                      )}
                      {m.error && (
                        <p className="mt-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-wl-danger">
                          {m.error}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <form
                className="flex gap-2 border-t border-wl-line p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
                onSubmit={(e) => {
                  e.preventDefault();
                  send(input);
                }}
              >
                <input
                  className="input"
                  placeholder="Ask about shows, or say “add …”"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={streaming}
                />
                <button
                  className="btn btn-primary"
                  disabled={streaming || !input.trim()}
                  type="submit"
                >
                  {streaming ? "…" : "Send"}
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </>
  );
}

/**
 * The assistant can only *ask* to delete; this button is the consent. It
 * calls the title API directly, so a model that was talked into deleting
 * still can't do it on its own.
 */
function ConfirmDelete({ id, title }: { id: string; title: string }) {
  const [state, setState] = useState<"pending" | "busy" | "deleted" | "kept" | "error">(
    "pending",
  );
  async function remove() {
    setState("busy");
    try {
      const res = await fetch(`/api/titles/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error();
      setState("deleted");
      window.dispatchEvent(new Event("watchlist:refresh"));
    } catch {
      setState("error");
    }
  }
  if (state === "deleted")
    return (
      <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-xs text-wl-success">
        ✓ Deleted “{title}”
      </p>
    );
  if (state === "kept")
    return (
      <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-wl-line bg-wl-hover px-3 py-1.5 text-xs text-wl-muted">
        Kept “{title}”
      </p>
    );
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-wl-text">
      <span>
        Delete <span className="font-semibold">“{title}”</span> from the list?
      </span>
      <span className="ml-auto flex gap-1.5">
        <button
          type="button"
          className="btn btn-danger btn-sm"
          disabled={state === "busy"}
          onClick={remove}
        >
          {state === "busy" ? "Deleting…" : "Delete"}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          disabled={state === "busy"}
          onClick={() => setState("kept")}
        >
          Keep
        </button>
      </span>
      {state === "error" && (
        <span className="w-full text-wl-danger">Couldn't delete it. Try again.</span>
      )}
    </div>
  );
}

function PreviewBlock({ preview }: { preview: Preview }) {
  if (preview.kind === "confirm_delete") {
    return <ConfirmDelete id={preview.id} title={preview.title} />;
  }
  if (preview.kind === "action") {
    return (
      <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-1.5 text-xs text-wl-success">
        ✓ {preview.text}
      </p>
    );
  }
  if (preview.kind === "details") {
    const d = preview.details;
    return (
      <a
        href={d.imdbUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-2 flex gap-3 rounded-xl border border-wl-line bg-panel p-3 transition hover:border-gold/40"
      >
        <Poster
          title={d.title}
          posterUrl={d.posterUrl}
          className="h-28 w-[76px] shrink-0"
          glyphClassName="text-2xl"
          rounded="rounded-lg"
        />
        <div className="min-w-0">
          <p className="font-semibold text-wl-strong">
            {d.title}{" "}
            {d.year ? (
              <span className="font-normal text-wl-subtle">({d.year})</span>
            ) : null}
          </p>
          <p className="mt-0.5 text-xs text-wl-muted">
            {d.imdbRating != null && (
              <span className="font-medium text-gold">
                ★ {d.imdbRating.toFixed(1)}
              </span>
            )}
            {d.genre ? ` · ${d.genre}` : ""}
            {d.runtime ? ` · ${d.runtime}` : ""}
          </p>
          {d.description && (
            <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-wl-muted">
              {d.description}
            </p>
          )}
          {d.actors && (
            <p className="mt-1 truncate text-[11px] text-wl-subtle">
              {d.actors}
            </p>
          )}
        </div>
      </a>
    );
  }
  // results
  return (
    <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
      {preview.results.slice(0, 6).map((r) => (
        <div key={r.imdbId} className="w-20 shrink-0">
          <Poster
            title={r.title}
            posterUrl={r.posterUrl}
            type={r.type as Title["type"]}
            className="h-28 w-20"
            glyphClassName="text-2xl"
            rounded="rounded-lg"
          />
          <p className="mt-1 line-clamp-2 text-[11px] leading-tight text-wl-muted">
            {r.title}
          </p>
          <p className="text-[10px] text-wl-subtle">{r.year ?? ""}</p>
        </div>
      ))}
    </div>
  );
}
