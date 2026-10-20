import GuideArticle, { guideMetadata } from "@/components/GuideArticle";
import GuideAd from "@/components/GuideAd";

export const metadata = guideMetadata("rate-what-you-watch");

export default function Page() {
  return (
    <GuideArticle slug="rate-what-you-watch">
      <p>
        The credits roll, someone reaches for the remote, and the show you just spent eight
        evenings with quietly disappears into the fog of everything you&apos;ve ever watched.
        Six months from now you&apos;ll half-remember it; two years from now you&apos;ll argue
        about whether it was any good. There&apos;s a two-second habit that fixes this: rate it
        before you put the remote down. Do that consistently and your watch history stops being
        a graveyard and starts being a decision engine — the thing that answers &ldquo;what
        should we watch next?&rdquo; better than any algorithm you rent.
      </p>

      <h2>Why the ten-point scale dies at home</h2>
      <p>
        A 1&ndash;10 scale sounds rigorous. That&apos;s exactly the problem. Is that
        perfectly-fine detective show a 6 or a 7? You say 6, your partner says 8, and now
        you&apos;re negotiating decimals about a program you both mostly enjoyed. The precision
        invites a debate nobody wants to have at 10:45 on a Tuesday, the debate makes rating
        feel like homework, and homework gets skipped. A month later nobody is rating anything,
        and the history you were building is worthless. Five-star scales have the same disease
        at half the dose — is it three stars or three and a half? — plus the nagging pressure
        to be &ldquo;fair&rdquo; to a show you didn&apos;t even like.
      </p>
      <p>
        The fix isn&apos;t more discipline. It&apos;s a coarser scale — one so blunt that
        answering honestly takes less time than finding the remote.
      </p>

      <h2>Three levels: Not for me, Liked, Loved</h2>
      <p>
        Three levels is the sweet spot: fast enough to answer while the credits are still
        rolling, and coarse enough that two people on the same couch rarely disagree by more
        than one notch. Here&apos;s what each level should actually mean in practice:
      </p>
      <ul>
        <li>
          <strong>Not for me</strong> — you wouldn&apos;t watch it again, and you wouldn&apos;t
          seek out anything like it. Note the phrasing: not &ldquo;bad,&rdquo; just not for
          you. A critically adored drama can land here with a clean conscience. This level
          exists so quitting or shrugging carries no guilt — which is what keeps people honest.
        </li>
        <li>
          <strong>Liked</strong> — glad you watched it, wouldn&apos;t campaign for a sequel.
          This is the honest middle where most of what you watch belongs. If your history
          isn&apos;t mostly Liked, one of the other two levels is being inflated.
        </li>
        <li>
          <strong>Loved</strong> — you&apos;d rewatch it, you brought it up at dinner
          unprompted, you want more things exactly like it. Guard this level. If half your
          history is Loved, the word stops meaning anything, and the whole system loses its
          power.
        </li>
      </ul>

      <h2>Rate verdicts, not vibes</h2>
      <p>
        One rule keeps the data trustworthy: only rate what you actually finished or
        deliberately quit. Both are real verdicts. Watching a series to the end is a verdict;
        bailing three episodes in, on purpose, is also a verdict — an honestly earned
        &ldquo;Not for me.&rdquo; What poisons the record is rating things in between: the show
        you half-watched while scrolling, the movie you caught forty minutes of at a
        friend&apos;s house, the pilot you barely remember. Fold those in and, a year later,
        you can&apos;t tell your real opinions from your passing moods — and every use of the
        history downstream gets a little worse.
      </p>
      <p>
        This is why the habit works best when it&apos;s wired to the moment of truth. If you
        run your list with{" "}
        <a href="/guides/five-stage-method">stages</a>, that moment is when a title moves to
        Finished or Stopped. Watch List leans into this: ratings unlock exactly then, and a
        prompt pops up the instant you move the card — Not for me, Liked, or Loved, one tap,
        done. You never rate something you haven&apos;t resolved, and you never have to
        remember to come back later.
      </p>

      <GuideAd />

      <h2>Your Loved pile beats the algorithm</h2>
      <p>
        Streaming recommendations are built to keep you inside one service, trained on the
        aggregate behavior of millions of strangers. Your household&apos;s Loved pile is
        something no platform has: the short list of titles that survived contact with
        <em> everyone on your couch</em>. That overlap — the intersection of your taste and
        your partner&apos;s and your kids&apos; — is the single best predictor of what will
        work on the next movie night, and you own it outright.
      </p>
      <p>
        Skim your Loved column occasionally and patterns jump out that no genre menu captures:
        you Loved every heist story regardless of setting, limited series consistently beat
        five-season epics, slow burns work on Sundays but die on Fridays. Those observations
        are your household&apos;s actual preferences, stated in behavior rather than
        intentions. It&apos;s also exactly the signal Watch List&apos;s AI assistant on Premium
        uses — it recommends picks based on what your household Loved and Liked, not on what a
        million strangers clicked.
      </p>

      <h2>Break the stalemate with adjacency</h2>
      <p>
        Ratings also give you a tie-breaker for the classic{" "}
        <a href="/guides/what-to-watch-tonight">what-to-watch stalemate</a>. When two proposals
        are deadlocked, stop arguing from zero. Pull up something you both rated Loved and look
        for what&apos;s adjacent to it: same creator, same tone, same shape of story.
        &ldquo;It&apos;s like the thing we both Loved&rdquo; wins negotiations that
        &ldquo;trust me, you&apos;ll like it&rdquo; never does — because it&apos;s an argument
        from shared evidence, not from one person&apos;s enthusiasm.
      </p>

      <h2>Ratings are memory</h2>
      <p>
        Two years pass, a new season gets announced, and someone asks: did we even like season
        one? Without ratings, that&apos;s a debate between two unreliable memories. With them,
        it&apos;s a lookup — Loved, watch the trailer tonight; Not for me, skip it without a
        second thought. The reverse is just as useful: scrolling your own Loved history
        surfaces titles you&apos;d completely forgotten, which is the cheapest rewatch queue
        you&apos;ll ever build. A{" "}
        <a href="/guides/family-watch-list">shared household list</a> makes this memory
        collective — anyone can check the verdict, not just the person who happens to remember.
      </p>

      <h2>IMDb decides what to start; you decide what&apos;s next</h2>
      <p>
        None of this replaces external ratings — they just answer a different question. An IMDb
        score tells you whether something is generally regarded as good, which is useful when
        you&apos;re deciding what to <em>start</em>: it&apos;s a filter against wasting a night
        on something broadly considered a dud. That&apos;s why Watch List shows the IMDb rating
        right on each card. But an 8.4 from strangers can&apos;t tell you whether{" "}
        <em>your</em> house will love it. That&apos;s what your own history is for. Use the
        world&apos;s ratings at the front door and your household&apos;s ratings everywhere
        after it. Two seconds per title is the entire cost — and every week you pay it, the
        next pick gets a little easier.
      </p>
    </GuideArticle>
  );
}
