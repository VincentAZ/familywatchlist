import { test, expect } from "@playwright/test";
import { login, selectLayout } from "./browser-helpers";

test.beforeEach(async ({ context, page }) => {
  await login(context);
  await context.request.patch("/api/me/appearance", {
    data: { layout: "board", colorMode: "dark" },
  });
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto("/board");
  await expect(page.locator(".argon-card")).toHaveCount(18);
});

test("Argon alternate views retain stage grouping, feature, filters and requests", async ({
  page,
}) => {
  let reads = 0;
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/api/titles" && r.method() === "GET")
      reads++;
  });
  await page.getByRole("button", { name: "Poster Wall", exact: true }).click();
  await expect(page.locator(".argon-wall > section")).toHaveCount(5);
  await expect(page.locator(".argon-wall-card")).toHaveCount(18);
  await page
    .getByRole("region", { name: "Coming Soon", exact: true })
    .getByRole("button", { name: "Add to Coming Soon", exact: true })
    .click();
  const add = page.getByRole("dialog", {
    name: "Add a show or movie",
    exact: true,
  });
  await expect(
    add
      .locator("select")
      .filter({ has: page.locator('option[value="staging"]') }),
  ).toHaveValue("staging");
  await page.keyboard.press("Escape");
  await page
    .getByRole("button", { name: "Stage Shelves", exact: true })
    .click();
  await expect(page.locator(".argon-household-spotlight")).toContainText(
    "Andor (S2)",
  );
  await expect(page.locator(".argon-focus .argon-card")).toHaveCount(7);
  await page
    .locator(".argon-focus")
    .getByRole("button", { name: "Finished 4", exact: true })
    .click();
  await expect(page.locator(".argon-focus .argon-card")).toHaveCount(4);
  await selectLayout(page, "Shelves");
  await selectLayout(page, "Board");
  await expect(
    page
      .locator(".argon-focus")
      .getByRole("button", { name: "Finished 4", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Compact List", exact: true }).click();
  await expect(page.locator(".argon-table-stage")).toHaveCount(5);
  await expect(page.locator(".argon-table-row")).toHaveCount(18);
  await page.getByRole("searchbox").fill("Past Lives");
  await expect(page.locator(".argon-table-row")).toHaveCount(1);
  await page.getByRole("button", { name: "Past Lives", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Past Lives", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  expect(reads).toBe(0);
});

test("Argon alternate moves and ratings retain failed operations for retry", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Poster Wall", exact: true }).click();
  await page.getByRole("searchbox").fill("Past Lives");
  let mutations = 0;
  await page.route("**/api/titles/*", async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    mutations++;
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({ error: "Fixture rejected change" }),
    });
  });
  await page
    .getByRole("combobox", { name: "Move Past Lives", exact: true })
    .selectOption("watching");
  await expect(page.locator(".app-shell").getByRole("alert")).toContainText(
    "Fixture rejected change",
  );
  await expect(
    page.getByRole("combobox", { name: "Move Past Lives", exact: true }),
  ).toHaveValue("ready");
  await page.getByRole("searchbox").fill("Free Solo");
  await page.getByRole("button", { name: "Compact List", exact: true }).click();
  const rating = page.getByRole("button", {
    name: "Liked for Free Solo",
    exact: true,
  });
  await rating.click();
  await expect(page.locator(".app-shell").getByRole("alert")).toContainText(
    "Fixture rejected change",
  );
  await expect(
    page.getByRole("button", { name: "Loved!! for Free Solo", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(rating).toBeEnabled();
  expect(mutations).toBe(2);
});

test("Argon alternate views fit phone, tablet and desktop in both appearances", async ({
  page,
}) => {
  for (const tone of ["Light", "Dark"] as const) {
    await selectLayout(page, "Board", tone);
    for (const width of [390, 900, 1600]) {
      await page.setViewportSize({ width, height: 1000 });
      for (const [name, selector] of [
        ["Poster Wall", ".argon-wall"],
        ["Stage Shelves", ".argon-focus"],
        ["Compact List", ".argon-table"],
      ] as const) {
        await page.getByRole("button", { name, exact: true }).click();
        await expect(page.locator(selector)).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: `docs/audit/screenshots/argon-${name.toLowerCase().replaceAll(" ", "-")}-${tone.toLowerCase()}-${width}.png`,
        });
      }
    }
  }
});

test("Argon alternate views respect hidden stages and artwork preferences", async ({
  page,
  context,
}) => {
  const custom = await (await context.request.get("/api/customization")).json();
  custom.config.columns.ready.hidden = true;
  custom.config.cards.posterSize = "hidden";
  custom.config.cards.showGenres = false;
  await page.route("**/api/customization", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(custom),
    }),
  );
  await page.evaluate(() =>
    window.dispatchEvent(new CustomEvent("customization:refresh")),
  );
  for (const name of ["Poster Wall", "Stage Shelves", "Compact List"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.locator(".argon-alternate")).toBeVisible();
    await expect(page.locator(".argon-view-art")).toHaveCount(0);
    await expect(
      page
        .locator(".argon-alternate")
        .getByRole("heading", { name: "Ready to Watch", exact: true }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test("Argon phone filters wrap and all four view choices remain in one group", async ({
  page,
  context,
}) => {
  const body = await (await context.request.get("/api/titles")).json();
  const names = ["Vincent", "Elena", "Marcus", "Maya"];
  await page.route("**/api/titles", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        ...body,
        titles: body.titles.map((t: object, i: number) => ({
          ...t,
          addedByName: names[i % names.length],
        })),
      }),
    }),
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "+Maya", exact: true }),
  ).toBeVisible();
  const filters = page.locator(".app-shell .ref-quick-filters");
  const filterGeometry = await filters.evaluate((e) => ({
    width: e.clientWidth,
    contentWidth: e.scrollWidth,
    tops: [...e.querySelectorAll("button")].map(
      (b) => b.getBoundingClientRect().top,
    ),
  }));
  expect(filterGeometry.contentWidth).toBeLessThanOrEqual(filterGeometry.width);
  expect(new Set(filterGeometry.tops).size).toBeGreaterThan(1);
  const views = page.locator(".app-shell .ref-board-views");
  const rects = await views.locator("button").evaluateAll((buttons) =>
    buttons.map((b) => {
      const r = b.getBoundingClientRect();
      return { left: r.left, right: r.right, center: r.y + r.height / 2 };
    }),
  );
  expect(rects).toHaveLength(4);
  for (let i = 1; i < rects.length; i++) {
    expect(rects[i].left).toBeGreaterThanOrEqual(rects[i - 1].right);
    expect(rects[i].center).toBeCloseTo(rects[0].center, 1);
  }
  await page.getByRole("button", { name: "Compact List", exact: true }).click();
  await expect(page.locator(".argon-table-row")).toHaveCount(18);
  const summary = page.locator(".argon-table-summary").first();
  const textAndActions = await summary.evaluate((e) => ({
    width: e.getBoundingClientRect().width,
    bottom: e.getBoundingClientRect().bottom,
    actionsTop: e.nextElementSibling!.getBoundingClientRect().top,
  }));
  expect(textAndActions.width).toBeGreaterThan(240);
  expect(textAndActions.actionsTop).toBeGreaterThanOrEqual(textAndActions.bottom);
});
