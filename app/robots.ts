import type { MetadataRoute } from "next";
import { appOrigin } from "@/lib/origin";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // The auth-walled app and API are pointless to crawl (they all bounce
      // to /login) and would look like thin content to search engines.
      disallow: ["/api/", "/board", "/settings", "/upgrade"],
    },
    sitemap: `${appOrigin()}/sitemap.xml`,
  };
}
