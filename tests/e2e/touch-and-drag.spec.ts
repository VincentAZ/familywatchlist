import { test, expect } from "@playwright/test";
import { login, selectLayout } from "./browser-helpers";

for (const layout of ["Classic", "Spotlight", "Shelves", "Board"])
  test(`${layout}: desktop dragging resolves filtered anchors against the full column`, async ({
    context,
    page,
  }) => {
    // Keep both cards visible: dragTo scrolling its target after mouse-down
    // interrupts Chromium's native drag before a dragstart can be emitted.
    await page.setViewportSize({ width: 1440, height: 1000 });
    await login(context);
    const created: Array<{ id: string; title: string }> = [];
    try {
      for (const [i, title] of [
        "Order visible A",
        "Order hidden B",
        "Order visible C",
      ].entries()) {
        const response = await context.request.post("/api/titles", {
          data: { title, type: "movie", status: "ready" },
        });
        const t = (await response.json()).title;
        created.push(t);
        await context.request.patch("/api/titles/" + t.id, {
          data: { sortOrder: 90000000000000 - i * 1024 },
        });
      }
      await page.goto("/board");
      await page.getByRole("searchbox").waitFor();
      await selectLayout(page, layout);
      const guide = page.getByRole("button", { name: "Got it, hide guide" });
      if (await guide.isVisible()) await guide.click();
      await page.getByRole("searchbox").fill("Order visible");
      const a = page
        .locator("article")
        .filter({
          has: page.getByRole("button", {
            name: "Order visible A",
            exact: true,
          }),
        });
      const c = page
        .locator("article")
        .filter({
          has: page.getByRole("button", {
            name: "Order visible C",
            exact: true,
          }),
        });
      const box = await c.boundingBox();
      await a.dragTo(c, {
        sourcePosition: { x: 4, y: 4 },
        targetPosition: { x: box!.width / 2, y: box!.height - 4 },
      });
      await expect
        .poll(async () => {
          const titles = (
            await (await context.request.get("/api/titles")).json()
          ).titles;
          return titles
            .filter((t: any) => created.some((v) => v.id === t.id))
            .sort((a: any, b: any) => b.sortOrder - a.sortOrder)
            .map((t: any) => t.title);
        })
        .toEqual(["Order hidden B", "Order visible C", "Order visible A"]);
      await page.getByRole("searchbox").fill("Order visible A");
      await a.dragTo(page.locator("#board-watching"), { sourcePosition: { x: 4, y: 4 } });
      await expect
        .poll(
          async () =>
            (
              await (await context.request.get("/api/titles")).json()
            ).titles.find((t: any) => t.id === created[0].id).status,
        )
        .toBe("watching");
    } finally {
      for (const t of created)
        await context.request.delete("/api/titles/" + t.id);
    }
  });

test("touch controls, selector keyboard loop, and Board stage arrows", async ({
  browser,
}) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:3199",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    await login(context);
    await context.request.patch("/api/me/appearance", {
      data: { layout: "classic", colorMode: "light" },
    });
    const page = await context.newPage();
    await page.goto("/board");
    await page.getByRole("button", { name: /^▦ Layout$/ }).tap();
    const dialog = page.getByRole("dialog", { name: "Make yourself at home" });
    await dialog.getByRole("radio", { name: /Classic/ }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(
      dialog.getByRole("radio", { name: /Spotlight/ }),
    ).toBeChecked();
    await dialog.getByRole("button", { name: "Apply", exact: true }).focus();
    await page.keyboard.press("Tab");
    await expect(
      dialog.getByRole("button", { name: "Close", exact: true }),
    ).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(
      dialog.getByRole("button", { name: "Apply", exact: true }),
    ).toBeFocused();
    await dialog.getByRole("radio", { name: /Shelves/ }).tap();
    await dialog.getByRole("button", { name: "Apply", exact: true }).tap();
    await expect(dialog).not.toBeVisible();
    await page.getByRole("searchbox").fill("Past Lives");
    await page.getByRole("button", { name: "Past Lives", exact: true }).tap();
    const details = page.getByRole("dialog", {
      name: "Past Lives",
      exact: true,
    });
    await expect(details).toBeVisible();
    await details.getByRole("button", { name: "Actions for Past Lives" }).tap();
    await expect(
      details.getByRole("button", { name: "🗑 Delete", exact: true }),
    ).toBeVisible();
    await details
      .getByRole("button", { name: "▶️ Watch trailer", exact: true })
      .tap();
    await page
      .getByRole("dialog", { name: "Past Lives · Trailer" })
      .getByRole("button", { name: "Close", exact: true })
      .tap();
    await details.getByRole("button", { name: "Close", exact: true }).tap();
    await page.getByRole("searchbox").fill("");
    await selectLayout(page, "Board");
    const first = page.getByRole("tab", { name: /Coming Soon/ });
    await first.focus();
    await page.keyboard.press("ArrowRight");
    await expect(
      page.getByRole("tab", { name: /Ready to Watch/ }),
    ).toBeFocused();
    await expect(page.locator("#board-ready")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: "docs/audit/screenshots/board-light-touch-390.png",
    });
  } finally {
    await context.close();
  }
});
