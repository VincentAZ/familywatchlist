"use client";

import { useEffect, useState } from "react";
import type { TitleType } from "@/lib/types";
import { TYPE_LABELS } from "@/lib/types";
import { Film, Globe, HelpCircle, Sparkles, Tv } from "./watchlist/ReferenceIcons";

const TYPE_GLYPH: Record<TitleType, string> = {
  movie: "🎬",
  series: "📺",
  mini_series: "📺",
  documentary: "🎥",
  other: "🎞️",
  unknown: "🍿",
};

// Deterministic, pleasant gradient derived from the title so every placeholder
// looks intentional (and stable) rather than empty.
const GRADIENTS = [
  "from-violet-500/30 to-indigo-900/40",
  "from-sky-500/30 to-blue-900/40",
  "from-emerald-500/30 to-teal-900/40",
  "from-amber-500/30 to-orange-900/40",
  "from-rose-500/30 to-pink-900/40",
  "from-fuchsia-500/30 to-purple-900/40",
];

function pickGradient(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return GRADIENTS[h % GRADIENTS.length];
}

/**
 * Renders a title poster that can never appear "missing":
 * if there is no URL, or the image fails to load, we fall back to a
 * generated placeholder (gradient + initial + type glyph).
 */
export default function Poster({
  title,
  posterUrl,
  type = "unknown",
  className = "",
  glyphClassName = "text-2xl",
  rounded = "rounded-md",
  fallbackStyle = "illustrated",
  onFailed,
  year,
}: {
  title: string;
  year?: string | null;
  posterUrl?: string | null;
  type?: TitleType;
  className?: string;
  glyphClassName?: string;
  rounded?: string;
  /** Shelves uses the reference's typographic missing-art treatment. */
  fallbackStyle?: "illustrated" | "letters" | "editorial" | "cinema";
  /** Called when the image URL exists but fails to load (dead poster link). */
  onFailed?: () => void;
}) {
  const [failed, setFailed] = useState(false);

  // A replacement URL deserves a fresh attempt (e.g. after a dead poster heals).
  useEffect(() => setFailed(false), [posterUrl]);

  const showImage = Boolean(posterUrl) && !failed;

  if (showImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={posterUrl as string}
        alt={title}
        className={`${className} ${rounded} object-cover`}
        loading="lazy"
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => {
          setFailed(true);
          onFailed?.();
        }}
      />
    );
  }

  if (fallbackStyle === "cinema") {
    const palettes = [
      "from-amber-900/80 via-stone-900 to-slate-950 text-amber-300 border-amber-500/30",
      "from-sky-900/80 via-slate-900 to-slate-950 text-sky-300 border-sky-500/30",
      "from-purple-900/80 via-indigo-950 to-slate-950 text-purple-300 border-purple-500/30",
      "from-emerald-900/80 via-teal-950 to-slate-950 text-emerald-300 border-emerald-500/30",
      "from-rose-900/80 via-stone-900 to-slate-950 text-rose-300 border-rose-500/30",
      "from-indigo-900/80 via-slate-900 to-slate-950 text-indigo-300 border-indigo-500/30",
    ];
    let hash = 0;
    for (let i = 0; i < title.length; i++)
      hash = (hash * 31 + title.charCodeAt(i)) | 0;
    const words = title
      .replace(/\s*\(.*?\)\s*/g, "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const initials =
      words.length === 0
        ? "WL"
        : words.length === 1
          ? words[0].slice(0, 2).toUpperCase()
          : (words[0][0] + words[1][0]).toUpperCase();
    const Glyph =
      type === "movie"
        ? Film
        : type === "series" || type === "mini_series"
          ? Tv
          : type === "documentary"
            ? Globe
            : type === "other"
              ? Sparkles
              : HelpCircle;
    return (
      <div
        className={`${className} poster-cinema-fallback bg-gradient-to-br ${palettes[Math.abs(hash) % palettes.length]}`}
        aria-label={title}
      >
        <span className="poster-cinema-type">
          <Glyph size={14} />
          <span>{TYPE_LABELS[type].slice(0, 6)}</span>
        </span>
        <span className="poster-cinema-center">
          <strong>{initials}</strong>
          <span>{title}</span>
        </span>
        <span className="poster-cinema-footer">{year || "NO ART"}</span>
      </div>
    );
  }

  if (fallbackStyle === "editorial") {
    const hue =
      [...title].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 360;
    return (
      <div
        className={`${className} ${rounded} poster-editorial-fallback`}
        style={{ backgroundColor: `hsl(${hue} 17% 28%)` }}
        aria-label={title}
      >
        <Film size={32} />
        <span>
          {title
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 3)
            .map((word) => word[0])
            .join("")}
        </span>
        <small>
          {type === "mini_series" ? "Mini series" : TYPE_LABELS[type]}
        </small>
      </div>
    );
  }

  if (fallbackStyle === "letters") {
    const letters =
      title
        .replace(/\(.*?\)/g, "")
        .replace(/[^\p{L}\p{N} ]/gu, " ")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join("") || "?";
    const labels: Record<TitleType, string> = {
      movie: "FILM",
      series: "TV",
      mini_series: "MINI",
      documentary: "DOC",
      other: "OTHER",
      unknown: "?",
    };
    const colors: Record<TitleType, string> = {
      movie: "#6B3F2E",
      series: "#7A2E3F",
      mini_series: "#2E4A7A",
      documentary: "#2F5D50",
      other: "#5B3A5E",
      unknown: "#3B4A6B",
    };
    return (
      <div
        className={`${className} ${rounded} poster-letter-fallback`}
        style={{ background: colors[type] }}
        aria-label={title}
      >
        <span className="poster-letter-type">{labels[type]}</span>
        <span className="poster-letter-initials">{letters}</span>
      </div>
    );
  }

  return (
    <div
      className={`${className} ${rounded} flex flex-col items-center justify-center gap-1 overflow-hidden bg-gradient-to-br ${pickGradient(
        title,
      )} text-center`}
      aria-label={title}
    >
      <span className={`${glyphClassName} leading-none`}>
        {TYPE_GLYPH[type]}
      </span>
      <span className="max-w-full truncate px-1 text-[10px] font-semibold uppercase tracking-wide text-wl-strong">
        {title.slice(0, 14)}
      </span>
    </div>
  );
}
