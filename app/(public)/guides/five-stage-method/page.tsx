import GuideArticle, { guideMetadata } from "@/components/GuideArticle";
import GuideAd from "@/components/GuideAd";

export const metadata = guideMetadata("five-stage-method");

export default function Page() {
  return (
    <GuideArticle slug="five-stage-method">
      <p>
        A flat to-watch list lies to you. Every title on it looks equally watchable, but half
        of them aren&apos;t out yet, a few are shows you&apos;re midway through, and at least
        one is something you quietly gave up on in March. The list stores names; the actual
        state of each title lives in your head, and you re-derive it every time you scroll. The
        fix is borrowed from kanban boards: give every title exactly one of five stages —{" "}
        <strong>Coming Soon</strong>, <strong>Ready to Watch</strong>,{" "}
        <strong>Watching</strong>, <strong>Finished</strong>, <strong>Stopped</strong> — and
        move it as its status changes in real life. Here&apos;s what each stage means, the
        rules that keep them honest, and why the whole thing beats a pile.
      </p>

      <h2>Why a pile fails and a board doesn&apos;t</h2>
      <p>
        A pile has one operation: add. A board has two: add and <em>move</em>, and the second
        one is where all the value is. When a title&apos;s position encodes its status, you
        never have to remember whether the new season is out, whether you finished that
        miniseries, or whether anyone is still watching that cop show. You just look. The board
        does the remembering; you do the watching. The only discipline required is a clear
        entry and exit rule for each column — so here they are.
      </p>

      <h2>The five stages and their rules</h2>

      <h3>Coming Soon</h3>
      <p>
        Announced but not yet available: an unreleased movie, a renewed show between seasons.{" "}
        <strong>Enters</strong> when you hear about something that exists but can&apos;t be
        streamed yet. <strong>Exits</strong> on release day, straight to Ready to Watch. This
        column is your radar, and it only works if release dates live on the cards — Watch
        List fetches them when you add a title and flags an &ldquo;Out now&rdquo; nudge the
        moment something in Coming Soon becomes watchable, so nothing sits here past its date.
      </p>

      <h3>Ready to Watch</h3>
      <p>
        Available right now, and you still intend to watch it. <strong>Enters</strong> from
        Coming Soon on release, or directly when someone recommends a title that&apos;s already
        out. <strong>Exits</strong> when you press play — or when you admit you&apos;re never
        going to press play, in which case delete it. This is the one column with a quality
        bar: everything in it must be genuinely watchable tonight.
      </p>

      <h3>Watching</h3>
      <p>
        Actually in progress — not &ldquo;planning to start soon,&rdquo; not &ldquo;watched the
        pilot once.&rdquo; <strong>Enters</strong> when you&apos;ve started and intend to
        continue. <strong>Exits</strong> forward to Finished when you see the final episode, or
        sideways to Stopped when you accept that you won&apos;t.
      </p>

      <h3>Finished</h3>
      <p>
        Watched to the end. <strong>Enters</strong> when the last episode&apos;s credits roll.
        It never really exits — this is your household&apos;s viewing history — but each title
        should get a rating on the way in, while your opinion is still fresh.{" "}
        <a href="/guides/rate-what-you-watch">Rating what you finish</a> is a two-second habit
        that pays for itself the next time someone asks &ldquo;was that show any good?&rdquo;
      </p>

      <h3>Stopped</h3>
      <p>
        Started, then deliberately abandoned. <strong>Enters</strong> when a show has sat
        untouched in Watching for a few weeks and nobody objects to letting it go.{" "}
        <strong>Exits</strong> rarely — occasionally back to Watching when a show wins you back.
        More on why this column earns its place below.
      </p>

      <h2>Movie night is a one-column decision</h2>
      <p>
        Here&apos;s the payoff for all that sorting: when it&apos;s time to pick something, you
        look at exactly one column. Not the whole list — just Ready to Watch. Coming Soon is
        irrelevant tonight, Watching is already decided, Finished and Stopped are history. A
        pile makes you filter thirty titles down to the eligible ones every single evening; a
        board did that filtering the moment each title was placed. If choosing still takes too
        long, the problem is an oversized Ready column, and{" "}
        <a href="/guides/what-to-watch-tonight">our guide to deciding what to watch tonight</a>{" "}
        covers how to shrink the choice further.
      </p>

      <GuideAd />

      <h2>Keep Watching small — it&apos;s a work-in-progress limit</h2>
      <p>
        Movies pass through Watching in a night. TV is where the column silts up, because
        starting a show is fun and finishing one takes a month. Borrow the kanban rule: cap
        your work in progress. Two or three shows in Watching at once is plenty for most
        households — one shared show, one solo pick each. When a fourth show tempts you, the
        cap forces the honest question: which current show is this replacing? Either the new
        one waits in Ready, or an old one moves to Stopped. A short Watching column also means
        every show in it actually progresses, so you finish seasons instead of maintaining six
        half-watched ones.
      </p>

      <h2>Stopped is the column that keeps the rest honest</h2>
      <p>
        Most lists have no vocabulary for quitting, so abandoned shows squat in the active list
        forever, radiating low-grade guilt. An explicit Stopped column fixes both problems at
        once. The clutter problem: dead shows leave Watching and Ready, so those columns stay
        trustworthy. The guilt problem: moving a show to Stopped is a decision, not a failure —
        you evaluated it, it wasn&apos;t for you, done. It&apos;s also useful data. A Stopped
        column full of gritty crime dramas tells you something about the next recommendation to
        skip, and it settles the &ldquo;didn&apos;t we already try that?&rdquo; debate
        instantly.
      </p>

      <h2>Titles flow in a loop, not a line</h2>
      <p>
        Follow one show through its life and the board makes sense as a system. A new series
        gets announced: it enters Coming Soon. It premieres: it moves to Ready to Watch. You
        start it: Watching. The finale airs and you see it: Finished — rate it and move on. Or
        episode four loses you: Stopped, no ceremony. Then the loop: when a finished show gets
        renewed, its next season goes back into Coming Soon, and the cycle runs again. That
        loop is why the five-stage method works long-term where a flat list decays — every
        state a title can be in has a home, including &ldquo;between seasons,&rdquo; the state
        flat lists handle worst. If you&apos;ve ever discovered a new season three months late,{" "}
        <a href="/guides/never-miss-a-premiere">tracking premieres properly</a> is the fix, and
        it&apos;s just this loop taken seriously.
      </p>

      <h2>Run it as a board, literally</h2>
      <p>
        You can implement the five stages in any tool that lets you group things, but the
        method is at its best when moving a title is a physical gesture rather than an edit.
        Watch List is built around exactly this: five columns, drag a card from one to the
        next, and the whole household sees the move. However you set it up, the test of success
        is simple — on Friday night, you open one column, and everything in it is something you
        could genuinely start right now. That&apos;s the entire promise of the method, and five
        stages is the smallest number that delivers it.
      </p>
    </GuideArticle>
  );
}
