"use client";

import { useCallback, useEffect, useRef } from "react";
import type { WidgetConfig } from "@/lib/customization";
import type { Title } from "@/lib/types";

/** The read-only slice of a title that widgets are allowed to see. */
export type WidgetTitle = Pick<
  Title,
  | "id"
  | "title"
  | "type"
  | "status"
  | "rating"
  | "imdbRating"
  | "year"
  | "genres"
  | "posterUrl"
  | "releaseDate"
  | "addedByName"
  | "createdAt"
  | "statusChangedAt"
>;

export function toWidgetTitle(t: Title): WidgetTitle {
  return {
    id: t.id,
    title: t.title,
    type: t.type,
    status: t.status,
    rating: t.rating,
    imdbRating: t.imdbRating,
    year: t.year,
    genres: t.genres,
    posterUrl: t.posterUrl,
    releaseDate: t.releaseDate,
    addedByName: t.addedByName,
    createdAt: t.createdAt,
    statusChangedAt: t.statusChangedAt,
  };
}

/**
 * Renders one AI-generated widget in a sandboxed iframe. `sandbox`
 * deliberately omits allow-same-origin, so the widget runs on an opaque
 * origin: no cookies, no storage, no session, no reach into the app. The only
 * data it ever receives is the read-only title snapshot posted here — which
 * is also why the targetOrigin must be "*" (opaque origins can't be named).
 */
export default function WidgetFrame({
  widget,
  titles,
}: {
  widget: WidgetConfig;
  titles: WidgetTitle[];
}) {
  const ref = useRef<HTMLIFrameElement>(null);

  const post = useCallback(() => {
    ref.current?.contentWindow?.postMessage({ type: "watchlist:data", titles }, "*");
  }, [titles]);

  useEffect(() => {
    post();
  }, [post]);

  return (
    <iframe
      ref={ref}
      sandbox="allow-scripts"
      srcDoc={widget.html}
      onLoad={post}
      title={widget.title}
      className="w-full border-0"
      style={{ height: widget.height }}
    />
  );
}
