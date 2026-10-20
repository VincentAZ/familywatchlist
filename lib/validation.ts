import { z } from "zod";
import { AUTO_MOVE_OPTIONS, READY_WHEN_OPTIONS } from "@/lib/seasons";
import { RATINGS, STATUSES, TITLE_TYPES } from "@/lib/types";

const emptyToNull = (v: unknown) =>
  typeof v === "string" && v.trim() === "" ? null : v;

const optionalStr = (max: number) =>
  z.preprocess(emptyToNull, z.string().trim().max(max).nullable().optional());

const optionalUrl = z.preprocess(
  emptyToNull,
  z.string().trim().url().max(600).nullable().optional()
);

const optionalRating10 = z.preprocess(
  emptyToNull,
  z.coerce.number().min(0).max(10).nullable().optional()
);

// Loose date: YYYY, YYYY-MM or YYYY-MM-DD
const optionalDate = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/, "Use YYYY-MM-DD")
    .nullable()
    .optional()
);

export const titleCreateSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(300),
  type: z.enum(TITLE_TYPES).default("unknown"),
  status: z.enum(STATUSES).default("ready"),
  description: optionalStr(4000),
  imdbId: optionalStr(20),
  imdbUrl: optionalUrl,
  imdbRating: optionalRating10,
  posterUrl: optionalUrl,
  trailerKey: optionalStr(64),
  releaseDate: optionalDate,
  year: optionalStr(12),
  genres: optionalStr(200),
  watchProviders: optionalStr(300),
  notes: optionalStr(4000),
});

export type TitleCreateInput = z.infer<typeof titleCreateSchema>;

export const titleUpdateSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  type: z.enum(TITLE_TYPES).optional(),
  status: z.enum(STATUSES).optional(),
  rating: z.preprocess(emptyToNull, z.enum(RATINGS).nullable().optional()),
  description: optionalStr(4000),
  imdbId: optionalStr(20),
  imdbUrl: optionalUrl,
  imdbRating: optionalRating10,
  posterUrl: optionalUrl,
  trailerKey: optionalStr(64),
  releaseDate: optionalDate,
  year: optionalStr(12),
  genres: optionalStr(200),
  watchProviders: optionalStr(300),
  notes: optionalStr(4000),
  sortOrder: z.number().finite().optional(),
  readyWhenOverride: z.preprocess(
    emptyToNull,
    z.enum(READY_WHEN_OPTIONS).nullable().optional()
  ),
});

export type TitleUpdateInput = z.infer<typeof titleUpdateSchema>;

export const seasonUpdateSchema = z.object({
  status: z.enum(STATUSES).optional(),
  rating: z.preprocess(emptyToNull, z.enum(RATINGS).nullable().optional()),
});

export type SeasonUpdateInput = z.infer<typeof seasonUpdateSchema>;

export const watchSettingsSchema = z.object({
  autoMove: z.enum(AUTO_MOVE_OPTIONS).optional(),
  readyWhen: z.enum(READY_WHEN_OPTIONS).optional(),
});

export type WatchSettingsInput = z.infer<typeof watchSettingsSchema>;

export const registerSchema = z.object({
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export const chatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(8000),
      })
    )
    .min(1)
    .max(40),
});
