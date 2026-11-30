// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("@/lib/repo", () => ({}));
import { entitlements } from "@/lib/billing";
import { userIsMetered } from "@/lib/credits";

const user = (over: Record<string, unknown> = {}) =>
  ({
    id: "fixture",
    isAdmin: false,
    plan: "free",
    planExpiresAt: null,
    stripeSubscriptionId: null,
    aiTrialUsed: 0,
    ...over,
  }) as never;

beforeEach(() => {
  vi.stubEnv("STRIPE_SECRET_KEY", "fixture");
  vi.stubEnv("STRIPE_PRICE_PREMIUM", "premium-price");
  vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", "");
});
afterEach(() => vi.unstubAllEnvs());

it("gives free users the assistant while trial credits remain", () => {
  expect(entitlements(user())).toMatchObject({ assistant: true, trialRemaining: 100 });
  expect(entitlements(user({ aiTrialUsed: 60 }))).toMatchObject({
    assistant: true,
    trialRemaining: 40,
  });
  expect(entitlements(user({ aiTrialUsed: 140 }))).toMatchObject({
    assistant: false,
    trialRemaining: 0,
  });
});

it("follows AI_CREDITS_TRIAL, and 0 turns the trial off", () => {
  vi.stubEnv("AI_CREDITS_TRIAL", "250");
  expect(entitlements(user()).trialRemaining).toBe(250);
  vi.stubEnv("AI_CREDITS_TRIAL", "0");
  expect(entitlements(user())).toMatchObject({ assistant: false, trialRemaining: 0 });
});

it("keeps Premium and admins off the trial", () => {
  expect(entitlements(user({ plan: "premium" }))).toMatchObject({
    assistant: true,
    trialRemaining: null,
  });
  expect(entitlements(user({ isAdmin: true, aiTrialUsed: 999 }))).toMatchObject({
    plan: "premium",
    assistant: true,
    trialRemaining: null,
  });
});

it("shows ads only in ad-supported mode (AdSense on, billing off)", () => {
  expect(entitlements(user()).showAds).toBe(false);
  vi.stubEnv("NEXT_PUBLIC_ADSENSE_CLIENT", "ca-pub-1");
  // Billing on: the Free tier is ad-free.
  expect(entitlements(user()).showAds).toBe(false);
  expect(entitlements(user({ plan: "premium" })).showAds).toBe(false);
  vi.stubEnv("STRIPE_SECRET_KEY", "");
  vi.stubEnv("STRIPE_PRICE_PREMIUM", "");
  expect(entitlements(user()).showAds).toBe(true);
  expect(entitlements(user({ isAdmin: true })).showAds).toBe(false);
});

it("meters only paying Premium subscribers", () => {
  vi.stubEnv("STRIPE_PRICE_AI_USAGE", "usage");
  vi.stubEnv("AI_CREDITS_MONTHLY_PREMIUM", "400");
  expect(userIsMetered(user({ plan: "premium", stripeSubscriptionId: "sub" }))).toBe(true);
  // Complimentary Premium (set by hand, no subscription) stays unlimited.
  expect(userIsMetered(user({ plan: "premium" }))).toBe(false);
  expect(userIsMetered(user({ isAdmin: true, stripeSubscriptionId: "sub" }))).toBe(false);
  expect(userIsMetered(user())).toBe(false);
});
