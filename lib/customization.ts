import { z } from "zod";
import { STATUSES, type Status } from "@/lib/types";

/**
 * "Vibe customization": the AI assistant (and the Settings UI) never write
 * code — they write this config document. It is validated here, stored as an
 * immutable row in customization_versions on every change, and rendered at
 * runtime via CSS variables and component props. Restoring an old version is
 * therefore always safe, and the schema is the safety boundary: the AI can
 * only produce configs that parse.
 *
 * This module is imported from both server and client code — keep it free of
 * DB/node imports. The DB side lives in lib/repo.ts.
 */

const hexColor = z
  .string()
  .trim()
  .regex(
    /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/,
    "Colors must be hex, e.g. #f5c451"
  );

export const FONT_KEYS = [
  "default",
  "serif",
  "slab",
  "mono",
  "rounded",
  "condensed",
  "humanist",
] as const;
export type FontKey = (typeof FONT_KEYS)[number];

/** System font stacks only — nothing to load, nothing to break. */
export const FONT_STACKS: Record<FontKey, string> = {
  default: `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`,
  serif: `Georgia, Cambria, "Times New Roman", Times, serif`,
  slab: `Rockwell, "Roboto Slab", "Courier New", serif`,
  mono: `ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, Consolas, monospace`,
  rounded: `"Segoe UI Rounded", "Arial Rounded MT Bold", "Trebuchet MS", sans-serif`,
  condensed: `"Arial Narrow", "Roboto Condensed", "Helvetica Neue Condensed", sans-serif`,
  humanist: `Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", sans-serif`,
};

const themeSchema = z
  .object({
    /** Page background (existing --color-ink token). */
    pageBackground: hexColor.default("#0b0e14"),
    /** Card/column background (--color-panel). */
    panel: hexColor.default("#131826"),
    /** Inner card background (--color-panel-2). */
    panelInner: hexColor.default("#1a2133"),
    /** Accent color for buttons/highlights (--color-gold). */
    accent: hexColor.default("#f5c451"),
    /** Text color used on top of the accent (primary buttons). */
    accentText: hexColor.default("#241a05"),
    /** Base body text color. */
    text: hexColor.default("#e2e8f0"),
    /** Colors of the two soft glows behind the page. */
    glow1: hexColor.default("#7c5af0"),
    glow2: hexColor.default("#f5c451"),
    radius: z.enum(["none", "small", "medium", "large"]).default("medium"),
    font: z.enum(FONT_KEYS).default("default"),
    density: z.enum(["cozy", "compact"]).default("cozy"),
  })
  .default({});

const COLUMN_DEFAULTS: Record<Status, { label: string; hint: string; color: string }> = {
  staging: { label: "Coming Soon", hint: "On your radar, not available yet", color: "#a78bfa" },
  ready: { label: "Ready to Watch", hint: "Available and waiting", color: "#38bdf8" },
  watching: { label: "Watching", hint: "Currently on screen", color: "#fbbf24" },
  finished: { label: "Finished", hint: "Watched to the end", color: "#34d399" },
  dropped: { label: "Stopped", hint: "Started, then bailed", color: "#fb7185" },
};

function columnSchema(status: Status) {
  const d = COLUMN_DEFAULTS[status];
  return z
    .object({
      label: z.string().trim().min(1).max(40).default(d.label),
      hint: z.string().trim().max(80).default(d.hint),
      emoji: z.string().trim().max(8).default(""),
      color: hexColor.default(d.color),
      hidden: z.boolean().default(false),
    })
    .default({});
}

const columnsSchema = z
  .object({
    staging: columnSchema("staging"),
    ready: columnSchema("ready"),
    watching: columnSchema("watching"),
    finished: columnSchema("finished"),
    dropped: columnSchema("dropped"),
  })
  .default({});

const columnOrderSchema = z
  .array(z.enum(STATUSES))
  .refine(
    (arr) => arr.length === STATUSES.length && new Set(arr).size === STATUSES.length,
    "columnOrder must list each of the five statuses exactly once"
  )
  .default([...STATUSES]);

const cardsSchema = z
  .object({
    posterSize: z.enum(["large", "compact", "hidden"]).default("large"),
    showType: z.boolean().default(true),
    showYear: z.boolean().default(true),
    showImdbRating: z.boolean().default(true),
    showGenres: z.boolean().default(true),
    showWhereToWatch: z.boolean().default(true),
  })
  .default({});

export const WIDGET_HTML_MAX = 32_000;
export const WIDGET_LIMIT = 6;

const widgetSchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().trim().min(1).max(80),
  /** Self-contained HTML document rendered in a sandboxed iframe. */
  html: z.string().min(1).max(WIDGET_HTML_MAX),
  height: z.number().int().min(120).max(600).default(260),
});

export const customizationSchema = z.object({
  theme: themeSchema,
  columns: columnsSchema,
  columnOrder: columnOrderSchema,
  cards: cardsSchema,
  widgets: z.array(widgetSchema).max(WIDGET_LIMIT).default([]),
});

export type CustomizationConfig = z.infer<typeof customizationSchema>;
export type ColumnConfig = CustomizationConfig["columns"][Status];
export type CardsConfig = CustomizationConfig["cards"];
export type WidgetConfig = CustomizationConfig["widgets"][number];

export const DEFAULT_CUSTOMIZATION: CustomizationConfig = customizationSchema.parse({});

/* ------------------------------ merging ------------------------------ */

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Deep-merges an untrusted partial patch onto a config. Objects merge
 * recursively; arrays and scalars replace wholesale; null/undefined patch
 * values are ignored (nothing in the config is nullable). The result still
 * has to pass customizationSchema before it is saved.
 */
export function deepMerge<T>(base: T, patch: unknown): T {
  if (!isPlainObject(base) || !isPlainObject(patch)) {
    return patch === undefined || patch === null ? base : (patch as T);
  }
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined || value === null) continue;
    const baseValue = (base as Record<string, unknown>)[key];
    out[key] = isPlainObject(baseValue) && isPlainObject(value) ? deepMerge(baseValue, value) : value;
  }
  return out as T;
}

/* ----------------------------- rendering ----------------------------- */

export function hexToRgba(hex: string, alpha: number): string {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// Tailwind v4 utilities resolve border-radius through these theme variables,
// so overriding them re-rounds every rounded-* class app-wide. "medium" is
// spelled out (not omitted) so live theme switches always set every var.
const RADIUS_SCALES: Record<CustomizationConfig["theme"]["radius"], Record<string, string>> = {
  none: {
    "--radius-sm": "0px",
    "--radius-md": "0px",
    "--radius-lg": "0px",
    "--radius-xl": "0px",
    "--radius-2xl": "0px",
  },
  small: {
    "--radius-sm": "0.125rem",
    "--radius-md": "0.2rem",
    "--radius-lg": "0.25rem",
    "--radius-xl": "0.4rem",
    "--radius-2xl": "0.5rem",
  },
  medium: {
    "--radius-sm": "0.25rem",
    "--radius-md": "0.375rem",
    "--radius-lg": "0.5rem",
    "--radius-xl": "0.75rem",
    "--radius-2xl": "1rem",
  },
  large: {
    "--radius-sm": "0.375rem",
    "--radius-md": "0.55rem",
    "--radius-lg": "0.8rem",
    "--radius-xl": "1.1rem",
    "--radius-2xl": "1.5rem",
  },
};

/**
 * The complete set of CSS variables a config produces. Rendered server-side
 * into a <style> tag for a flash-free first paint, and re-applied client-side
 * by CustomizationProvider when the config changes live.
 */
export function customizationCssVars(config: CustomizationConfig): Record<string, string> {
  const t = config.theme;
  return {
    "--color-ink": t.pageBackground,
    "--color-panel": t.panel,
    "--color-panel-2": t.panelInner,
    "--color-gold": t.accent,
    "--wl-accent-text": t.accentText,
    "--wl-text": t.text,
    "--wl-glow-1": hexToRgba(t.glow1, 0.12),
    "--wl-glow-2": hexToRgba(t.glow2, 0.08),
    "--wl-font": FONT_STACKS[t.font],
    "--wl-base-size": t.density === "compact" ? "14px" : "16px",
    ...RADIUS_SCALES[t.radius],
  };
}
