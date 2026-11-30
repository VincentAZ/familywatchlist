import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  // Standalone output is what the Dockerfile ships; plain `npm start` deploys
  // don't want it (next start refuses to serve a standalone build).
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
  poweredByHeader: false,
  env: {
    // Freeze the UTC date for this deployment's build across server and client renders.
    NEXT_PUBLIC_RELEASE_DATE: new Date().toISOString().slice(0, 10),
    NEXT_PUBLIC_RELEASE_REVISION: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "",
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
