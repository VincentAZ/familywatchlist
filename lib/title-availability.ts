import { isReleased, type Title } from "@/lib/types";
import {
  DEFAULT_WATCH_SETTINGS,
  effectiveTargetSeason,
  frontierSeason,
  isEpisodic,
  seasonIsAvailable,
  type WatchSettings,
} from "@/lib/seasons";

/** A prompt to move a manually held title, using the same availability rules as the server. */
export function isOutNow(
  title: Title,
  settings: WatchSettings | null,
): boolean {
  if (title.status !== "staging") return false;
  if (!isEpisodic(title)) return isReleased(title);
  const seasons = title.seasons ?? [];
  const frontier = frontierSeason(
    seasons,
    effectiveTargetSeason(title.title, seasons),
  );
  return Boolean(
    frontier &&
      seasonIsAvailable(
        frontier,
        title.readyWhenOverride ??
          settings?.readyWhen ??
          DEFAULT_WATCH_SETTINGS.readyWhen,
      ),
  );
}
