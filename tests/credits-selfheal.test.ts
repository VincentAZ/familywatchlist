// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  has: vi.fn(),
  period: vi.fn(),
  balance: vi.fn(),
  retrieve: vi.fn(),
  periodStart: vi.fn(),
  expirable: vi.fn(),
  expire: vi.fn(),
  markExpired: vi.fn(),
}));
vi.mock("@/lib/billing", () => ({
  billingEnabled: () => true,
  effectivePlan: () => "premium",
  stripeClient: () => ({
    subscriptions: { retrieve: mocks.retrieve },
    billing: {
      creditGrants: {
        create: async () => ({ id: "cg" }),
        expire: mocks.expire,
      },
      creditBalanceSummaries: {
        retrieve: async () => ({
          balances: [{ available_balance: { monetary: { value: 100 } } }],
        }),
      },
    },
  }),
  subscriptionPeriodStart: mocks.periodStart,
  subscriptionPeriodEnd: () => 1905200000000,
}));
vi.mock("@/lib/repo", () => ({
  insertAiCreditGrant: mocks.insert,
  hasIncludedCreditGrant: mocks.has,
  adjustAiBalance: async () => {},
  setAiPeriodStart: mocks.period,
  setAiGrantStripeId: async () => {},
  setAiUsageItemId: async () => {},
  setAiBalance: mocks.balance,
  sumAiUsageSince: async () => 0,
  listExpirableIncludedGrants: mocks.expirable,
  markAiGrantExpired: mocks.markExpired,
}));
import { ensureUserMetered } from "@/lib/credits";

const user = {
  id: "fixture",
  isAdmin: false,
  stripeCustomerId: "cus",
  stripeSubscriptionId: "sub",
  aiUsageItemId: "si_usage",
  aiPeriodStart: 1900000000000,
} as never;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("AI_CREDITS_MONTHLY_PREMIUM", "100");
  vi.stubEnv("STRIPE_PRICE_AI_USAGE", "usage");
  mocks.retrieve.mockResolvedValue({ id: "sub", items: { data: [] } });
  mocks.has.mockResolvedValue(false);
  mocks.insert.mockResolvedValue("grant");
  mocks.expirable.mockResolvedValue([]);
  mocks.expire.mockResolvedValue({});
});

it("expires the previous period's leftover grant on Stripe once the new one is issued", async () => {
  mocks.periodStart.mockReturnValue(1902600000000);
  mocks.expirable.mockResolvedValue([{ id: "row-old", stripeGrantId: "cg_old" }]);
  await ensureUserMetered(user);
  expect(mocks.expire).toHaveBeenCalledWith("cg_old");
  expect(mocks.markExpired).toHaveBeenCalledWith("row-old");
});

it("keeps going when Stripe refuses to expire the old grant", async () => {
  mocks.periodStart.mockReturnValue(1902600000000);
  mocks.expirable.mockResolvedValue([{ id: "row-old", stripeGrantId: "cg_old" }]);
  mocks.expire.mockRejectedValue(new Error("already expired"));
  await ensureUserMetered(user);
  expect(mocks.markExpired).not.toHaveBeenCalled();
  expect(mocks.balance).toHaveBeenCalled();
});

it("re-issues the allowance when the subscription rolled past the last granted period", async () => {
  mocks.periodStart.mockReturnValue(1902600000000); // a newer cycle than aiPeriodStart
  await ensureUserMetered(user);
  expect(mocks.insert).toHaveBeenCalledWith(
    "fixture",
    "monthly",
    "included-sub-1902600000",
    100,
    1905200000000,
  );
  expect(mocks.period).toHaveBeenCalledWith("fixture", 1902600000000);
  expect(mocks.balance).toHaveBeenCalled();
});

it("leaves the current period alone when it was already granted", async () => {
  mocks.periodStart.mockReturnValue(1900000000000); // same cycle
  await ensureUserMetered(user);
  expect(mocks.insert).not.toHaveBeenCalled();
  expect(mocks.period).not.toHaveBeenCalled();
  expect(mocks.balance).toHaveBeenCalled();
});

it("never double-grants a cycle the webhook already covered", async () => {
  mocks.periodStart.mockReturnValue(1902600000000);
  mocks.has.mockResolvedValue(true); // invoice.paid got there first
  await ensureUserMetered(user);
  expect(mocks.insert).not.toHaveBeenCalled();
  expect(mocks.period).toHaveBeenCalledWith("fixture", 1902600000000);
});
