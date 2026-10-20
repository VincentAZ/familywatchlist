import { test, expect } from "@playwright/test";
import { login, selectLayout } from "./browser-helpers";
const layouts = ["Classic", "Spotlight", "Shelves", "Board"];

test.beforeEach(async ({ context, page }) => {
  await login(context);
  await context.request.patch("/api/me/appearance", {
    data: { layout: "classic", colorMode: "dark" },
  });
  await page.goto("/board");
  await expect(page.getByRole("searchbox")).toBeVisible();
  await expect(page.locator(".title-card").first()).toBeVisible();
});

test("switch all four without re-fetching titles; filter and assistant draft survive", async ({
  page,
}) => {
  let reads = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/titles" && r.method() === "GET")
      reads++;
  });
  await page.getByRole("button", { name: "Open assistant" }).click();
  const draft = page.getByPlaceholder("Ask about shows, or say “add …”");
  await draft.fill("Keep this draft while browsing.");
  // Close the assistant through its own header; reopening after a switch retains state.
  await page.locator("div.fixed.right-0.top-0 header button").last().click();
  await page.getByRole("searchbox").fill("Past Lives");
  for (const layout of layouts) {
    await selectLayout(page, layout);
    await expect(page.getByRole("searchbox")).toHaveValue("Past Lives");
    await expect(page.locator(".title-card,.poster-tile")).toHaveCount(1);
  }
  await page.getByRole("button", { name: "Open assistant" }).click();
  await expect(
    page.getByPlaceholder("Ask about shows, or say “add …”"),
  ).toHaveValue("Keep this draft while browsing.");
  expect(reads).toBe(0);
});

test("selector cancel, failed save retry, keyboard focus and independent color", async ({
  page,
}) => {
  const opener = page.getByRole("button", { name: /^▦ Layout$/ });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Make yourself at home" });
  await dialog.getByRole("radio", { name: /Spotlight/ }).check();
  await dialog.getByRole("radio", { name: "Light", exact: true }).check();
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
  await expect(opener).toBeFocused();
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-layout",
    "classic",
  );
  await page.route("**/api/me/appearance", async (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "Fixture failure" }),
        })
      : route.continue(),
  );
  await opener.click();
  await dialog.getByRole("radio", { name: /Shelves/ }).check();
  await dialog.getByRole("radio", { name: "Light", exact: true }).check();
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Fixture failure");
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-layout",
    "classic",
  );
  await page.unroute("**/api/me/appearance");
  await dialog.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-layout",
    "shelves",
  );
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-tone",
    "light",
  );
  const color = await page
    .locator(".ref-collection-heading h2")
    .first()
    .evaluate((el) => getComputedStyle(el).color);
  expect(color).toBe("rgb(23, 24, 28)");
  await page.reload();
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-layout",
    "shelves",
  );
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-tone",
    "light",
  );
});

for (const layout of layouts)
  test(`${layout}: real add, edit, notes, move, rate, reorder, delete and trailer`, async ({
    page,
    context,
  }) => {
    await selectLayout(page, layout);
    const title = `UX ${layout} fixture`;
    await page
      .getByRole("button", { name: "+ Add title", exact: true })
      .click();
    let dialog = page.getByRole("dialog", { name: "Add a show or movie" });
    await dialog.locator("input[required]").fill(title);
    await dialog.getByRole("button", { name: /Add to list/ }).click();
    await expect(dialog).not.toBeVisible();
    await page.getByRole("searchbox").fill(title);
    const card = page.locator(".title-card,.poster-tile");
    await expect(card).toHaveCount(1);
    if (layout === "Classic" || layout === "Board")
      await card.getByRole("button", { name: title, exact: true }).click();
    else {
      await card.getByRole("button", { name: title, exact: true }).click();
      await page
        .getByRole("dialog", { name: title, exact: true })
        .getByRole("button", { name: "✏️ Edit details", exact: true })
        .click();
    }
    dialog = page.getByRole("dialog", { name: "Edit title", exact: true });
    await dialog
      .locator("textarea")
      .last()
      .fill("Saved from " + layout);
    await dialog.getByRole("button", { name: /Save/ }).click();
    await expect(dialog).not.toBeVisible();
    const details = page.getByRole("dialog", { name: title, exact: true });
    if (await details.isVisible())
      await details.getByRole("button", { name: "Close", exact: true }).click();
    const listing = await (await context.request.get("/api/titles")).json();
    const row = listing.titles.find((t: any) => t.title === title);
    expect(row.notes).toBe("Saved from " + layout);
    if (layout === "Classic") {
      await card.getByRole("button", { name: `Actions for ${title}` }).click();
      await card.getByRole("button", { name: "Finished", exact: true }).click();
    } else {
      if (layout === "Spotlight" || layout === "Shelves")
        await card
          .getByRole("button", { name: `More actions for ${title}` })
          .click();
      await card
        .getByRole("combobox", { name: `Move ${title}`, exact: true })
        .selectOption("finished");
    }
    const prompt = page.getByRole("dialog", { name: "Moved to Finished" });
    await prompt.getByRole("button", { name: /Loved/ }).click();
    await expect(prompt).not.toBeVisible();
    const saved = await (await context.request.get("/api/titles")).json();
    expect(saved.titles.find((t: any) => t.id === row.id).rating).toBe("loved");
    // Explicit ordering is available through each renderer's shared actions.
    await page.getByRole("searchbox").fill("");
    if (layout === "Classic") {
      const item = page.locator(".title-card").filter({
        has: page.getByRole("button", { name: title, exact: true }),
      });
      await item.getByRole("button", { name: `Actions for ${title}` }).click();
      await item
        .getByRole("button", { name: "↓ Move down", exact: true })
        .click();
    } else {
      if (layout === "Spotlight" || layout === "Shelves")
        await page
          .getByRole("button", { name: `More actions for ${title}` })
          .click();
      await page
        .getByRole("button", { name: `Move ${title} down`, exact: true })
        .click();
    }
    await page.getByRole("searchbox").fill(title);
    const item = page.locator(".title-card,.poster-tile");
    if (layout === "Classic")
      await item.getByRole("button", { name: `Actions for ${title}` }).click();
    else if (layout !== "Board") {
      await item.getByRole("button", { name: title, exact: true }).click();
      await page
        .getByRole("dialog", { name: title, exact: true })
        .getByRole("button", { name: `Actions for ${title}` })
        .click();
    }
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("button", {
        name: layout === "Board" ? `Delete ${title}` : "🗑 Delete",
        exact: true,
      })
      .click();
    await expect(page.locator(".title-card,.poster-tile")).toHaveCount(0);
    await page.getByRole("searchbox").fill("Past Lives");
    await page
      .getByRole("button", { name: "Watch Past Lives trailer", exact: true })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Past Lives · Trailer" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
  });

for (const viewport of [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 1000 },
])
  for (const mode of ["Light", "Dark"])
    test(`${viewport.width}px ${mode}: all layouts fit and remain usable`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      for (const layout of layouts) {
        await selectLayout(page, layout, mode);
        await expect(page.getByRole("searchbox")).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        if (layout === "Board") {
          const overflow = await page
            .locator(
              ".argon-actions button,.argon-actions select,.argon-ratings button",
            )
            .evaluateAll((controls) =>
              controls
                .filter((el) => {
                  if (!el.getClientRects().length) return false;
                  const card = el
                      .closest(".argon-card")!
                      .getBoundingClientRect(),
                    rect = el.getBoundingClientRect();
                  return (
                    rect.right > card.right + 1 || rect.left < card.left - 1
                  );
                })
                .map((el) => el.getAttribute("aria-label") || el.textContent),
            );
          expect(overflow).toEqual([]);
        }
        if (layout === "Board" && viewport.width < 768) {
          await expect(
            page.getByRole("tablist", { name: "Watchlist stages" }),
          ).toBeVisible();
          await page.getByRole("tab", { name: /Ready to Watch/ }).click();
          await expect(page.locator("#board-ready")).toBeVisible();
          await expect(page.locator("#board-staging")).not.toBeVisible();
        }
        await page.screenshot({
          path: `docs/audit/screenshots/${layout.toLowerCase()}-${mode.toLowerCase()}-${viewport.width}.png`,
        });
      }
    });

test("switch while a real mutation is pending; no aborted save or duplicate metadata request", async ({
  page,
  context,
}) => {
  await selectLayout(page, "Shelves");
  await page.getByRole("searchbox").fill("Past Lives");
  let release!: () => void, started!: () => void;
  const gate = new Promise<void>((r) => (release = r)),
    sent = new Promise<void>((r) => (started = r));
  await page.route("**/api/titles/visual-t5", async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    const saved = await route.fetch();
    started();
    await gate;
    await route.fulfill({ response: saved });
  });
  let reads = 0,
    enrichments = 0;
  page.on("request", (r) => {
    const p = new URL(r.url()).pathname;
    if (p === "/api/titles" && r.method() === "GET") reads++;
    if (p.endsWith("/enrich")) enrichments++;
  });
  await page
    .getByRole("button", { name: "More actions for Past Lives" })
    .click();
  await page
    .getByRole("combobox", { name: "Move Past Lives", exact: true })
    .selectOption("watching");
  await sent;
  await expect(page.locator(".poster-tile")).toHaveAttribute(
    "aria-busy",
    "true",
  );
  await selectLayout(page, "Spotlight");
  await selectLayout(page, "Board");
  release();
  await expect(page.locator(".title-card")).toHaveAttribute(
    "aria-busy",
    "false",
  );
  expect(reads).toBe(0);
  expect(enrichments).toBe(0);
  expect(
    (await (await context.request.get("/api/titles")).json()).titles.find(
      (t: any) => t.id === "visual-t5",
    ).status,
  ).toBe("watching");
  await context.request.patch("/api/titles/visual-t5", {
    data: { status: "ready" },
  });
});

for (const layout of layouts)
  test(`${layout}: failed deletion stays visible; season controls and readiness use the shared server rules`, async ({
    page,
    context,
  }) => {
    await selectLayout(page, layout);
    await page.getByRole("searchbox").fill("Past Lives");
    await page.route("**/api/titles/visual-t5", (route) =>
      route.request().method() === "DELETE"
        ? route.abort("failed")
        : route.continue(),
    );
    let card = page.locator(".title-card,.poster-tile");
    if (layout === "Spotlight" || layout === "Shelves") {
      await card
        .getByRole("button", { name: "Past Lives", exact: true })
        .click();
      card = page.getByRole("dialog", { name: "Past Lives", exact: true });
    }
    if (layout !== "Board")
      await card
        .getByRole("button", { name: "Actions for Past Lives" })
        .click();
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("button", {
        name: layout === "Board" ? "Delete Past Lives" : "🗑 Delete",
        exact: true,
      })
      .click();
    await expect(page.locator(".app-shell").getByRole("alert")).toBeVisible();
    await expect(
      page.locator(".title-card,.poster-tile").first(),
    ).toBeVisible();
    const details = page.getByRole("dialog", {
      name: "Past Lives",
      exact: true,
    });
    if (await details.isVisible())
      await details.getByRole("button", { name: "Close", exact: true }).click();
    await page.unroute("**/api/titles/visual-t5");
    await page.getByRole("searchbox").fill("Severance");
    card = page.locator(".title-card,.poster-tile");
    if (layout === "Board") {
      await card
        .getByRole("button", {
          name: "Show Severance (S2) details",
          exact: true,
        })
        .click();
      card = page.getByRole("dialog", { name: "Severance (S2)", exact: true });
    }
    if (layout === "Spotlight" || layout === "Shelves") {
      await card
        .getByRole("button", { name: "Severance (S2)", exact: true })
        .click();
      card = page.getByRole("dialog", { name: "Severance (S2)", exact: true });
    }
    await card.getByRole("button", { name: /^S2:/ }).click();
    if (layout === "Board")
      card = page.getByRole("dialog", { name: "Severance (S2)", exact: true });
    await card
      .getByRole("combobox", { name: "When Severance (S2) counts as ready" })
      .selectOption("first_episode");
    await expect(
      card.getByRole("combobox", {
        name: "When Severance (S2) counts as ready",
      }),
    ).toBeEnabled();
    await card.getByRole("button", { name: "Finished", exact: true }).click();
    const prompt = page.getByRole("dialog", { name: "Moved to Season 2" });
    await prompt.getByRole("button", { name: /Liked/ }).click();
    await expect(prompt).not.toBeVisible();
    const saved = (
      await (await context.request.get("/api/titles")).json()
    ).titles.find((t: any) => t.id === "visual-t4");
    expect(saved.seasons.find((s: any) => s.seasonNumber === 2).rating).toBe(
      "liked",
    );
    expect(saved.readyWhenOverride).toBe("first_episode");
    await context.request.patch("/api/titles/visual-t4/seasons/2", {
      data: { status: "ready", rating: null },
    });
    await context.request.patch("/api/titles/visual-t4", {
      data: { readyWhenOverride: null },
    });
  });

test("household customization, widget snapshot and empty collection work across layouts", async ({
  page,
  context,
}) => {
  const original = await (
    await context.request.get("/api/customization")
  ).json();
  const custom = structuredClone(original);
  custom.config.columns.staging.hidden = true;
  custom.config.columns.ready.label = "Movie night";
  custom.config.columnOrder = [
    "ready",
    "watching",
    "finished",
    "dropped",
    "staging",
  ];
  custom.config.cards.posterSize = "hidden";
  custom.config.theme.font = "mono";
  custom.config.theme.density = "compact";
  custom.config.widgets = [
    {
      id: "fixture-count",
      title: "Fixture collection count",
      height: 120,
      html: '<p id="count">Waiting</p><script>addEventListener("message",e=>{if(e.data.type==="watchlist:data")document.getElementById("count").textContent=String(e.data.titles.length)})</script>',
    },
  ];
  await page.route("**/api/customization", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(custom),
    }),
  );
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent("customization:refresh")),
  );
  await expect(
    page
      .frameLocator('iframe[title="Fixture collection count"]')
      .locator("#count"),
  ).toHaveText("18");
  let reads = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/titles" && r.method() === "GET")
      reads++;
  });
  for (const layout of layouts) {
    await selectLayout(page, layout, "Light");
    await expect(page.locator("#board-staging")).toHaveCount(0);
    await expect(page.locator("#board-ready")).toHaveAttribute(
      "aria-label",
      "Movie night",
    );
    expect(
      await page.locator(".title-card img,.poster-art,.feature-art").count(),
    ).toBe(0);
    expect(
      await page
        .locator(".app-shell")
        .evaluate((el) => getComputedStyle(el).fontFamily),
    ).not.toContain("mono");
  }
  expect(reads).toBe(0);
  await page.route("**/api/titles", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({
          contentType: "application/json",
          body: JSON.stringify({ titles: [] }),
        })
      : route.continue(),
  );
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent("watchlist:refresh")),
  );
  await expect(
    page
      .frameLocator('iframe[title="Fixture collection count"]')
      .locator("#count"),
  ).toHaveText("0");
  for (const layout of layouts) {
    await selectLayout(page, layout);
    await expect(page.locator(".title-card,.poster-tile")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "+ Add title", exact: true }),
    ).toBeEnabled();
  }
});

test("System follows device colors live while explicit Dark stays fixed", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await selectLayout(page, "Board", "System");
  const shell = page.locator(".app-shell");
  const viewport = page.locator("html");
  await expect(viewport).toHaveCSS("color-scheme", "light");
  await expect(shell).toHaveCSS("background-color", "rgb(248, 245, 239)");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(shell).toHaveCSS("background-color", "rgb(11, 13, 19)");
  await expect(shell).toHaveAttribute("data-tone", "dark");
  await expect(viewport).toHaveCSS("color-scheme", "dark");
  await page.reload();
  await expect(shell).toHaveAttribute("data-color-mode", "system");
  await selectLayout(page, "Board", "Dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(shell).toHaveCSS("background-color", "rgb(11, 13, 19)");
  await expect(
    page.getByRole("button", { name: "+ Add title", exact: true }),
  ).toHaveCSS("background-color", "oklch(0.769 0.188 70.08)");
  await expect(viewport).toHaveCSS("color-scheme", "dark");
  for (const layout of ["Spotlight", "Shelves"]) {
    await selectLayout(page, layout, "Light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(viewport).toHaveCSS("color-scheme", "light");
    await page.reload();
    await expect(viewport).toHaveCSS("color-scheme", "light");
  }
  // Leaving the signed-in shell restores the public page's own appearance.
  await page.goto("/privacy");
  await expect(page.locator(".app-shell")).toHaveCount(0);
  await expect(viewport).toHaveCSS("color-scheme", "dark");
});

test("broken poster repair is deduplicated across layout switches; disabled Go fetch explains the limitation and a fixture sweep completes", async ({
  page,
}) => {
  let repairs = 0;
  const repairBodies: any[] = [];
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/titles/visual-t5/enrich") {
      repairs++;
      repairBodies.push(r.postDataJSON());
    }
  });
  await page.route("**/example-posters/t5.jpg", (route) =>
    route.abort("failed"),
  );
  await page.getByRole("searchbox").fill("Past Lives");
  await selectLayout(page, "Shelves");
  await expect(page.locator(".poster-tile img")).toHaveCount(0);
  await expect(page.locator(".poster-letter-initials")).toHaveText("PL");
  await selectLayout(page, "Spotlight");
  await expect(page.locator(".poster-editorial-fallback > span")).toHaveText(
    "PL",
  );
  await selectLayout(page, "Board");
  await expect(page.locator(".poster-cinema-center strong")).toHaveText("PL");
  await expect(page.locator(".poster-cinema-fallback")).toHaveCSS(
    "width",
    "96px",
  );
  await expect(page.locator(".poster-cinema-fallback")).toHaveCSS(
    "height",
    "144px",
  );
  await page.screenshot({
    path: "docs/audit/screenshots/board-missing-art.png",
  });
  expect(repairs).toBeLessThanOrEqual(1);
  const automaticRepairs = repairs;
  await page
    .getByRole("button", { name: "Fetch artwork for Past Lives", exact: true })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Metadata lookup isn't configured" }),
  ).toBeVisible();
  expect(repairs).toBe(automaticRepairs + 1);
  expect(repairBodies.at(-1)).toEqual({ checkPoster: true });
  await selectLayout(page, "Classic");
  await page
    .getByRole("button", { name: /Go fetch/ })
    .first()
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: /Metadata fetching is off/ }),
  ).toBeVisible();
  const offsets: number[] = [];
  await page.route("**/api/titles/enrich", (route) => {
    const offset = route.request().postDataJSON().offset;
    offsets.push(offset);
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        processed: offset === 0 ? 12 : 18,
        total: 18,
        nextOffset: offset === 0 ? 12 : null,
        updated: 0,
        found: {},
        misses: [],
      }),
    });
  });
  await page
    .getByRole("button", { name: /Go fetch/ })
    .first()
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: /Nothing new/ }),
  ).toBeVisible();
  expect(offsets).toEqual([0, 12]);
});

test("assistant action refresh reaches every renderer even when a later streamed step fails", async ({
  page,
  context,
}) => {
  let action = 0;
  await page.route("**/api/chat", async (route) => {
    action++;
    await context.request.patch("/api/titles/visual-t5", {
      data: { notes: `Assistant fixture update ${action}` },
    });
    const frames = [
      { type: "action", text: "Updated the fixture note", mutated: true },
      { type: "error", message: "Fixture stream interrupted after the update" },
      { type: "done" },
    ];
    await route.fulfill({
      contentType: "text/event-stream",
      body: frames.map((e) => "data: " + JSON.stringify(e) + "\n\n").join(""),
    });
  });
  for (const layout of layouts) {
    await selectLayout(page, layout);
    await page.getByRole("searchbox").fill("Past Lives");
    await page.getByRole("button", { name: "Open assistant" }).click();
    await page
      .getByPlaceholder("Ask about shows, or say “add …”")
      .fill("Fixture action");
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await expect(
      page.getByPlaceholder("Ask about shows, or say “add …”"),
    ).toBeEnabled();
    await expect(
      page.getByText("Fixture stream interrupted after the update").last(),
    ).toBeVisible();
    await page.locator("div.fixed.right-0.top-0 header button").last().click();
    await page
      .getByRole("searchbox")
      .fill(`Assistant fixture update ${action}`);
    await expect(page.locator(".title-card,.poster-tile")).toHaveCount(1);
  }
  await context.request.patch("/api/titles/visual-t5", { data: { notes: "" } });
});

test("selector contains all eight loaded screenshots and Settings opens the same personal display chooser", async ({
  page,
  context,
}) => {
  for (const layout of layouts)
    for (const mode of ["light", "dark"]) {
      const preview = await context.request.get(
        `/layouts/${layout.toLowerCase()}-${mode}.jpg`,
      );
      expect(preview.status()).toBe(200);
      expect(preview.headers()["content-type"]).toContain("image/jpeg");
    }
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Your display" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Choose layout & appearance" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Make yourself at home" });
  await expect
    .poll(() =>
      dialog
        .locator("img")
        .evaluateAll((imgs) =>
          imgs.every((img) => (img as HTMLImageElement).naturalWidth === 1440),
        ),
    )
    .toBe(true);
  await expect(
    dialog.getByRole("heading", { name: "Make yourself at home" }),
  ).toBeInViewport();
  await page.screenshot({
    path: "docs/audit/screenshots/layout-selector-desktop.png",
  });
  await dialog.getByRole("radio", { name: "Light", exact: true }).check();
  await expect
    .poll(() =>
      dialog
        .locator("img")
        .evaluateAll((imgs) =>
          imgs.every(
            (img) =>
              (img as HTMLImageElement).complete &&
              (img as HTMLImageElement).naturalWidth === 1440,
          ),
        ),
    )
    .toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "docs/audit/screenshots/layout-selector-phone.png",
  });
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
});

test("Argon Board exposes notes and direct controls, and column add presets its stage", async ({
  page,
  context,
}) => {
  await selectLayout(page, "Board");
  const footer = page.getByRole("navigation", { name: "Watchlist footer" });
  await expect(footer.getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", "/terms");
  await expect(footer.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  await expect(footer.getByRole("link", { name: "Household Settings" })).toHaveAttribute("href", "/settings");
  await expect(footer.getByRole("link", { name: "Plans & Pricing" })).toHaveCount(0);
  const card = page.locator("article").filter({
    has: page.getByRole("button", { name: "Severance (S2)", exact: true }),
  });
  await expect(card.locator("blockquote")).toBeVisible();
  await expect(
    card.getByRole("button", { name: "Edit Severance (S2)", exact: true }),
  ).toBeVisible();
  await expect(
    card.getByRole("button", { name: "Delete Severance (S2)", exact: true }),
  ).toBeVisible();
  await expect(
    card.getByRole("combobox", { name: "Move Severance (S2)", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Add title to Watching", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Add a show or movie" });
  await expect(dialog.getByLabel("Status", { exact: true })).toHaveValue(
    "watching",
  );
  await dialog.locator("input[required]").fill("Argon stage add fixture");
  await dialog.getByRole("button", { name: /Add to list/ }).click();
  await expect(dialog).not.toBeVisible();
  const rows = (await (await context.request.get("/api/titles")).json()).titles;
  const saved = rows.find((t: any) => t.title === "Argon stage add fixture");
  expect(saved.status).toBe("watching");
  await context.request.delete(`/api/titles/${saved.id}`);
  await selectLayout(page, "Classic");
  await expect(page.locator(".classic-layout")).toBeVisible();
  await expect(page.locator(".argon-board")).toHaveCount(0);
  await expect(
    page
      .locator("article")
      .filter({
        has: page.getByRole("button", { name: "Severance (S2)", exact: true }),
      })
      .locator("blockquote"),
  ).toHaveCount(0);
});
