import Link from "next/link";

export const metadata = { title: "Privacy Policy" };

const UPDATED = "November 30, 2026";

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 text-base font-semibold text-white">{children}</h2>;
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 text-sm leading-relaxed text-slate-300 sm:px-6">
      <Link href="/" className="text-gold hover:underline">
        ← Watch List
      </Link>
      <h1 className="mt-4 text-2xl font-bold text-white">Privacy Policy</h1>
      <p className="mt-1 text-xs text-slate-500">Last updated: {UPDATED}</p>

      <p className="mt-6">
        This policy explains what Watch List (familywatchlist.tv, operated by AI Learning Center
        LLC) collects and how it’s used. Short version: we collect what’s needed to run a shared
        watchlist and billing, we don’t sell your data, and payments never touch our servers.
      </p>

      <H>What we collect</H>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        <li>
          <b className="text-slate-100">Account:</b> email, name, and — if you sign in with
          Google — your Google profile picture. Passwords are stored only as bcrypt hashes.
        </li>
        <li>
          <b className="text-slate-100">Your content:</b> household name, watchlist titles,
          statuses, ratings and notes, shared with the household members you invite.
        </li>
        <li>
          <b className="text-slate-100">Invites:</b> email addresses you invite, used only to
          send and honor the invitation.
        </li>
        <li>
          <b className="text-slate-100">Assistant chats:</b> messages you send the AI assistant,
          processed to generate replies (see third parties below). We don’t store chat history
          server-side.
        </li>
        <li>
          <b className="text-slate-100">Billing:</b> your subscription plan and Stripe customer/
          subscription identifiers. Card numbers go directly to Stripe — we never see or store
          them.
        </li>
        <li>
          <b className="text-slate-100">Technical:</b> IP addresses in short-lived memory for
          rate limiting and standard hosting logs.
        </li>
      </ul>

      <H>How it’s used</H>
      <p className="mt-2">
        To provide the Service (shared lists, metadata, the assistant), process subscriptions,
        send invitation emails, prevent abuse, and respond to support requests. We do not sell
        personal data or use it for third-party marketing.
      </p>

      <H>Service providers</H>
      <p className="mt-2">Data is processed by these providers, each only for its role:</p>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        <li>Vercel (hosting) and Supabase (database, encrypted in transit)</li>
        <li>Stripe (payments, subscription state)</li>
        <li>Google (optional sign-in; invitation emails via Gmail)</li>
        <li>
          Our AI model provider — OpenRouter, or a model vendor directly (DeepSeek, Anthropic,
          OpenAI, xAI or Alibaba Qwen) — for assistant messages, sent only when you use the
          assistant
        </li>
        <li>IMDb, OMDb and TMDB receive title searches and identifiers to look up movies and shows.</li>
      </ul>

      <H>Cookies</H>
      <p className="mt-2">
        We use essential session cookies to keep you signed in. No advertising cookies and no
        third-party analytics trackers.
      </p>

      <H>Retention and deletion</H>
      <p className="mt-2">
        Your data is kept while your account is active. You can export your list anytime
        (Settings → Export), leave a household (Settings), or ask us to delete your account and
        associated data by emailing{" "}
        <a href="mailto:vinceserpico@gmail.com" className="text-gold hover:underline">
          vinceserpico@gmail.com
        </a>
        — we’ll complete deletion within 30 days. Stripe retains billing records as required for
        tax and accounting law.
      </p>

      <H>Children</H>
      <p className="mt-2">The Service is not directed at children under 13.</p>

      <H>Changes &amp; contact</H>
      <p className="mt-2">
        We’ll announce material changes in the app or by email. Questions:{" "}
        <a href="mailto:vinceserpico@gmail.com" className="text-gold hover:underline">
          vinceserpico@gmail.com
        </a>
        . See also the{" "}
        <Link href="/terms" className="text-gold hover:underline">
          Terms of Service
        </Link>
        .
      </p>
    </main>
  );
}
