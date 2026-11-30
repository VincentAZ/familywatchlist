// @vitest-environment node
import { beforeEach, afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  synchronize: vi.fn(),
  retrieve: vi.fn(),
}));
vi.mock("stripe", () => ({
  default: class {
    subscriptions = { retrieve: mocks.retrieve };
  },
}));
vi.mock("@/lib/repo", () => ({
  getUserById: mocks.user,
  getUserByStripeCustomerId: mocks.user,
  synchronizeBillingUser: mocks.synchronize,
}));
import { syncSubscriptionToUser } from "@/lib/billing";
let current: Record<string, unknown>;
const subscription = (status: string, id = "sub", created = 100) => ({
  id,
  customer: "cus",
  status,
  created,
  items: {
    data: [{ price: { id: "premium-price" }, current_period_end: 2000000000 }],
  },
});
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("STRIPE_SECRET_KEY", "fixture");
  vi.stubEnv("STRIPE_PRICE_PREMIUM", "premium-price");
  current = { id: "fixture", stripeSubscriptionId: "sub", plan: "premium" };
  mocks.user.mockImplementation(async () => current);
  mocks.synchronize.mockImplementation(async (_id, resolve) => {
    const update = await resolve(current);
    if (update)
      current = {
        ...current,
        plan: update.plan,
        stripeSubscriptionId: update.subscriptionId,
      };
  });
});
afterEach(() => vi.unstubAllEnvs());
it("does not reactivate a canceled subscription from a delayed active event", async () => {
  mocks.retrieve.mockResolvedValue(subscription("canceled"));
  await syncSubscriptionToUser(subscription("canceled") as never);
  await syncSubscriptionToUser(subscription("active") as never);
  expect(current.plan).toBe("free");
  expect(mocks.retrieve).toHaveBeenCalledTimes(2);
});
it("does not replace a newer active subscription with an older active one", async () => {
  current.stripeSubscriptionId = "new";
  mocks.retrieve.mockImplementation(async (id: string) =>
    subscription("active", id, id === "new" ? 200 : 100),
  );
  await syncSubscriptionToUser(subscription("active", "old") as never);
  expect(current.stripeSubscriptionId).toBe("new");
});
it("cannot cancel a replacement subscription via the old subscription's event", async () => {
  current.stripeSubscriptionId = "new";
  mocks.retrieve.mockResolvedValue(subscription("canceled", "old"));
  await syncSubscriptionToUser(subscription("canceled", "old") as never);
  expect(current.plan).toBe("premium");
  expect(current.stripeSubscriptionId).toBe("new");
});
it("past_due never extends the entitlement past the paid period", async () => {
  const GRACE = 3 * 24 * 60 * 60 * 1000;
  current.planExpiresAt = 1_900_000_000_000 + GRACE; // last paid period end + grace
  const rolled = {
    ...subscription("past_due"),
    items: {
      data: [
        {
          price: { id: "premium-price" },
          current_period_start: 1_900_000_000,
          current_period_end: 1_902_600_000,
        },
      ],
    },
  };
  mocks.retrieve.mockResolvedValue(rolled);
  mocks.synchronize.mockImplementation(async (_id, resolve) => {
    const update = await resolve(current);
    if (update) current = { ...current, plan: update.plan, planExpiresAt: update.expiresAt };
  });
  await syncSubscriptionToUser(rolled as never);
  expect(current.plan).toBe("premium");
  expect(current.planExpiresAt).toBe(1_900_000_000_000 + GRACE);
  // A past-due sub we have never synced gets grace from the unpaid period's start.
  current = { id: "fixture", stripeSubscriptionId: null, plan: "free", planExpiresAt: null };
  await syncSubscriptionToUser(rolled as never);
  expect(current.planExpiresAt).toBe(1_900_000_000_000 + GRACE);
});
it("rejects an entitled subscription without a bounded entitlement period", async () => {
  mocks.retrieve.mockResolvedValue({
    ...subscription("active"),
    items: { data: [{ price: { id: "premium-price" } }] },
  });
  await expect(
    syncSubscriptionToUser(subscription("active") as never),
  ).rejects.toThrow("period is missing");
});
