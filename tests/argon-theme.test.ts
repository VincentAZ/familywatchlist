import { describe, expect, it } from "vitest";
import { DEFAULT_CUSTOMIZATION } from "@/lib/customization";
import {
  displayTheme,
  isLightColor,
  readableAccent,
} from "@/lib/display-theme";

describe("Argon personal appearance", () => {
  it("ignores archived household themes without mutating them", () => {
    const custom = structuredClone(DEFAULT_CUSTOMIZATION);
    custom.theme.pageBackground = "#152b20";
    custom.theme.font = "serif";
    expect(displayTheme(custom, "dark", "board")).toEqual(
      displayTheme(DEFAULT_CUSTOMIZATION, "dark", "board"),
    );
    expect(custom.theme.pageBackground).toBe("#152b20");
  });
  it("changes only palette tokens for Board's personal Dark override", () => {
    const custom = structuredClone(DEFAULT_CUSTOMIZATION);
    custom.theme.font = "serif";
    custom.cards.posterSize = "hidden";
    const original = structuredClone(custom);
    const classic = displayTheme(custom, "dark", "classic");
    const board = displayTheme(custom, "dark", "board");
    expect(board.vars["--color-ink"]).toBe("#0b0d13");
    expect(board.vars["--color-gold"]).toBe("oklch(82.8% 0.189 84.429)");
    for (const [key, value] of Object.entries(classic.vars)) {
      if (!key.startsWith("--color-") && !key.startsWith("--wl-"))
        expect(board.vars[key]).toBe(value);
    }
    expect(displayTheme(custom, "light", "board").vars["--wl-font"]).toBe(
      board.vars["--wl-font"],
    );
    expect(custom).toEqual(original);
    // Each prototype owns its typography; changing appearance must not change it.
    for (const layout of [
      "classic",
      "spotlight",
      "shelves",
      "board",
    ] as const) {
      expect(displayTheme(custom, "dark", layout).vars["--wl-font"]).toBe(
        displayTheme(custom, "light", layout).vars["--wl-font"],
      );
    }
  });
});

describe("season label contrast with reference palettes", () => {
  it("recognizes OKLCH surfaces and returns valid season colors in both appearances", () => {
    for (const mode of ["light", "dark"] as const) {
      const background = displayTheme(DEFAULT_CUSTOMIZATION, mode, "board")
        .vars["--color-panel-2"];
      expect(isLightColor(background)).toBe(mode === "light");
      for (const column of Object.values(DEFAULT_CUSTOMIZATION.columns)) {
        const accent = readableAccent(column.color, background);
        expect(accent).toMatch(/^#[0-9a-f]{6}$/);
        // Contrast correction must make foreground lightness oppose the surface.
        expect(isLightColor(accent)).toBe(mode !== "light");
      }
    }
  });
  it("preserves the existing hex-color path", () => {
    expect(isLightColor("#fff")).toBe(true);
    expect(isLightColor("#000000")).toBe(false);
    expect(readableAccent("#ffffff", "#000000")).toBe("#ffffff");
    expect(readableAccent("#000000", "#ffffff")).toBe("#000000");
  });
});
