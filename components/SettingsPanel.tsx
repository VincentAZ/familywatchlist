"use client";

import { useCallback, useEffect, useState } from "react";
import JoinHouseholdDialog from "@/components/JoinHouseholdDialog";
import { YourDisplay } from "@/components/AppearanceProvider";
import VerifyEmail from "@/components/VerifyEmail";
import { Spinner } from "@/components/ui";
import type { WatchSettings } from "@/lib/seasons";

function WatchSettingsForm() {
  const [watch, setWatch] = useState<WatchSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/household")
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.watch) setWatch(j.watch);
      })
      .catch(() => {});
  }, []);

  async function save(patch: Partial<WatchSettings>) {
    if (!watch) return;
    setSaving(true);
    setNote(null);
    const res = await fetch("/api/household", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const j = await res.json().catch(() => null);
    if (res.ok && j?.watch) {
      setWatch(j.watch);
      setNote("Watch settings saved.");
      window.dispatchEvent(new CustomEvent("watchlist:refresh"));
    } else {
      setNote(j?.error ?? "Couldn't save settings.");
    }
    setSaving(false);
  }

  if (!watch) return <p className="mt-3 text-sm text-wl-subtle">Loading…</p>;

  return (
    <div className="mt-3 space-y-3">
      <label className="flex items-center justify-between gap-3 text-sm text-wl-text">
        <span>Auto-move cards</span>
        <select
          className="input h-9 max-w-48 py-1 text-sm"
          value={watch.autoMove}
          disabled={saving}
          onChange={(e) =>
            save({ autoMove: e.target.value as WatchSettings["autoMove"] })
          }
        >
          <option value="all">Move all when ready</option>
          <option value="none">Move none (manual only)</option>
        </select>
      </label>
      <label className="flex items-center justify-between gap-3 text-sm text-wl-text">
        <span>Series ready when</span>
        <select
          className="input h-9 max-w-48 py-1 text-sm"
          value={watch.readyWhen}
          disabled={saving}
          onChange={(e) =>
            save({ readyWhen: e.target.value as WatchSettings["readyWhen"] })
          }
        >
          <option value="binge">All episodes are out</option>
          <option value="first_episode">First episode drops</option>
        </select>
      </label>
      {note && <p className="text-xs text-wl-muted">{note}</p>}
    </div>
  );
}

type Overview = {
  household: { id: string; name: string };
  me: {
    id: string;
    role: "owner" | "member";
    email: string;
    emailVerified: boolean;
  };
  members: {
    id: string;
    name: string | null;
    email: string;
    role: string;
    isMe: boolean;
  }[];
  invitesSent: { id: string; email: string }[];
  myInvites: {
    id: string;
    householdName: string;
    invitedByName: string | null;
  }[];
  leavingBehind?: { titles: number; alone: boolean };
};

type AppearanceVersion = {
  id: string;
  version: number;
  description: string;
  createdByName: string | null;
  createdAt: number;
  active: boolean;
};

export default function SettingsPanel() {
  const [data, setData] = useState<Overview | null>(null);
  const [name, setName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [versions, setVersions] = useState<AppearanceVersion[]>([]);
  const [restoring, setRestoring] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/household");
    if (res.ok) {
      const j = await res.json();
      setData(j);
      setName(j.household.name);
    }
  }, []);

  const loadVersions = useCallback(async () => {
    const res = await fetch("/api/customization/versions");
    if (res.ok) {
      const j = await res.json();
      setVersions(j.versions ?? []);
    }
  }, []);

  useEffect(() => {
    load();
    loadVersions();
  }, [load, loadVersions]);

  function flash(message: string | null, error: string | null = null) {
    setMsg(message);
    setErr(error);
    if (message) setTimeout(() => setMsg(null), 4000);
  }

  async function rename(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/household", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const j = await res.json().catch(() => null);
    if (res.ok) {
      flash("Household renamed. It'll show in the header on next page load.");
      load();
    } else flash(null, j?.error ?? "Rename failed");
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/household/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: inviteEmail }),
    });
    const j = await res.json().catch(() => null);
    if (res.ok) {
      setInviteEmail("");
      flash(j?.message ?? "Invite sent.");
      load();
    } else flash(null, j?.error ?? "Invite failed");
  }

  async function removeMember(userId: string, isMe: boolean) {
    const q = isMe
      ? "Leave this household? You'll get a fresh empty list of your own."
      : "Remove this member? They'll get their own empty household.";
    if (!window.confirm(q)) return;
    const res = await fetch(
      `/api/household/members?userId=${encodeURIComponent(userId)}`,
      {
        method: "DELETE",
      },
    );
    if (res.ok && isMe) window.location.reload();
    else load();
  }

  const [joining, setJoining] = useState<Overview["myInvites"][number] | null>(
    null,
  );
  async function inviteAction(
    id: string,
    action: "accept" | "decline" | "cancel",
    bringTitles = false,
  ) {
    const res = await fetch("/api/invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action, bringTitles }),
    });
    if (action === "accept") {
      if (!res.ok) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.error ?? "Couldn't join. Please try again.");
      }
      window.location.reload();
    } else load();
  }

  // Restore an appearance version ("default" = the app's original look). The
  // customization:refresh event repaints the whole app instantly.
  async function restoreAppearance(id: string, label: string) {
    if (
      id === "default" &&
      !window.confirm("Reset household column names, card preferences and widgets? Your personal layout and appearance will stay the same.")
    )
      return;
    setRestoring(id);
    try {
      const res = await fetch(
        `/api/customization/versions/${encodeURIComponent(id)}`,
        {
          method: "POST",
        },
      );
      if (res.ok) {
        window.dispatchEvent(new CustomEvent("customization:refresh"));
        flash(
          id === "default"
            ? "Household configuration reset. Your display preferences are unchanged."
            : `Restored “${label}”. Archived theme styling remains disabled.`,
        );
        loadVersions();
      } else {
        const j = await res.json().catch(() => null);
        flash(null, j?.error ?? "Restore failed");
      }
    } finally {
      setRestoring(null);
    }
  }

  if (!data) {
    return (
      <div className="flex items-center gap-2 py-16 text-wl-muted">
        <Spinner /> Loading settings…
      </div>
    );
  }

  const isOwner = data.me.role === "owner";

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <YourDisplay />
      <section className="card p-5">
        <h2 className="mb-3 text-lg font-semibold">Your account</h2>
        <VerifyEmail verified={data.me.emailVerified} />
      </section>
      <h1 className="text-xl font-bold text-wl-strong">Settings</h1>

      {msg && (
        <p className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-sm text-wl-success">
          {msg}
        </p>
      )}
      {err && (
        <p className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-sm text-wl-danger">
          {err}
        </p>
      )}

      {joining && (
        <JoinHouseholdDialog
          householdName={joining.householdName}
          invitedByName={joining.invitedByName}
          leavingBehind={data.leavingBehind ?? null}
          onClose={() => setJoining(null)}
          onJoin={(bring) => inviteAction(joining.id, "accept", bring)}
        />
      )}
      {data.myInvites.length > 0 && (
        <section className="card border-gold/30 p-4">
          <h2 className="text-sm font-semibold text-wl-strong">
            Invitations for you
          </h2>
          <p className="mt-1 text-xs text-wl-subtle">
            Joining another household switches you to their shared list.
            You'll be asked whether to bring your current titles along.
          </p>
          <ul className="mt-3 space-y-2">
            {data.myInvites.map((inv) => (
              <li
                key={inv.id}
                className="flex items-center gap-3 text-sm text-wl-text"
              >
                <span>
                  <b>{inv.invitedByName ?? "Someone"}</b> → {inv.householdName}
                </span>
                <span className="ml-auto flex gap-2">
                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => setJoining(inv)}
                  >
                    Join
                  </button>
                  <button
                    className="btn btn-sm"
                    onClick={() => inviteAction(inv.id, "decline")}
                  >
                    Decline
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-wl-strong">Household</h2>
        <form onSubmit={rename} className="mt-3 flex gap-2">
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!isOwner}
          />
          {isOwner && (
            <button className="btn" type="submit">
              Rename
            </button>
          )}
        </form>
        {!isOwner && (
          <p className="mt-1 text-xs text-wl-subtle">
            Only the owner can rename the household.
          </p>
        )}
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-wl-strong">Members</h2>
        <p className="mt-1 text-xs text-wl-subtle">
          Everyone here shares the same watchlist.
        </p>
        <ul className="mt-3 divide-y divide-white/[0.06]">
          {data.members.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2 text-sm">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-wl-hover text-xs font-bold text-wl-muted">
                {(m.name || m.email)[0]?.toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-wl-text">
                  {m.name || m.email}{" "}
                  {m.isMe && <span className="text-wl-subtle">(you)</span>}
                </p>
                <p className="truncate text-xs text-wl-subtle">{m.email}</p>
              </div>
              <span className="chip ml-auto border-wl-line bg-wl-hover text-wl-muted">
                {m.role}
              </span>
              {(m.isMe || (isOwner && !m.isMe)) && (
                <button
                  className="btn btn-ghost btn-sm text-wl-danger"
                  onClick={() => removeMember(m.id, m.isMe)}
                >
                  {m.isMe ? "Leave" : "Remove"}
                </button>
              )}
            </li>
          ))}
        </ul>

        <form onSubmit={invite} className="mt-4 flex gap-2">
          <input
            className="input"
            type="email"
            required
            placeholder="jill@example.com"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
          />
          <button className="btn btn-primary" type="submit">
            Invite
          </button>
        </form>
        <p className="mt-2 text-xs text-wl-subtle">
          If they already have an account they'll get a banner to join you. If
          not, they'll join your household automatically when they sign up with
          that email.
        </p>

        {data.invitesSent.length > 0 && (
          <ul className="mt-3 space-y-1">
            {data.invitesSent.map((i) => (
              <li
                key={i.id}
                className="flex items-center gap-2 text-sm text-wl-muted"
              >
                ⏳ {i.email}{" "}
                <span className="text-xs text-wl-subtle">pending</span>
                <button
                  className="btn btn-ghost btn-sm ml-auto text-wl-subtle"
                  onClick={() => inviteAction(i.id, "cancel")}
                >
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-wl-strong">Watch behavior</h2>
        <p className="mt-1 text-xs text-wl-subtle">
          How series move between columns and when a season counts as ready. Any
          show can override “ready when” from its expanded card.
        </p>
        <WatchSettingsForm />
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-wl-strong">
          Household configuration history
        </h2>
        <p className="mt-1 text-xs text-wl-subtle">
          Saved column names, card preferences and widgets can be restored here.
          Older themes are archived and no longer affect the interface. Choose
          Light, Dark or System in Your display above.
        </p>

        {versions.length === 0 ? (
          <p className="mt-3 text-sm text-wl-muted">
            No saved household configuration changes yet.
          </p>
        ) : (
          <>
            <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto pr-1">
              {versions.map((v) => (
                <li
                  key={v.id}
                  className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm ${
                    v.active ? "bg-gold/[0.08]" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-wl-text" title={v.description}>
                      {v.description}
                    </p>
                    <p className="text-xs text-wl-subtle">
                      {v.createdByName ?? "Someone"} ·{" "}
                      {new Date(v.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                      })}
                    </p>
                  </div>
                  {v.active ? (
                    <span className="chip border-gold/30 bg-gold/10 text-gold">
                      current
                    </span>
                  ) : (
                    <button
                      className="btn btn-sm shrink-0"
                      disabled={restoring !== null}
                      onClick={() => restoreAppearance(v.id, v.description)}
                    >
                      {restoring === v.id ? "Restoring…" : "Restore"}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <button
              className="btn btn-sm mt-3 text-wl-muted"
              disabled={restoring !== null}
              onClick={() => restoreAppearance("default", "original look")}
            >
              ↺ Reset household configuration
            </button>
          </>
        )}
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-wl-strong">Data</h2>
        <div className="mt-3 flex gap-2">
          <a className="btn" href="/api/export" download>
            ⬇️ Export list as JSON
          </a>
        </div>
      </section>
    </div>
  );
}
