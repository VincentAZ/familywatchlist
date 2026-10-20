import {
  getTitle,
  syncSeasonStatuses,
  updateSeason,
  updateTitle,
} from "@/lib/repo";
import {
  applyShowStatusToFrontier,
  effectiveTargetSeason,
  isEpisodic,
} from "@/lib/seasons";
import { titleUpdateSchema } from "@/lib/validation";

export class TitleMutationError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** The HTTP API and assistant share validation, frontier advancement and ratings. */
export async function mutateTitle(
  id: string,
  householdId: string,
  input: unknown,
) {
  const parsed = titleUpdateSchema.safeParse(input);
  if (!parsed.success)
    throw new TitleMutationError(
      parsed.error.issues[0]?.message ?? "Invalid update.",
      400,
    );
  const existing = await getTitle(id, householdId);
  if (!existing) throw new TitleMutationError("Title not found.", 404);
  const patch = { ...parsed.data };
  const effectiveStatus = patch.status ?? existing.status;
  if (
    patch.rating != null &&
    effectiveStatus !== "finished" &&
    effectiveStatus !== "dropped"
  ) {
    throw new TitleMutationError(
      "Rate a title after moving it to Finished or Stopped.",
      400,
    );
  }
  let changedSeasons: number[] = [];
  if (isEpisodic(existing) && existing.seasons?.length) {
    let seasons = existing.seasons;
    const target = effectiveTargetSeason(existing.title, seasons);
    if (patch.status) {
      const change = applyShowStatusToFrontier(seasons, patch.status, target);
      seasons = change.seasons;
      changedSeasons = change.changedSeasonNumbers;
      patch.status = change.showStatus;
    }
    const wantsRating =
      parsed.data.rating !== undefined &&
      (effectiveStatus === "finished" || effectiveStatus === "dropped");
    const ratedSeason = wantsRating
      ? (seasons.find(
          (s) =>
            changedSeasons.includes(s.seasonNumber) &&
            (s.status === "finished" || s.status === "dropped"),
        ) ??
        [...seasons]
          .reverse()
          .find(
            (s) =>
              (target == null || s.seasonNumber >= target) &&
              (s.status === "finished" || s.status === "dropped"),
          ))
      : undefined;
    if (wantsRating && !ratedSeason)
      throw new TitleMutationError(
        "Finish or stop a season before rating it.",
        400,
      );
    if (changedSeasons.length)
      await syncSeasonStatuses(id, householdId, seasons, "user");
    // The overall series verdict is derived from its season ratings.
    delete patch.rating;
    await updateTitle(id, householdId, patch);
    if (ratedSeason)
      await updateSeason(id, householdId, ratedSeason.seasonNumber, {
        rating: parsed.data.rating,
      });
    return { title: (await getTitle(id, householdId))!, changedSeasons };
  }
  return {
    title: (await updateTitle(id, householdId, patch))!,
    changedSeasons,
  };
}
