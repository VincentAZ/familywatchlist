import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Watch List",
    short_name: "Watch List",
    description:
      "Track what your household is watching: coming soon, ready, watching, finished and stopped — with an AI assistant.",
    start_url: "/board",
    display: "standalone",
    background_color: "#0b0e14",
    theme_color: "#0b0e14",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
