"use client";

import { useState } from "react";
import type { Title } from "@/lib/types";
import { useCustomization } from "@/components/CustomizationProvider";
import WidgetFrame, { toWidgetTitle } from "@/components/WidgetFrame";

/**
 * The strip of AI-generated widgets above the board. Receives the title
 * snapshot from the shared controller (widgets only see this read-only slice).
 */
export default function WidgetsStrip({ titles: source }: { titles: Title[] }) {
  const custom = useCustomization();
  const titles = source.map(toWidgetTitle);
  const [collapsed, setCollapsed] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);

  const hasWidgets = custom.widgets.length > 0;

  if (!hasWidgets) return null;

  async function remove(id: string, title: string) {
    if (
      !window.confirm(
        `Remove the “${title}” widget? You can restore it from Settings → Appearance.`,
      )
    )
      return;
    setRemoving(id);
    try {
      const res = await fetch(
        `/api/customization/widgets/${encodeURIComponent(id)}`,
        {
          method: "DELETE",
        },
      );
      if (res.ok)
        window.dispatchEvent(new CustomEvent("customization:refresh"));
    } finally {
      setRemoving(null);
    }
  }

  return (
    <div>
      <button
        className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-wl-subtle transition hover:text-wl-muted"
        onClick={() => setCollapsed((c) => !c)}
      >
        <span className="text-[10px]">{collapsed ? "▶" : "▼"}</span>
        Widgets ({custom.widgets.length})
      </button>

      {!collapsed && (
        <div
          className={`grid grid-cols-1 gap-3 ${custom.widgets.length > 1 ? "md:grid-cols-2" : ""}`}
        >
          {custom.widgets.map((w) => (
            <section key={w.id} className="card overflow-hidden">
              <header className="flex items-center justify-between border-b border-wl-line px-3 py-1.5">
                <h3 className="truncate text-xs font-semibold text-wl-muted">
                  {w.title}
                </h3>
                <button
                  className="shrink-0 rounded px-1.5 text-wl-subtle transition hover:bg-wl-hover hover:text-wl-text"
                  onClick={() => remove(w.id, w.title)}
                  disabled={removing !== null}
                  aria-label={`Remove ${w.title} widget`}
                  title="Remove widget"
                >
                  ✕
                </button>
              </header>
              <WidgetFrame widget={w} titles={titles} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
