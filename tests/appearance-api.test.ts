// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
import { appearancePatchSchema, readAppearance } from "@/lib/appearance";
const mocks = vi.hoisted(() => ({ session: vi.fn(), update: vi.fn() }));
vi.mock("@/lib/session", () => ({
  getSessionUser: mocks.session,
  unauthorized: () => Response.json({}, { status: 401 }),
}));
vi.mock("@/lib/repo", () => ({ updateAppearance: mocks.update }));
import { GET, PATCH } from "@/app/api/me/appearance/route";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue({
    id: "member-a",
    appearance: { layout: "classic", colorMode: "system" },
  });
});
it("defaults invalid legacy data and validates partial choices", () => {
  expect(readAppearance({})).toEqual({
    layout: "classic",
    colorMode: "system",
  });
  expect(appearancePatchSchema.safeParse({ layout: "shelves" }).success).toBe(
    true,
  );
  expect(appearancePatchSchema.safeParse({ layout: "fake" }).success).toBe(
    false,
  );
  expect(appearancePatchSchema.safeParse({}).success).toBe(false);
  expect(readAppearance({ color_mode: "household" }).colorMode).toBe("system");
  expect(appearancePatchSchema.parse({ colorMode: "household" })).toEqual({
    colorMode: "system",
  });
  expect(appearancePatchSchema.parse({ colorMode: "system" })).toEqual({
    colorMode: "system",
  });
});
it("cannot patch someone else's account or a household", async () => {
  for (const extra of [{ userId: "member-b" }, { householdId: "home" }]) {
    const result = await PATCH(
      new Request("http://fixture.test/api/me/appearance", {
        method: "PATCH",
        body: JSON.stringify({ layout: "board", ...extra }),
      }),
    );
    expect(result.status).toBe(400);
  }
  expect(mocks.update).not.toHaveBeenCalled();
});
it("uses only the signed-in account and returns uncached persisted choices", async () => {
  mocks.update.mockResolvedValue({ layout: "shelves", colorMode: "dark" });
  const result = await PATCH(
    new Request("http://fixture.test/api/me/appearance", {
      method: "PATCH",
      body: JSON.stringify({ layout: "shelves" }),
    }),
  );
  expect(mocks.update).toHaveBeenCalledWith("member-a", { layout: "shelves" });
  expect(await result.json()).toEqual({
    appearance: { layout: "shelves", colorMode: "dark" },
  });
  expect(result.headers.get("Cache-Control")).toContain("no-store");
});
it("requires authentication on reads and writes", async () => {
  mocks.session.mockResolvedValue(null);
  expect((await GET()).status).toBe(401);
  expect(
    (await PATCH(new Request("http://fixture.test", { method: "PATCH" })))
      .status,
  ).toBe(401);
});
