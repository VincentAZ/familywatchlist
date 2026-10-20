// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ execute: vi.fn(), serial: 0 }));
vi.mock("@/lib/db", () => ({
  dbReady: async () => {},
  newId: () => `fixture-${++mocks.serial}`,
  db: { execute: mocks.execute },
  transaction: async (work: (tx: unknown) => unknown) =>
    work({ execute: mocks.execute }),
}));
import { createUserWithHousehold, ensureOAuthUser } from "@/lib/repo";
beforeEach(() => {
  vi.clearAllMocks();
  mocks.serial = 0;
});
it("registration creates a private household and never consumes an email invitation", async () => {
  mocks.execute.mockImplementation(async ({ sql, args }) => {
    if (sql.includes("INSERT INTO users"))
      return {
        rows: [
          {
            id: args[0],
            email: args[1],
            household_id: args[5],
            role: "owner",
            email_verified_at: args[7],
          },
        ],
        rowsAffected: 1,
      };
    return { rows: [], rowsAffected: 1 };
  });
  const account = await createUserWithHousehold({
    email: "invited@example.test",
    passwordHash: "hash",
  });
  expect(account.householdId).toBe("fixture-2");
  expect(account.role).toBe("owner");
  expect(account.emailVerifiedAt).toBeNull();
  expect(
    mocks.execute.mock.calls.every(([query]) => !query.sql.includes("invites")),
  ).toBe(true);
});
it("does not silently link Google to an unverified preclaimed password", async () => {
  mocks.execute.mockResolvedValue({
    rows: [
      {
        id: "user",
        email: "claimed@example.test",
        password_hash: "attacker-password",
        household_id: "home",
      },
    ],
    rowsAffected: 1,
  });
  await expect(
    ensureOAuthUser({ email: "claimed@example.test", verifiedEmail: true }),
  ).rejects.toThrow("Verify your email");
  expect(mocks.execute).toHaveBeenCalledTimes(1);
});
it("requires a verified provider email even at the repository boundary", async () => {
  await expect(
    ensureOAuthUser({
      email: "fixture@example.test",
      verifiedEmail: false,
    } as never),
  ).rejects.toThrow("Verified provider email");
  expect(mocks.execute).not.toHaveBeenCalled();
});
