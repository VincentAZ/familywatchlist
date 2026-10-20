import { OKLCH_to_XYZ_D65, XYZ_D65_to_sRGB } from "@csstools/color-helpers";
import {
  customizationCssVars,
  DEFAULT_CUSTOMIZATION,
  type CustomizationConfig,
} from "@/lib/customization";
import type { ColorMode, Layout } from "@/lib/appearance";

/** Solid colors used by the account palettes and validated household status hues. */
function colorChannels(color: string) {
  const oklch = /^oklch\(([\d.]+)(%)?\s+([\d.]+)\s+([\d.]+)(?:deg)?\)$/.exec(
    color.trim(),
  );
  if (oklch) {
    const lightness = Number(oklch[1]) / (oklch[2] ? 100 : 1);
    return XYZ_D65_to_sRGB(
      OKLCH_to_XYZ_D65([lightness, Number(oklch[3]), Number(oklch[4])]),
    ).map((channel) => Math.max(0, Math.min(1, channel)) * 255);
  }
  const raw = color.replace("#", "");
  const value =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw.slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16));
}
export function isLightColor(hex: string) {
  const rgb = colorChannels(hex).map((v) => v / 255);
  return (
    rgb.reduce(
      (sum, c, i) =>
        sum +
        (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) *
          [0.2126, 0.7152, 0.0722][i],
      0,
    ) > 0.35
  );
}

/** Keep household status hues, but make small foreground labels legible on their surface. */
export function readableAccent(hex: string, background: string): string {
  const rgb = colorChannels;
  const luminance = (value: number[]) =>
    value.reduce((sum, v, i) => {
      const c = v / 255;
      return (
        sum +
        (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) *
          [0.2126, 0.7152, 0.0722][i]
      );
    }, 0);
  const original = rgb(hex),
    back = luminance(rgb(background)),
    target = back > 0.35 ? 0 : 255;
  for (let step = 0; step <= 20; step++) {
    const color = original.map((v) =>
      Math.round(v + ((target - v) * step) / 20),
    );
    const front = luminance(color);
    if (
      (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05) >= 5.5 ||
      step === 20
    ) {
      return "#" + color.map((v) => v.toString(16).padStart(2, "0")).join("");
    }
  }
  return hex;
}
export function displayTheme(
  config: CustomizationConfig,
  mode: ColorMode,
  layout?: Layout,
) {
  const vars = customizationCssVars({
    ...config,
    theme: DEFAULT_CUSTOMIZATION.theme,
  });
  const light = mode === "light";
  if (mode)
    Object.assign(
      vars,
      mode === "light"
        ? {
            "--color-ink": "#f6f7f2",
            "--color-panel": "#ffffff",
            "--color-panel-2": "#eef1e9",
            "--color-gold": "#35624f",
            "--wl-accent-text": "#ffffff",
            "--wl-text": "#25352d",
            "--wl-glow-1": "transparent",
            "--wl-glow-2": "transparent",
          }
        : {
            "--color-ink": "#111318",
            "--color-panel": "#1a1d24",
            "--color-panel-2": "#232732",
            "--color-gold": "#b7b3ff",
            "--wl-accent-text": "#17132c",
            "--wl-text": "#e8eaf2",
            "--wl-glow-1": "transparent",
            "--wl-glow-2": "transparent",
          },
    );
  Object.assign(vars, {
    "--wl-strong": light ? "#17271f" : "#f5f6fb",
    "--wl-muted": light ? "#4f6056" : "#bbc1cf",
    "--wl-subtle": light ? "#5e6a62" : "#a2abba",
    "--wl-line": light ? "#d5ddd4" : "#343b49",
    "--wl-hover": light ? "#e5ebe2" : "#2c3240",
    "--wl-focus": light ? "#235dcb" : "#b7c8ff",
    "--wl-danger": light ? "#a8223d" : "#fda4af",
    "--wl-success": light ? "#176340" : "#a7f3d0",
    "--wl-info": light ? "#18557c" : "#bae6fd",
  });
  // Each layout has an intentional light/dark palette; appearance changes colors only.
  if (layout === "board") {
    Object.assign(
      vars,
      light
        ? {
            "--color-ink": "#f8f5ef",
            "--color-panel": "#ffffff",
            "--color-panel-2": "oklch(97% 0.001 106.424)",
            "--color-gold": "oklch(82.8% 0.189 84.429)",
            "--wl-accent-text": "oklch(12.9% 0.042 264.695)",
            "--wl-text": "oklch(20.8% 0.042 265.755)",
            "--wl-strong": "oklch(20.8% 0.042 265.755)",
            "--wl-muted": "oklch(44.4% 0.011 73.639)",
            "--wl-subtle": "oklch(70.9% 0.01 56.259)",
            "--wl-line": "oklch(92.3% 0.003 48.717)",
            "--wl-hover": "oklch(97% 0.001 106.424)",
            "--ref-stage-bg":
              "color-mix(in oklab, oklch(97% 0.001 106.424) 80%, transparent)",
            "--ref-stage-border":
              "color-mix(in oklab, oklch(92.3% 0.003 48.717) 90%, transparent)",
            "--ref-stage": "oklch(98.5% 0.001 106.423)",
            "--ref-card": "#ffffff",
            "--ref-assistant": "#7e22ce",
            "--ref-guide":
              "linear-gradient(to right in oklab, color-mix(in oklab, oklch(98.7% 0.022 95.277) 90%, transparent), #fff 50%, #fff)",
            "--ref-active-bg": "#292524",
            "--ref-note": "oklch(27.9% 0.077 45.635)",
            "--ref-border":
              "color-mix(in oklab, oklch(92.3% 0.003 48.717) 90%, transparent)",
          }
        : {
            "--color-ink": "#0b0d13",
            "--color-panel": "oklch(20.8% 0.042 265.755)",
            "--color-panel-2": "oklch(27.9% 0.041 260.031)",
            "--color-gold": "oklch(82.8% 0.189 84.429)",
            "--wl-accent-text": "oklch(12.9% 0.042 264.695)",
            "--wl-text": "oklch(96.8% 0.007 247.896)",
            "--wl-strong": "oklch(96.8% 0.007 247.896)",
            "--wl-muted": "oklch(86.9% 0.022 252.894)",
            "--wl-subtle": "oklch(70.4% 0.04 256.788)",
            "--wl-line": "oklch(27.9% 0.041 260.031)",
            "--wl-hover": "oklch(27.9% 0.041 260.031)",
            "--ref-stage-bg":
              "color-mix(in oklab, oklch(12.9% 0.042 264.695) 60%, transparent)",
            "--ref-stage-border":
              "color-mix(in oklab, oklch(27.9% 0.041 260.031) 80%, transparent)",
            "--ref-stage":
              "color-mix(in oklab, oklch(12.9% 0.042 264.695) 60%, transparent)",
            "--ref-card":
              "color-mix(in oklab, oklch(20.8% 0.042 265.755) 75%, transparent)",
            "--ref-assistant": "oklch(90.2% 0.063 306.703)",
            "--ref-guide":
              "linear-gradient(to right in oklab, color-mix(in oklab, oklch(76.9% 0.188 70.08) 10%, transparent), color-mix(in oklab, oklch(20.8% 0.042 265.755) 90%, transparent) 50%, color-mix(in oklab, oklch(20.8% 0.042 265.755) 90%, transparent))",
            "--ref-active-bg": "oklch(27.9% 0.041 260.031)",
            "--ref-note":
              "color-mix(in oklab, oklch(92.4% 0.12 95.746) 90%, transparent)",
            "--ref-border":
              "color-mix(in oklab, oklch(27.9% 0.041 260.031) 90%, transparent)",
          },
    );
  }
  if (layout === "spotlight") {
    Object.assign(
      vars,
      { "--wl-font": '"DM Sans Variable", sans-serif' },
      light
        ? {
            "--color-ink": "#f8f8f4",
            "--color-panel": "#ffffff",
            "--color-panel-2": "#f0f1e9",
            "--color-gold": "#345e49",
            "--wl-accent-text": "#ffffff",
            "--wl-text": "#252d29",
            "--wl-strong": "#252d29",
            "--wl-muted": "#6f7b65",
            "--wl-subtle": "#78866a",
            "--wl-line": "#e7e8e1",
            "--wl-hover": "#edf1e9",
            "--ref-guide": "#f0f3e9",
            "--ref-release-text": "#a1947d",
            "--ref-available-bg": "#e9efdf",
            "--ref-available-text": "#7b8f62",
            "--ref-available-dot": "#92a46c",
            "--ref-household": "#e7eae0",
            "--ref-household-border": "#dce1d4",
            "--ref-nav-active": "#dfe7d8",
            "--ref-nav-text": "#345b40",
            "--ref-sidebar-note": "#e9ecdf",
            "--ref-sidebar-note-border": "#dce2cf",
            "--ref-soft-text": "#78846d",
            "--ref-help-bg": "#345b44",
            "--ref-help-hover": "#264a35",
            "--ref-help-text": "#ffffff",
            "--ref-help-shortcut-text": "#c5d2bd",
            "--ref-search-key-text": "#b3b9aa",
            "--ref-search-key-border": "#e4e8dc",
            "--ref-library-count-text": "#879177",
            "--ref-library-count-border": "#dfe4d6",
            "--ref-fetch-count-bg": "#eceee5",
            "--ref-fetch-count-text": "#8c957f",
            "--ref-tab-count-text": "#a0a792",
            "--ref-tab-count-bg": "#f0f1eb",
            "--ref-tab-selected-bg": "#e9efdf",
            "--ref-tab-selected-text": "#7a8b66",
            "--ref-nav-muted": "#6e7769",
            "--ref-note-link": "#58714c",
            "--ref-faint-text": "#999f92",
            "--ref-control-muted": "#7e8977",
            "--ref-sidebar-line": "#e3e6dc",
            "--ref-ai-badge-bg": "#e0e6d8",
            "--ref-ai-badge-text": "#70845e",
            "--ref-guide-border": "#e0e5d7",
            "--ref-guide-title": "#59634f",
            "--ref-guide-icon-bg": "#e2e8d8",
            "--ref-guide-icon-text": "#7d9068",
            "--ref-step-border": "#cdd5c1",
            "--ref-step-done-bg": "#e0e7d4",
            "--ref-step-done-border": "#d4ddc8",
            "--ref-step-done-text": "#7a8d66",
            "--ref-step-icon": "#7d9462",
          }
        : {
            "--color-ink": "#141c18",
            "--color-panel": "#1d2922",
            "--color-panel-2": "#19231d",
            "--color-gold": "#a9c6a0",
            "--wl-accent-text": "#14271c",
            "--wl-text": "#e1e7dc",
            "--wl-strong": "#edf2e8",
            "--wl-muted": "#b1bea8",
            "--wl-subtle": "#a5b29c",
            "--wl-line": "#334237",
            "--wl-hover": "#29372d",
            "--ref-guide": "#29372d",
            "--ref-release-text": "#a5b29c",
            "--ref-available-bg": "#29372d",
            "--ref-available-text": "#a5b29c",
            "--ref-available-dot": "#a5b29c",
            "--ref-household": "#29372d",
            "--ref-household-border": "#334237",
            "--ref-nav-active": "#304334",
            "--ref-nav-text": "#a9c6a0",
            "--ref-sidebar-note": "#29372d",
            "--ref-sidebar-note-border": "#334237",
            "--ref-soft-text": "#a5b29c",
            "--ref-help-bg": "#a9c6a0",
            "--ref-help-hover": "#bad4b2",
            "--ref-help-text": "#13251a",
            "--ref-help-shortcut-text": "#304334",
            "--ref-search-key-text": "#a5b29c",
            "--ref-search-key-border": "#334237",
            "--ref-library-count-text": "#a5b29c",
            "--ref-library-count-border": "#334237",
            "--ref-fetch-count-bg": "#29372d",
            "--ref-fetch-count-text": "#a5b29c",
            "--ref-tab-count-text": "#a5b29c",
            "--ref-tab-count-bg": "#29372d",
            "--ref-tab-selected-bg": "#304334",
            "--ref-tab-selected-text": "#a9c6a0",
            "--ref-nav-muted": "#b1bea8",
            "--ref-note-link": "#a9c6a0",
            "--ref-faint-text": "#a5b29c",
            "--ref-control-muted": "#b1bea8",
            "--ref-sidebar-line": "#334237",
            "--ref-ai-badge-bg": "#29372d",
            "--ref-ai-badge-text": "#b1bea8",
            "--ref-guide-border": "#334237",
            "--ref-guide-title": "#b1bea8",
            "--ref-guide-icon-bg": "#304334",
            "--ref-guide-icon-text": "#a9c6a0",
            "--ref-step-border": "#52624c",
            "--ref-step-done-bg": "#304334",
            "--ref-step-done-border": "#52624c",
            "--ref-step-done-text": "#a9c6a0",
            "--ref-step-icon": "#a9c6a0",
          },
    );
  }
  if (layout === "shelves") {
    Object.assign(
      vars,
      { "--wl-font": '"Plus Jakarta Sans Variable", sans-serif' },
      light
        ? {
            "--color-ink": "#F3F2EE",
            "--color-panel": "#FFFFFF",
            "--color-panel-2": "#F7F6F2",
            "--color-gold": "#2F4BD9",
            "--wl-accent-text": "#ffffff",
            "--wl-text": "#17181C",
            "--wl-strong": "#17181C",
            "--wl-muted": "#5B5F6B",
            "--wl-subtle": "#8A8E99",
            "--wl-line": "#E3E1DB",
            "--wl-hover": "#E6EAFB",
            "--ref-todo": "#FFF3D6",
            "--ref-step-border": "#D6D3CB",
            "--ref-step-done-bg": "#15803D",
            "--ref-action": "#2740B8",
          }
        : {
            "--color-ink": "#15161A",
            "--color-panel": "#1E1F25",
            "--color-panel-2": "#262830",
            "--color-gold": "#6B82F0",
            "--wl-accent-text": "#ffffff",
            "--wl-text": "#ECEDF1",
            "--wl-strong": "#ECEDF1",
            "--wl-muted": "#A3A7B3",
            "--wl-subtle": "#7B7F8B",
            "--wl-line": "#2E3038",
            "--wl-hover": "#242B4D",
            "--ref-todo": "#3A2E12",
            "--ref-step-border": "#3A3D47",
            "--ref-step-done-bg": "#5CC88A",
            "--ref-action": "#A9B6F7",
          },
    );
  }
  if (layout === "board")
    Object.assign(vars, {
      "--wl-font": "ui-sans-serif, system-ui, sans-serif",
    });
  return { vars, tone: light ? ("light" as const) : ("dark" as const) };
}
