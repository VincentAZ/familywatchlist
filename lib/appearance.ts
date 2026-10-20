import { z } from "zod";

export const LAYOUTS = ["classic", "spotlight", "shelves", "board"] as const;
export const COLOR_MODES = ["light", "dark", "system"] as const;
export type Layout = (typeof LAYOUTS)[number];
export type ColorMode = (typeof COLOR_MODES)[number];
export type Appearance = { layout: Layout; colorMode: ColorMode };
export const DEFAULT_APPEARANCE: Appearance = {
  layout: "classic",
  colorMode: "system",
};
export const appearancePatchSchema = z
  .object({
    layout: z.enum(LAYOUTS).optional(),
    // Old clients can still send household during a rolling deployment.
    colorMode: z
      .enum(["light", "dark", "system", "household"])
      .transform((value) =>
        value === "household" ? ("system" as const) : value,
      )
      .optional(),
  })
  .strict()
  .refine(
    (value) => value.layout !== undefined || value.colorMode !== undefined,
    "Choose a layout or appearance.",
  );
export const LAYOUT_META: Record<
  Layout,
  { name: string; description: string }
> = {
  classic: {
    name: "Classic",
    description: "The familiar watchlist you already use.",
  },
  spotlight: {
    name: "Spotlight",
    description: "A featured pick and large movie posters.",
  },
  shelves: {
    name: "Shelves",
    description: "Simple poster rows organized by status.",
  },
  board: {
    name: "Board",
    description: "All five stages with more details at a glance.",
  },
};

export function readAppearance(row: {
  layout?: unknown;
  color_mode?: unknown;
}): Appearance {
  return {
    layout: LAYOUTS.includes(row.layout as Layout)
      ? (row.layout as Layout)
      : "classic",
    colorMode: COLOR_MODES.includes(row.color_mode as ColorMode)
      ? (row.color_mode as ColorMode)
      : "system",
  };
}
