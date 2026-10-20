import GuideArticle, { guideMetadata } from "@/components/GuideArticle";
import GuideAd from "@/components/GuideAd";

export const metadata = guideMetadata("escape-the-spreadsheet");

export default function Page() {
  return (
    <GuideArticle slug="escape-the-spreadsheet">
      <p>
        Somewhere in your cloud storage there&apos;s a spreadsheet called
        &ldquo;Movies&rdquo; or &ldquo;To Watch!!&rdquo; with 214 rows, three abandoned color
        codes, and a column labeled &ldquo;Seen?&rdquo; that stopped being updated in 2023.
        Or maybe it&apos;s a notes app entry, or a group chat you keep meaning to scroll back
        through. These places all share one property: watch lists go there to die. The good
        news is that the years of titles you&apos;ve piled up aren&apos;t wasted — they&apos;re
        a head start. Here&apos;s how to move them into a purpose-built tracker in an evening,
        without retyping anything and without losing what matters.
      </p>

      <h2>Why the spreadsheet always loses</h2>
      <p>
        A spreadsheet feels like the flexible choice — infinite rows, any columns you want,
        free. But flexibility is exactly why it fails at this particular job:
      </p>
      <ul>
        <li>
          <strong>Single-editor gravity.</strong> One person builds the sheet, formats it,
          and becomes its keeper. Everyone else forgets it exists within a month, and
          recommendations go back to evaporating in conversation.
        </li>
        <li>
          <strong>Every row is a research task.</strong> No posters, no ratings, no plot
          summaries — just names. Deciding what to watch means opening a browser tab per row,
          which means nobody ever actually consults the list to decide anything.
        </li>
        <li>
          <strong>No stages, just a pile.</strong> The movie that comes out next spring sits
          right next to the one you could watch tonight. The pile grows; the signal
          doesn&apos;t.
        </li>
        <li>
          <strong>Mobile editing is miserable.</strong> Recommendations arrive on the couch
          and in the car. Pinch-zooming into cell C147 on a phone is where good intentions go
          to quit.
        </li>
        <li>
          <strong>Status columns rot.</strong> A &ldquo;Seen?&rdquo; column is only as honest
          as its most recent update, and it stops getting updates the second the novelty wears
          off. Eventually you trust none of it, and an untrusted list is just clutter with
          gridlines.
        </li>
      </ul>

      <h2>Step one: audit before you move</h2>
      <p>
        Don&apos;t migrate the graveyard wholesale. Before anything moves, skim the old list
        top to bottom and be ruthless. The test for each title is simple: does anyone in the
        house remember wanting it? A row that draws blank stares — added by whom, recommended
        by whom, for what reason, nobody knows — is free to delete. It cost you nothing to
        collect and it costs you nothing to drop. Most old lists shrink by a third in this
        pass, and every cut makes the surviving list more trustworthy. You&apos;re not losing
        history; you&apos;re shedding dead weight before the move.
      </p>

      <h2>Step two: give every survivor a stage</h2>
      <p>
        The single biggest upgrade over the spreadsheet is that a real tracker gives each
        title a stage instead of a row. We cover the system fully in{" "}
        <a href="/guides/five-stage-method">the five-stage method</a>, but for migration
        purposes the triage is quick — every surviving title gets exactly one label:
      </p>
      <ul>
        <li>
          Out and available somewhere? <strong>Ready to Watch.</strong>
        </li>
        <li>
          Announced but not released — the next season, the movie with a date but no
          trailer? <strong>Coming Soon.</strong>
        </li>
        <li>
          Already watched to the end? <strong>Finished.</strong>
        </li>
        <li>
          Started and abandoned, and you&apos;re honest enough to admit it?{" "}
          <strong>Stopped.</strong>
        </li>
      </ul>
      <p>
        Do this in the spreadsheet itself if it&apos;s easier — one extra column, four
        possible values. It takes minutes, and it&apos;s the last useful thing that
        spreadsheet will ever do.
      </p>

      <GuideAd />

      <h2>Step three: move the names, not the metadata</h2>
      <p>
        Here&apos;s the rule that makes migration painless: <strong>never hand-copy
        metadata.</strong> If your old sheet has columns for year, genre, and where it
        streams, leave them behind. Pick a tracker that fetches all of that itself, so the
        only things you actually migrate are names and stages. In Watch List, typing a title
        pulls in the poster, IMDb rating, plot summary, and trailer automatically — the card
        builds itself. For a modest list, re-adding fifteen or twenty titles by name is
        genuinely faster than any clever export scheme, and each one arrives looking better
        than the spreadsheet ever did.
      </p>

      <h2>Prefer search over spreadsheet gymnastics</h2>
      <p>
        If your audit still left you with a hundred survivors, don&apos;t rebuild the
        spreadsheet in a new tool. In Watch List, typing a title pulls in the poster, IMDb
        rating, plot summary, and trailer — the card builds itself. Work through the
        survivors in short sessions: twenty names tonight, twenty tomorrow, and let
        &ldquo;Go fetch&rdquo; backfill anything still thin on metadata. Watch List also
        exports your board as JSON from Settings, so you can take a backup whenever you
        want.
      </p>

      <h2>The cutover rule: one list, one date</h2>
      <p>
        The way migrations actually fail isn&apos;t data loss — it&apos;s dual citizenship.
        Two lists exist, each gets half the updates, and within a month neither is trusted.
        So pick a cutover date. On that date, the old spreadsheet becomes read-only: archive
        it, rename it &ldquo;OLD — do not edit,&rdquo; revoke your own permission if that&apos;s
        what it takes. Never maintain two lists, even for a transition week. If a stray title
        surfaces later in an old chat thread, it goes straight into the new tracker like any
        other recommendation.
      </p>

      <h2>The first week decides everything</h2>
      <p>
        A migrated list sticks or dies in its first week, and the deciding factor is whether
        new titles land in it. So adopt one habit immediately: the next three recommendations
        you hear — from a coworker, a trailer, your kid — go into the tracker the moment you
        hear them, from your phone, in ten seconds. That&apos;s the muscle the spreadsheet
        never let you build. While you&apos;re at it, invite the household so the list stops
        being one person&apos;s project — we&apos;ve written a full guide to{" "}
        <a href="/guides/family-watch-list">running a shared family watch list</a>, and if
        your titles are scattered across five streaming apps as well as the old sheet,{" "}
        <a href="/guides/stop-losing-track-of-shows">consolidating to one source of truth</a>{" "}
        is the natural next step. The spreadsheet had a good run. Let it rest.
      </p>
    </GuideArticle>
  );
}
