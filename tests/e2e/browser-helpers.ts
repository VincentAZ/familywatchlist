import { expect, type BrowserContext, type Page } from "@playwright/test";
export async function login(
  context: BrowserContext,
  email = "visual@example.test",
) {
  const health = await context.request.get("/api/health");
  const flags = await health.json();
  expect(flags.db).toBe("up");
  for (const key of [
    "assistant",
    "imdb",
    "tmdb",
    "inviteEmail",
    "billing",
    "billingWebhook",
    "adsense",
  ])
    expect(flags[key]).toBe(false);
  const csrf = await (await context.request.get("/api/auth/csrf")).json();
  await context.request.post("/api/auth/callback/credentials", {
    form: {
      csrfToken: csrf.csrfToken,
      email,
      password: "fixture-only-password",
      callbackUrl: "http://127.0.0.1:3199/board",
    },
  });
  expect(
    (await (await context.request.get("/api/auth/session")).json()).user.email,
  ).toBe(email);
  // Every browser resource stays on loopback. Trailer frames are fulfilled locally.
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === "127.0.0.1" && url.port === "3199")
      await route.continue();
    else if (url.hostname === "www.youtube-nocookie.com")
      await route.fulfill({
        contentType: "text/html",
        body: "<!doctype html><html><body style='background:#101010;color:white'>Trailer fixture</body></html>",
      });
    else await route.abort();
  });
}
export async function selectLayout(page: Page, layout: string, mode?: string) {
  await page
    .getByRole("button", {
      name: /^(?:▦ Layout|Layout from mobile navigation)$/,
    })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: "Make yourself at home" });
  await dialog.getByRole("radio", { name: new RegExp(layout, "i") }).check();
  if (mode)
    await dialog.getByRole("radio", { name: mode, exact: true }).check();
  await dialog.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator(".app-shell")).toHaveAttribute(
    "data-layout",
    layout.toLowerCase(),
  );
}
