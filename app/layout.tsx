import type { Metadata, Viewport } from "next";
import packageInfo from "@/package.json";
import { appOrigin } from "@/lib/origin";
import "./globals.css";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "@fontsource-variable/plus-jakarta-sans";
import "./reference-layouts.css";

const revision = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7);
const ADSENSE_CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

export const metadata: Metadata = {
  metadataBase: new URL(appOrigin()),
  title: {
    default: "Watch List — shared TV & movie tracker",
    template: "%s — Watch List",
  },
  description:
    "Track what your household is watching: coming soon, ready, watching, finished and stopped — with an AI assistant.",
  applicationName: "Watch List",
  // AdSense site-ownership association. Rendered server-side in <head> on every
  // page (harmless — it loads no ads), so Google's "Meta tag" verification and
  // account linkage work regardless of JS/redirects. The ad script itself is
  // NOT loaded here: only the (public) and (app) layouts load it, so auth,
  // legal and error screens never carry ads (AdSense policy).
  ...(ADSENSE_CLIENT ? { other: { "google-adsense-account": ADSENSE_CLIENT } } : {}),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0e14",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col">
        <div className="flex-1">{children}</div>
        <footer className="border-t border-white/[0.06] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 text-center text-xs text-slate-600">
          © {new Date().getFullYear()} AI Learning Center LLC ·{" "}
          <a href="/guides" className="hover:text-slate-400">
            Guides
          </a>{" "}
          ·{" "}
          <a href="/terms" className="hover:text-slate-400">
            Terms
          </a>{" "}
          ·{" "}
          <a href="/privacy" className="hover:text-slate-400">
            Privacy
          </a>{" · "}
          <span>v{packageInfo.version}{revision && ` (${revision})`}</span>
        </footer>
      </body>
    </html>
  );
}
