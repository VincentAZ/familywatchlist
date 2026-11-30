// @vitest-environment node
import { beforeEach, afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  has: vi.fn(),
  stripeGrant: vi.fn(),
  balance: vi.fn(),
  period: vi.fn(),
}));
vi.mock("@/lib/billing", () => ({
  billingEnabled: () => true,
  effectivePlan: () => "premium",
  stripeClient: () => ({
    billing: { creditGrants: { create: mocks.stripeGrant } },
  }),
  subscriptionPeriodStart: () => 1900000000000,
  subscriptionPeriodEnd: () => 1902600000000,
}));
vi.mock("@/lib/repo", () => ({
  insertAiCreditGrant: mocks.insert,
  hasIncludedCreditGrant: mocks.has,
  adjustAiBalance: mocks.balance,
  setAiPeriodStart: mocks.period,
  setAiGrantStripeId: async () => {},
  listExpirableIncludedGrants: async () => [],
  markAiGrantExpired: async () => {},
}));
import { grantIncludedCredits, grantMonthlyCredits } from "@/lib/credits";
it("gives Stripe a grant expiry after the period end, so the cycle invoice can apply it", async () => {
  await grantIncludedCredits(user, sub, "monthly");
  const [params] = mocks.stripeGrant.mock.calls[0];
  // period end is 1902600000 s; finalization happens after it.
  expect(params.expires_at).toBeGreaterThan(1902600000);
  // the local row keeps the logical period end
  expect(mocks.insert).toHaveBeenCalledWith(
    "fixture",
    "monthly",
    expect.any(String),
    100,
    1902600000000,
  );
});
const user = { id: "fixture", stripeCustomerId: "cus" } as never;
const sub = { id: "sub" } as never;
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AI_CREDITS_MONTHLY_PREMIUM", "100");
  vi.stubEnv("STRIPE_PRICE_AI_USAGE", "usage");
  const keys = new Set();
  mocks.has.mockResolvedValue(false);
  mocks.insert.mockImplementation(async (_id, _kind, key) => {
    if (keys.has(key)) return null;
    keys.add(key);
    return "grant";
  });
  mocks.stripeGrant.mockResolvedValue({ id: "cg" });
});
afterEach(() => vi.unstubAllEnvs());
it.each([true, false])(
  "grants one allowance regardless of bootstrap-first=%s",
  async (bootstrapFirst) => {
    const initial = () => grantIncludedCredits(user, sub, "initial");
    const invoice = () => grantMonthlyCredits(user, sub, "invoice");
    if (bootstrapFirst) {
      await initial();
      await invoice();
    } else {
      await invoice();
      await initial();
    }
    expect(mocks.stripeGrant).toHaveBeenCalledTimes(1);
    expect(mocks.balance).toHaveBeenCalledOnce();
    expect(mocks.balance).toHaveBeenCalledWith("fixture", 100);
  },
);
it("uses one key even when bootstrap and the invoice race", async () => {
  await Promise.all([
    grantIncludedCredits(user, sub, "initial"),
    grantMonthlyCredits(user, sub, "invoice"),
  ]);
  expect(mocks.stripeGrant).toHaveBeenCalledTimes(1);
});
it("does not reissue a legacy grant for the same period", async () => {
  mocks.has.mockResolvedValue(true);
  await grantIncludedCredits(user, sub, "initial");
  expect(mocks.insert).not.toHaveBeenCalled();
  expect(mocks.period).toHaveBeenCalledWith("fixture", 1900000000000);
});
