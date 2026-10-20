// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: vi.fn() }));
vi.mock("react", () => ({ cache: (fn: unknown) => fn }));
vi.mock("@/auth", () => ({ auth: async () => ({ user: { id: "fixture" } }) }));
vi.mock("@/lib/repo", () => ({ getUserWithHousehold: mocks.user }));
import { getSessionUser } from "@/lib/session";
afterEach(() => vi.unstubAllEnvs());
it("does not grant email-allowlist admin access to an unverified account", async () => {
  vi.stubEnv("ADMIN_EMAILS", "admin@example.test");
  mocks.user.mockResolvedValue({
    email: "admin@example.test",
    isAdmin: false,
    emailVerifiedAt: null,
  });
  expect((await getSessionUser())?.isAdmin).toBe(false);
});
it("honors verified email and explicit trusted database admin grants", async () => {
  vi.stubEnv("ADMIN_EMAILS", "admin@example.test");
  mocks.user.mockResolvedValue({
    email: "admin@example.test",
    isAdmin: false,
    emailVerifiedAt: 123,
  });
  expect((await getSessionUser())?.isAdmin).toBe(true);
  mocks.user.mockResolvedValue({
    email: "operator@example.test",
    isAdmin: true,
    emailVerifiedAt: null,
  });
  expect((await getSessionUser())?.isAdmin).toBe(true);
});
