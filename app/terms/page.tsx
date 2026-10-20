import Link from "next/link";

export const metadata = { title: "Terms of Service" };

const UPDATED = "October 19, 2026";

function H({ children }: { children: React.ReactNode }) {
  return <h2 className="mt-8 text-base font-semibold text-white">{children}</h2>;
}

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-12 text-sm leading-relaxed text-slate-300 sm:px-6">
      <Link href="/" className="text-gold hover:underline">
        ← Watch List
      </Link>
      <h1 className="mt-4 text-2xl font-bold text-white">Terms of Service</h1>
      <p className="mt-1 text-xs text-slate-500">Last updated: {UPDATED}</p>

      <p className="mt-6">
        Watch List (the “Service”, at familywatchlist.tv) is a shared TV &amp; movie tracker
        operated by AI Learning Center LLC (“we”, “us”). By creating an account or using the
        Service you agree to these terms.
      </p>

      <H>The Service and plans</H>
      <p className="mt-2">
        The core watchlist is free. Every account gets a one-time allowance of free AI credits
        to try the assistant. The optional <b className="text-slate-100">Premium</b> plan
        unlocks the AI assistant with a monthly allowance of AI credits; when they run out you
        can buy top-off credits, which never expire, or wait for the next billing month.
        Credits are used according to the actual cost of each assistant request, have no cash
        value and are non-refundable. Current prices are shown on the{" "}
        <Link href="/upgrade" className="text-gold hover:underline">
          plans page
        </Link>{" "}
        and at checkout.
      </p>

      <H>Subscriptions, renewal and cancellation</H>
      <ul className="mt-2 list-disc space-y-1.5 pl-5">
        <li>
          Paid plans are billed monthly through Stripe and <b className="text-slate-100">renew
          automatically</b> each month until canceled.
        </li>
        <li>
          You can cancel anytime from Settings → Manage subscription (Stripe billing portal).
          Cancellation takes effect at the end of the current billing period, and you keep your
          plan’s features until then.
        </li>
        <li>
          Payments are non-refundable and we don’t prorate partial months, except where required
          by law or when we choose to issue a refund at our discretion. If you believe you were
          charged in error, contact us — we’d rather fix it than argue.
        </li>
        <li>
          We may change prices with at least 30 days’ notice; changes apply from your next
          renewal after the notice.
        </li>
      </ul>

      <H>Accounts and households</H>
      <p className="mt-2">
        You must be at least 13 years old and provide accurate information. You’re responsible
        for activity under your account. Household members you invite can see and edit the
        shared watchlist; subscriptions apply to the individual account that purchased them, not
        the whole household.
      </p>

      <H>AI assistant</H>
      <p className="mt-2">
        The assistant generates suggestions automatically and can be wrong — titles, ratings and
        availability may be inaccurate. Assistant conversations are processed by third-party AI
        model providers (see the{" "}
        <Link href="/privacy" className="text-gold hover:underline">
          Privacy Policy
        </Link>
        ). Don’t use the assistant for anything unlawful or abusive.
      </p>

      <H>Acceptable use</H>
      <p className="mt-2">
        Don’t misuse the Service: no unauthorized access, scraping, reselling, circumventing
        paywalls or rate limits, disrupting other users, or unlawful content. We may suspend or
        terminate accounts that violate these terms, with a refund of any unused full months on
        paid plans unless the violation was serious.
      </p>

      <H>Your content and third-party data</H>
      <p className="mt-2">
        Your watchlist and notes are yours; you give us permission to store and display them to
        run the Service, and you can export them anytime from Settings. Title metadata, artwork
        and ratings come from third-party sources (such as OMDb, TMDB and IMDb) and belong to
        their respective owners.
      </p>

      <H>Disclaimers and liability</H>
      <p className="mt-2">
        The Service is provided “as is” without warranties of any kind. To the maximum extent
        permitted by law, our total liability for any claim related to the Service is limited to
        the amount you paid us in the 12 months before the claim. We’re not liable for indirect,
        incidental or consequential damages.
      </p>

      <H>Changes and termination</H>
      <p className="mt-2">
        We may update these terms; material changes will be announced in the app or by email,
        and continued use after the effective date means you accept them. You can close your
        account at any time by contacting us; we can discontinue the Service with reasonable
        notice, refunding any unused full months on paid plans.
      </p>

      <H>Governing law &amp; contact</H>
      <p className="mt-2">
        These terms are governed by the laws of the U.S. state in which AI Learning Center LLC
        is organized, without regard to conflict-of-law rules. Questions or disputes:{" "}
        <a href="mailto:vinceserpico@gmail.com" className="text-gold hover:underline">
          vinceserpico@gmail.com
        </a>
        .
      </p>
    </main>
  );
}
