import GuideArticle, { guideMetadata } from "@/components/GuideArticle";
import GuideAd from "@/components/GuideAd";

export const metadata = guideMetadata("family-watch-list");

export default function Page() {
  return (
    <GuideArticle slug="family-watch-list">
      <p>
        Every family has one: the mental list of shows you keep meaning to watch, movies someone
        recommended at dinner, and that series you started together and abandoned two episodes
        in. The problem isn&apos;t remembering that these titles exist — it&apos;s that the list
        lives in four different heads, two group chats, and a note on someone&apos;s phone that
        nobody else can see. A shared watch list fixes this, but only if it&apos;s set up so
        people actually keep using it after the first week. Here&apos;s a system that sticks.
      </p>

      <h2>One list, not one list per person</h2>
      <p>
        The first instinct is usually wrong: everyone makes their own list, and movie night
        becomes a negotiation between documents. Resist it. A household needs a{" "}
        <strong>single shared list</strong> that everyone can add to and everyone can see. Two
        things happen when you do this:
      </p>
      <ul>
        <li>
          Recommendations stop evaporating. When your partner mentions a thriller on the drive
          home, it goes on the same board you&apos;ll be staring at on Friday night — not into a
          text thread you&apos;ll never scroll back through.
        </li>
        <li>
          The list becomes the argument-settler. &ldquo;We agreed we&apos;d watch yours
          next&rdquo; is a lot easier to resolve when there&apos;s a visible queue with names
          attached to each pick.
        </li>
      </ul>
      <p>
        Attribution matters more than people expect. When each title shows who added it, the
        list quietly self-balances — nobody wants to be the person with nine picks in the queue
        while the kids have one.
      </p>

      <h2>Give every title a stage, not just a spot</h2>
      <p>
        A flat list rots because it mixes things you <em>could</em> watch tonight with things
        that don&apos;t exist yet. The fix is stages: every title lives in one column of a
        simple pipeline — from <strong>Coming Soon</strong> (announced, not out) through{" "}
        <strong>Ready to Watch</strong>, <strong>Watching</strong> and{" "}
        <strong>Finished</strong>, with <strong>Stopped</strong> as the honest exit for shows
        you bailed on. The full reasoning lives in{" "}
        <a href="/guides/five-stage-method">our guide to the five-stage method</a>; what
        matters here is what stages buy a <em>family</em>. Four people can add to the list all
        week without coordinating, because triage already happened at add time — and nobody
        has to re-read the whole board to answer &ldquo;what should we put on?&rdquo;
      </p>

      <GuideAd />

      <h2>Lower the cost of adding a title to nearly zero</h2>
      <p>
        A shared list dies the moment adding to it feels like filing paperwork. If capturing a
        recommendation takes more than ten seconds, people go back to &ldquo;I&apos;ll remember
        it&rdquo; — and they won&apos;t. Whatever tool you use, the add flow has to be: type the
        name, done. Details like the poster, the IMDb rating, the plot summary and the release
        date should be fetched automatically, not typed by hand. (This is exactly what Watch
        List does — type &ldquo;Severance&rdquo; and the card fills itself in, trailer
        included.)
      </p>
      <p>
        The same goes for the backlog you already have. If your existing list lives in a
        spreadsheet or a notes app, don&apos;t retype it — migrate it once and be done. Our{" "}
        <a href="/guides/escape-the-spreadsheet">guide to escaping the spreadsheet</a> covers
        how to do that without losing anything.
      </p>

      <h2>Make rating a two-second ritual</h2>
      <p>
        When you finish something, rate it — immediately, while the credits roll. Keep the
        scale tiny (<strong>Not for me</strong> / <strong>Liked</strong> /{" "}
        <strong>Loved</strong>) so the habit costs nothing and nobody skips it. In a
        household those quick verdicts compound: they become the shared memory that settles
        &ldquo;will the kids sit through this?&rdquo; and &ldquo;more like which one?&rdquo;
        for years. The full case is in{" "}
        <a href="/guides/rate-what-you-watch">our guide to rating what you watch</a>.
      </p>

      <h2>Agree on three small rules</h2>
      <p>
        Systems survive on norms, not features. These three are enough for most households:
      </p>
      <ol>
        <li>
          <strong>Anyone can add anything.</strong> The list is a menu, not a commitment.
          Adding a title doesn&apos;t obligate anyone to watch it.
        </li>
        <li>
          <strong>Watching together means moving together.</strong> A shared show&apos;s card
          moves only when its whole audience has seen the episode — the board becomes the
          referee for &ldquo;wait, where were we?&rdquo;
        </li>
        <li>
          <strong>Stopped is allowed.</strong> Quitting a show is data, not failure. Moving it
          to Stopped keeps the active columns honest.
        </li>
      </ol>

      <h2>Do a two-minute reset once a month</h2>
      <p>
        Even a good list drifts. Once a month, someone spends two minutes on housekeeping:
        move anything that quietly got released from Coming Soon to Ready, admit that the show
        nobody has touched in six weeks belongs in Stopped, and rate anything sitting in
        Finished unrated. That&apos;s the entire maintenance burden — and it&apos;s what keeps the
        Ready column trustworthy, which is what keeps the family coming back to it.
      </p>

      <h2>Start smaller than you think</h2>
      <p>
        Don&apos;t kick off by adding two hundred titles and exhausting everyone. Start with
        ten: the three shows people are mid-way through, the handful of movies that came up at
        dinner last week, and the couple of releases everyone&apos;s waiting for. A short list
        that gets used beats a complete list that gets ignored. The rest will accumulate on its
        own — that&apos;s the one thing watch lists are truly great at.
      </p>
    </GuideArticle>
  );
}
