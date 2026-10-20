import { test, expect } from "@playwright/test";
import { login, selectLayout } from "./browser-helpers";

test.beforeEach(async ({ context, page }) => {
  await login(context);
  await context.request.patch("/api/me/appearance", {
    data: { layout: "classic", colorMode: "dark" },
  });
  await page.goto("/board");
  await expect(page.locator(".title-card").first()).toBeVisible();
});

test("Shelves expands a complete status and its action menu supports Escape", async ({
  page,
}) => {
  await selectLayout(page, "Shelves");
  await expect(page.locator("#board-ready .poster-tile:visible")).toHaveCount(
    6,
  );
  await page.getByRole("button", { name: "View all 7" }).click();
  await expect(page.locator("#board-ready .poster-tile:visible")).toHaveCount(
    7,
  );
  const more = page.getByRole("button", {
    name: "More actions for Past Lives",
  });
  await more.click();
  await expect(
    page.getByRole("combobox", { name: "Move Past Lives", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(more).toHaveAttribute("aria-expanded", "false");
  await expect(more).toBeFocused();
});

test("Spotlight phone navigation traps focus and Escape returns to its opener", async ({
  page,
}) => {
  await selectLayout(page, "Spotlight");
  await page.setViewportSize({ width: 390, height: 844 });
  const opener = page.getByRole("button", {
    name: "Open navigation",
    exact: true,
  });
  await opener.click();
  const navigation = page.getByRole("dialog", {
    name: "Navigation",
    exact: true,
  });
  await expect(
    navigation.getByRole("button", { name: "Close navigation" }),
  ).toBeFocused();
  await expect(navigation).toHaveCSS("width", "245px");
  await expect(navigation).toHaveCSS("padding", "30px 20px");
  await expect(
    navigation.locator(".ref-astra-household > svg").first(),
  ).toBeVisible();
  await expect(page.locator(".ref-sidebar-scrim")).toHaveCSS(
    "backdrop-filter",
    "blur(3px)",
  );
  await page.screenshot({
    path: "docs/audit/screenshots/spotlight-navigation-phone.png",
  });
  const links = navigation
    .locator("a[href],button:not(:disabled),summary")
    .filter({ visible: true });
  await links.last().focus();
  await page.keyboard.press("Tab");
  await expect(links.first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(navigation).not.toBeVisible();
  await expect(opener).toBeFocused();
});

test("Argon filters and all four view controls use the same collection", async ({
  page,
  context,
}) => {
  await selectLayout(page, "Board");
  const titles = (await (await context.request.get("/api/titles")).json())
    .titles;
  await page.getByRole("button", { name: "Poster Wall", exact: true }).click();
  await expect(page.locator(".argon-wall .poster-tile")).toHaveCount(
    titles.length,
  );
  await expect(page.locator(".argon-columns")).toHaveCount(0);
  await page.getByRole("button", { name: "Compact List", exact: true }).click();
  await expect(page.locator(".argon-table-row")).toHaveCount(titles.length);
  await page.getByRole("searchbox").fill("Past Lives");
  await expect(page.locator(".argon-table-row")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Stage Shelves", exact: true })
    .click();
  await expect(page.locator(".argon-focus .argon-card")).toHaveCount(1);
  await page
    .getByRole("button", { name: "5-Stage Board", exact: true })
    .click();
  await expect(page.locator(".argon-card")).toHaveCount(1);
  await page.getByRole("searchbox").fill("");
  await page
    .getByRole("button", { name: "Missing Metadata", exact: true })
    .click();
  expect(await page.locator(".argon-card").count()).toBeLessThan(titles.length);
  await page.getByRole("button", { name: /^All \(/ }).click();
  await expect(page.locator(".argon-card")).toHaveCount(titles.length);
});

test("advanced filters remain visible and clearable after switching to Classic", async ({
  page,
}) => {
  await selectLayout(page, "Board");
  await page
    .getByRole("button", { name: "Missing Metadata", exact: true })
    .click();
  const count = await page.locator(".argon-card").count();
  await selectLayout(page, "Classic");
  await expect(page.getByLabel("Active filters")).toContainText(
    "Missing metadata",
  );
  await expect(page.locator(".title-card")).toHaveCount(count);
  await page
    .getByRole("button", { name: "Clear extra filters", exact: true })
    .click();
  expect(await page.locator(".title-card").count()).toBeGreaterThan(count);
});

test("available held seasons have consistent prompts and filtering across layouts", async ({
  page,
  context,
}) => {
  const snapshot = await (await context.request.get("/api/titles")).json();
  const title = snapshot.titles.find((t: any) => t.type === "series");
  expect(title).toBeTruthy();
  const held = {
    ...title,
    title: "Available season fixture",
    status: "staging",
    statusSource: "user",
    releaseDate: "2020-01-01",
    readyWhenOverride: "binge",
    seasons: [
      {
        id: "held-season",
        titleId: title.id,
        seasonNumber: 1,
        episodeCount: 10,
        airedEpisodes: 10,
        premiereDate: "2020-01-01",
        finaleDate: "2020-03-01",
        status: "staging",
        statusSource: "user",
        rating: null,
        createdAt: 1,
        updatedAt: 1,
        statusChangedAt: 1,
      },
    ],
  };
  await page.route("**/api/titles", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    return route.fulfill({ json: { ...snapshot, titles: [held] } });
  });
  await page.reload();
  await selectLayout(page, "Board");
  await expect(page.locator(".argon-out-now")).toContainText("Out now");
  await page.getByRole("button", { name: /^Out Now/ }).click();
  await expect(page.locator(".argon-card")).toHaveCount(1);
  await selectLayout(page, "Shelves");
  await expect(page.locator(".ref-poster-out-now:visible")).toHaveCount(1);
  await expect(page.locator(".ref-shelf-out-count:visible")).toContainText(
    "1 out now",
  );
  await selectLayout(page, "Spotlight");
  await expect(page.locator(".ref-poster-out-now:visible")).toHaveCount(1);
});

test("Board Fill gaps recovers from failure and keeps its update across a layout switch", async ({
  page,
  context,
}) => {
  const snapshot = await (await context.request.get("/api/titles")).json();
  const title = {
    ...snapshot.titles.find((t: any) => t.type === "movie"),
    genres: null,
  };
  await page.route("**/api/titles", (r) =>
    r.request().method() === "GET"
      ? r.fulfill({ json: { ...snapshot, titles: [title] } })
      : r.continue(),
  );
  let calls = 0;
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`**/api/titles/${title.id}/enrich`, async (r) => {
    calls++;
    if (calls === 1)
      return r.fulfill({
        status: 503,
        json: { error: "Fixture lookup unavailable" },
      });
    await pending;
    await r.fulfill({ json: { title: { ...title, genres: "Drama" } } });
  });
  await page.reload();
  await selectLayout(page, "Board");
  const fill = page.getByRole("button", {
    name: `Fill gaps for ${title.title}`,
    exact: true,
  });
  await fill.click();
  await expect(page.locator(".app-shell").getByRole("alert")).toContainText(
    "Fixture lookup unavailable",
  );
  await fill.click();
  await expect(fill).toBeDisabled();
  await selectLayout(page, "Spotlight");
  release();
  await expect(page.locator(".ref-poster-genres")).toHaveText("Drama");
  expect(calls).toBe(2);
});

test("Board season rating buttons choose a season and retain a failed choice for retry", async ({
  page,
  context,
}) => {
  const snapshot = await (await context.request.get("/api/titles")).json();
  const original = snapshot.titles.find(
    (t: any) => t.type === "series" && t.seasons?.length,
  );
  const season = {
    ...original.seasons[0],
    seasonNumber: 1,
    status: "finished",
    rating: null,
  };
  let title = {
    ...original,
    title: "Two season rating fixture",
    status: "finished",
    seasons: [season, { ...season, id: "second-season", seasonNumber: 2 }],
  };
  await page.route("**/api/titles", (r) =>
    r.request().method() === "GET"
      ? r.fulfill({ json: { ...snapshot, titles: [title] } })
      : r.continue(),
  );
  const writes: string[] = [];
  await page.route(`**/api/titles/${title.id}/seasons/*`, async (r) => {
    writes.push(r.request().url());
    expect(r.request().postDataJSON()).toEqual({ rating: "loved" });
    if (writes.length === 1)
      return r.fulfill({
        status: 503,
        json: { error: "Fixture rating unavailable" },
      });
    title = {
      ...title,
      seasons: title.seasons.map((s: any) =>
        s.seasonNumber === 2 ? { ...s, rating: "loved" } : s,
      ),
    };
    return r.fulfill({ json: { title } });
  });
  await page.reload();
  await selectLayout(page, "Board");
  await page
    .locator(".argon-ratings")
    .getByRole("button", { name: "Loved!!", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Rate a season of Two season rating fixture",
  });
  await expect(
    dialog.getByRole("button", { name: "Save season rating" }),
  ).toBeDisabled();
  await dialog.getByRole("radio", { name: /Season 2/ }).check();
  await dialog.getByRole("button", { name: "Save season rating" }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "Fixture rating unavailable",
  );
  await expect(dialog.getByRole("radio", { name: /Season 2/ })).toBeChecked();
  await dialog.getByRole("button", { name: "Save season rating" }).click();
  await expect(dialog).not.toBeVisible();
  await expect(
    page
      .locator(".argon-ratings")
      .getByRole("button", { name: "Loved!!", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(writes).toHaveLength(2);
  expect(writes.every((url) => url.endsWith("/seasons/2"))).toBe(true);
});

test("Board single-season rating updates the real season endpoint", async ({
  page,
  context,
}) => {
  const original = (
    await (await context.request.get("/api/titles")).json()
  ).titles.find(
    (t: any) =>
      t.type === "series" && t.status === "finished" && t.seasons?.length === 1,
  );
  expect(original).toBeTruthy();
  const season = original.seasons[0];
  try {
    await selectLayout(page, "Board");
    await page.getByRole("searchbox").fill(original.title);
    await page
      .locator(".argon-ratings")
      .getByRole("button", { name: "Liked", exact: true })
      .click();
    await expect
      .poll(async () => {
        const title = (
          await (await context.request.get("/api/titles")).json()
        ).titles.find((t: any) => t.id === original.id);
        return title.seasons.find(
          (s: any) => s.seasonNumber === season.seasonNumber,
        ).rating;
      })
      .toBe(season.rating === "liked" ? null : "liked");
    await expect(
      page.getByRole("dialog", { name: /Rate a season/ }),
    ).not.toBeVisible();
  } finally {
    await context.request.patch(
      `/api/titles/${original.id}/seasons/${season.seasonNumber}`,
      { data: { rating: season.rating } },
    );
  }
});

test("Shelves retains Fable's sidebar and four-step guide at tablet width", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 1000 });
  await selectLayout(page, "Shelves");
  await expect(page.locator(".ref-fable-rail")).toHaveCSS("width", "220px");
  const steps = page.locator(".ref-fable-guide .ref-guide-steps");
  expect(
    await steps.evaluate(
      (e) => getComputedStyle(e).gridTemplateColumns.split(" ").length,
    ),
  ).toBe(4);
  const hide = page.getByRole("button", {
    name: "Got it, hide guide",
    exact: true,
  });
  await expect(hide).toHaveCSS("height", "32px");
  await expect(hide.locator("svg")).not.toBeVisible();
});

test("Astra and Fable switch at 760px while Board keeps its 768px phone boundary", async ({
  page,
}) => {
  await page.setViewportSize({ width: 761, height: 900 });
  await selectLayout(page, "Shelves");
  await expect(page.locator(".ref-fable-rail")).toBeVisible();
  await expect(page.locator(".ref-mobile-nav")).not.toBeVisible();
  await expect(page.locator("#board-ready .poster-tile:visible")).toHaveCount(
    6,
  );
  await page.setViewportSize({ width: 760, height: 900 });
  await expect(page.locator(".ref-fable-rail")).not.toBeVisible();
  await expect(page.locator(".ref-mobile-nav")).toBeVisible();
  await selectLayout(page, "Spotlight");
  await expect(page.locator(".ref-astra-sidebar")).not.toBeVisible();
  await page
    .getByRole("button", { name: "Open navigation", exact: true })
    .click();
  await expect(page.locator(".ref-astra-sidebar")).toBeVisible();
  await page.setViewportSize({ width: 761, height: 900 });
  await expect(page.locator(".ref-astra-sidebar")).toBeVisible();
  await expect(page.locator(".ref-sidebar-scrim")).toHaveCount(0);
  await expect(page.locator(".ref-mobile-menu")).not.toBeVisible();
  await selectLayout(page, "Board");
  await page.setViewportSize({ width: 767, height: 900 });
  await expect(page.locator(".board-mobile-tabs")).toBeVisible();
  await expect(page.locator(".argon-stage:visible")).toHaveCount(1);
  await page.setViewportSize({ width: 768, height: 900 });
  await expect(page.locator(".board-mobile-tabs")).not.toBeVisible();
  await expect(page.locator(".argon-stage:visible")).toHaveCount(5);
});

test("Argon guide follows the reference's phone, tablet and desktop columns", async ({
  page,
}) => {
  await selectLayout(page, "Board");
  const guide = page.locator(".ref-argon-guide");
  for (const [width, columns] of [
    [390, 1],
    [639, 1],
    [640, 2],
    [900, 2],
    [1024, 4],
  ]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await guide
        .locator(".ref-guide-steps")
        .evaluate(
          (e) => getComputedStyle(e).gridTemplateColumns.split(" ").length,
        ),
    ).toBe(columns);
    await expect(guide.locator(".ref-guide-step")).toHaveCount(4);
    await expect(guide.locator(".ref-guide-heading p")).toBeVisible();
    await expect(guide.locator(".ref-guide-symbol")).toBeVisible();
  }
});

test("Board distinguishes empty stages from filtered results and presets its empty-stage add action", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await selectLayout(page, "Board");
  const snapshot = await (await context.request.get("/api/titles")).json();
  const withoutComingSoon = {
    ...snapshot,
    titles: snapshot.titles.filter(
      (title: { status: string }) => title.status !== "staging",
    ),
  };
  await page.route("**/api/titles", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(withoutComingSoon),
        })
      : route.continue(),
  );
  await page.reload();
  // React streaming retains a hidden Suspense payload outside the app shell.
  // Assert against the mounted application, not that server-rendered copy.
  const app = page.locator(".app-shell");
  const empty = app.locator("#board-staging .argon-empty");
  await expect(empty).toContainText("Drag titles here");
  await empty
    .getByRole("button", { name: "Add to Coming Soon", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Add a show or movie" });
  await expect(dialog.getByLabel("Status", { exact: true })).toHaveValue(
    "staging",
  );
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await page
    .getByRole("button", { name: "Missing Metadata", exact: true })
    .click();
  await expect(empty).toContainText("No search matches");
  await expect(empty).toContainText(
    "No titles in Coming Soon match your current filter.",
  );
  await expect(empty.getByRole("button")).toHaveCount(0);
  await page.getByRole("button", { name: /^All \(/ }).click();
  await page
    .getByRole("searchbox")
    .fill("no-reference-title-matches-this-query");
  await expect(app.locator(".argon-empty strong")).toHaveText(
    Array(5).fill("No search matches"),
  );
  await expect(app.locator(".argon-empty button")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollHeight <= window.innerHeight,
      ),
    )
    .toBe(true);
  await app.getByLabel("Account menu", { exact: true }).click();
  await expect(
    app
      .locator(".ref-account-legal")
      .getByRole("link", { name: "Terms", exact: true }),
  ).toHaveAttribute("href", "/terms");
});

test("Spotlight slash shortcut respects typing, dialogs and layout changes", async ({
  page,
}) => {
  await selectLayout(page, "Spotlight");
  const search = page.getByRole("searchbox", { name: "Search your list" });
  await expect(search).toHaveAttribute("aria-keyshortcuts", "/");
  await expect(page.locator(".ref-astra-filterbar kbd")).toBeVisible();
  await page.getByRole("heading", { name: "Your next good story." }).click();
  await page.keyboard.press("/");
  await expect(search).toBeFocused();
  await page.keyboard.type("part/three");
  await expect(search).toHaveValue("part/three");
  await search.fill("");
  await page.getByRole("button", { name: "+ Add title", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Add a show or movie" });
  await dialog.getByRole("heading").click();
  await page.keyboard.press("/");
  await expect(search).not.toBeFocused();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await selectLayout(page, "Shelves");
  await page.getByRole("heading", { name: "Household", exact: true }).click();
  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox")).not.toBeFocused();
});

test("Shelves keeps household rating labels readable on posters and phone rows", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await selectLayout(page, "Shelves");
  for (const [title, rating] of [
    ["Oppenheimer", "Loved!!"],
    ["Fallout", "Liked"],
    ["The Rings of Power (S2)", "Not for me"],
  ]) {
    const card = page
      .locator(".app-shell .poster-tile")
      .filter({ has: page.getByRole("button", { name: title, exact: true }) });
    await expect(card.locator(".ref-poster-rating")).toHaveText(rating);
  }
  await page.getByRole("button", { name: "Finished 4", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollHeight <= innerHeight),
    )
    .toBe(true);
  await expect(
    page
      .locator(".ref-fable-footer")
      .getByRole("link", { name: "Terms", exact: true }),
  ).toHaveAttribute("href", "/terms");
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .locator(".ref-mobile-status")
    .getByRole("button", { name: /^Finished/ })
    .click();
  const loved = page.locator(".app-shell .poster-tile").filter({
    has: page.getByRole("button", { name: "Oppenheimer", exact: true }),
  });
  await expect(
    loved.locator(".ref-mobile-tags").getByText("Loved!!", { exact: true }),
  ).toBeVisible();
  await expect(loved.locator(".ref-poster-rating")).not.toBeVisible();
  await page
    .locator(".ref-mobile-status")
    .getByRole("button", { name: /^Stopped/ })
    .click();
  const stopped = page.locator(".app-shell .poster-tile").filter({
    has: page.getByRole("button", {
      name: "The Rings of Power (S2)",
      exact: true,
    }),
  });
  await expect(
    stopped
      .locator(".ref-mobile-tags")
      .getByText("Not for me", { exact: true }),
  ).toBeVisible();
});

test("Spotlight list rows match Astra and keep details, actions and hidden-art preferences usable", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await selectLayout(page, "Spotlight", "Light");
  await page.getByRole("button", { name: "List view", exact: true }).click();
  const count = await page.locator(".app-shell .poster-tile").count();
  await page.getByRole("searchbox").fill("Past Lives");
  const row = page.locator(".app-shell .poster-tile");
  await expect(row).toHaveCount(1);
  // Measurements come from the original Astra list, not the old poster renderer.
  await expect(row).toHaveCSS("height", "83px");
  await expect(row.locator(".ref-poster-art")).toHaveCSS("width", "42px");
  await expect(row.locator(".ref-poster-art")).toHaveCSS("height", "58px");
  await expect(row.locator(".ref-poster-trailer")).not.toBeVisible();
  await row.getByRole("button", { name: "Past Lives", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Past Lives", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  for (const width of [900, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(row).toHaveCSS("height", "83px");
    await expect(row.locator(".ref-poster-art")).toHaveCSS(
      "width",
      width === 900 ? "38px" : "35px",
    );
    await expect(row.locator(".ref-poster-genres")).not.toBeVisible();
    const more = row.getByRole("button", {
      name: "More actions for Past Lives",
      exact: true,
    });
    await more.click();
    await expect(
      page.getByRole("combobox", { name: "Move Past Lives", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(more).toBeFocused();
  }
  await page.getByRole("searchbox").fill("Dune: Part Three");
  await expect(row.locator(".ref-poster-release")).toBeVisible();
  await expect(row).toHaveCSS("height", "98px");
  await page.getByRole("searchbox").fill("Past Lives");
  const custom = await (await context.request.get("/api/customization")).json();
  custom.config.cards.posterSize = "hidden";
  await page.route("**/api/customization", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(custom),
    }),
  );
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent("customization:refresh")),
  );
  await expect(row.locator(".ref-poster-art")).toHaveCount(0);
  await expect(
    row.getByRole("button", { name: "Past Lives", exact: true }),
  ).toBeVisible();
  await expect(row.locator(".ref-poster-meta")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Grid view", exact: true }).click();
  await page.getByRole("searchbox").fill("");
  await expect(page.locator(".app-shell .poster-tile")).toHaveCount(count);
});
