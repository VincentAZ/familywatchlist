// @vitest-environment node
import { expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  query: vi.fn(),
  release: vi.fn(),
}));
vi.mock("pg", () => ({
  Pool: class {
    connect = mocks.connect;
  },
}));
it("retries initialization after a transient failure and shares successful initialization", async () => {
  mocks.query.mockResolvedValue({ rows: [] });
  mocks.connect
    .mockRejectedValueOnce(new Error("temporary outage"))
    .mockResolvedValue({ query: mocks.query, release: mocks.release });
  const { dbReady } = await import("@/lib/db");
  await expect(dbReady()).rejects.toThrow("temporary outage");
  await Promise.all([dbReady(), dbReady()]);
  expect(mocks.connect).toHaveBeenCalledTimes(2);
  expect(mocks.release).toHaveBeenCalledOnce();
});
