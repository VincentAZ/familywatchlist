"use client";

import { useEffect, useMemo, useRef, useState } from "react";

type OrModel = {
  id: string;
  name: string;
  contextLength: number | null;
  pricing: { prompt: string | null; completion: string | null };
};

type Provider = { id: string; label: string; configured: boolean; keyEnv: string };

type AdminSettings = {
  provider: string;
  chatModel: string;
  source: "setting" | "env" | "default";
  defaultProvider: string;
  defaultModel: string;
  providers: Provider[];
  browsing: string;
  models: OrModel[];
  catalogError: string | null;
};

function perMillion(price: string | null): string | null {
  const n = price ? Number.parseFloat(price) : NaN;
  if (!Number.isFinite(n) || n === 0) return null;
  return `$${(n * 1_000_000).toFixed(2)}/M`;
}

function modelMeta(m: OrModel): string {
  const parts: string[] = [];
  if (m.contextLength) parts.push(`${Math.round(m.contextLength / 1000)}k ctx`);
  const inP = perMillion(m.pricing.prompt);
  const outP = perMillion(m.pricing.completion);
  if (inP) parts.push(`in ${inP}`);
  if (outP) parts.push(`out ${outP}`);
  return parts.join(" · ");
}

// Renders nothing for non-admins (the API answers 403).
export default function AdminPanel() {
  const [data, setData] = useState<AdminSettings | null>(null);
  const [provider, setProvider] = useState("");
  const [selected, setSelected] = useState("");
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/admin/settings");
      if (!res.ok) return; // not an admin — stay hidden
      const j: AdminSettings = await res.json();
      setData(j);
      setProvider(j.provider);
      setSelected(j.chatModel);
    })();
  }, []);

  // Switching provider loads that provider's catalog (the saved choice
  // doesn't change until "Set model for everyone").
  async function browse(next: string) {
    setProvider(next);
    setSelected(next === data?.provider ? data.chatModel : "");
    setFilter("");
    setOpen(false);
    const res = await fetch(`/api/admin/settings?provider=${encodeURIComponent(next)}`);
    if (!res.ok) return;
    const j: AdminSettings = await res.json();
    setData((d) => (d ? { ...d, browsing: j.browsing, models: j.models, catalogError: j.catalogError } : j));
  }

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node))
        setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = filter.trim().toLowerCase();
    return q
      ? data.models.filter((m) => m.id.toLowerCase().includes(q))
      : data.models;
  }, [data, filter]);

  if (!data) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider, chatModel: selected }),
    });
    const j = await res.json().catch(() => null);
    setBusy(false);
    if (res.ok) {
      setMsg(`Saved — everyone's assistant now uses ${j.chatModel}.`);
      setData({ ...data!, provider: j.provider, chatModel: j.chatModel, source: "setting" });
      setTimeout(() => setMsg(null), 5000);
    } else {
      setErr(j?.error ?? "Saving failed");
    }
  }

  const current = data.models.find((m) => m.id === selected);
  const activeProvider = data.providers.find((p) => p.id === data.provider);
  const browsingProvider = data.providers.find((p) => p.id === provider);

  return (
    <section className="card border-violet-400/25 p-4">
      <h2 className="text-sm font-semibold text-wl-strong">
        AI assistant{" "}
        <span className="chip ml-2 border-violet-400/25 bg-violet-500/15 text-violet-300">
          admin
        </span>
      </h2>
      <p className="mt-1 text-xs text-wl-muted">
        The provider and model you pick here apply to{" "}
        <strong>every user and household</strong> on this server. Only admins
        can change them.
      </p>

      {activeProvider && !activeProvider.configured && (
        <p className="mt-2 rounded-lg border border-amber-400/25 bg-amber-500/10 p-2 text-xs text-amber-300">
          {activeProvider.keyEnv} isn&apos;t set, so the assistant is currently
          offline. Add the key to your environment, restart, and this model
          choice will take effect.
        </p>
      )}

      <div className="mt-3 text-xs text-wl-muted">
        Current:{" "}
        <span className="text-wl-text">{activeProvider?.label ?? data.provider}</span>
        {" · "}
        <span className="font-mono text-wl-text">{data.chatModel}</span>
        {data.source === "env" && " (from OPENROUTER_MODEL env)"}
        {data.source === "default" && " (built-in default)"}
      </div>

      <form onSubmit={save} className="mt-3 space-y-2">
        <select
          className="input"
          value={provider}
          onChange={(e) => browse(e.target.value)}
          aria-label="Provider"
        >
          {data.providers.map((p) => (
            <option key={p.id} value={p.id} disabled={!p.configured}>
              {p.label}
              {p.configured ? "" : ` — set ${p.keyEnv}`}
            </option>
          ))}
        </select>
        {data.catalogError && (
          <p className="text-xs text-amber-300">{data.catalogError}</p>
        )}
        {data.models.length > 0 ? (
          <div ref={pickerRef} className="relative">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="input flex w-full items-center justify-between gap-3 text-left"
              aria-haspopup="listbox"
              aria-expanded={open}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-wl-text">
                  {selected || "Pick a model…"}
                </span>
                {current ? (
                  <span className="block truncate text-xs text-wl-subtle">
                    {modelMeta(current)}
                  </span>
                ) : null}
              </span>
              <svg
                className={`h-4 w-4 shrink-0 text-wl-muted transition ${open ? "rotate-180" : ""}`}
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path
                  d="M6 8l4 4 4-4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            {open && (
              <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-wl-line bg-panel-2 shadow-xl shadow-black/40">
                <div className="border-b border-wl-line p-2">
                  <input
                    autoFocus
                    className="input"
                    placeholder="Search models… e.g. anthropic, gpt, gemini"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  />
                </div>
                <ul role="listbox" className="max-h-72 overflow-y-auto py-1">
                  {filtered.length === 0 && (
                    <li className="px-3 py-2 text-sm text-wl-subtle">
                      No models match “{filter}”.
                    </li>
                  )}
                  {filtered.map((m) => {
                    const active = m.id === selected;
                    return (
                      <li key={m.id} role="option" aria-selected={active}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelected(m.id);
                            setOpen(false);
                            setFilter("");
                          }}
                          className={`flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left transition hover:bg-wl-hover ${
                            active ? "bg-gold/10" : ""
                          }`}
                        >
                          <span
                            className={`truncate text-sm ${active ? "text-gold" : "text-wl-text"}`}
                          >
                            {m.id}
                          </span>
                          <span className="truncate text-xs text-wl-subtle">
                            {modelMeta(m)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
                <div className="border-t border-wl-line px-3 py-1.5 text-[11px] text-wl-subtle">
                  {filtered.length} of {data.models.length} models
                </div>
              </div>
            )}
          </div>
        ) : (
          <>
            <input
              className="input"
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              placeholder={data.defaultModel}
            />
          </>
        )}
        <div className="flex items-center gap-3">
          <button
            className="btn btn-primary"
            disabled={
              busy ||
              !selected ||
              !browsingProvider?.configured ||
              (selected === data.chatModel && provider === data.provider)
            }
          >
            {busy ? "Saving…" : "Set model for everyone"}
          </button>
          {current?.contextLength ? (
            <span className="text-xs text-wl-subtle">
              {selected} · {Math.round(current.contextLength / 1000)}k context
            </span>
          ) : null}
        </div>
        {msg && <p className="text-xs text-wl-success">{msg}</p>}
        {err && <p className="text-xs text-wl-danger">{err}</p>}
      </form>
    </section>
  );
}
