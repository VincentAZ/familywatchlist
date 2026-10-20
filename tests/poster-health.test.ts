// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { urlAlive, trustedPosterUrl } from "@/lib/poster-health";
afterEach(() => vi.unstubAllGlobals());
describe("server-side poster checking", () => {
  it.each([
    "http://127.0.0.1/a",
    "http://169.254.169.254/a",
    "https://example.com/image.jpg",
    "https://image.tmdb.org.attacker.test/a",
    "https://user:pass@image.tmdb.org/a",
    "https://image.tmdb.org:444/a",
  ])("does not request %s", async (url) => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect(trustedPosterUrl(url)).toBeNull();
    expect(await urlAlive(url)).toBe(true);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("does not follow a CDN redirect to a private address", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 302,
        headers: { location: "http://127.0.0.1/internal" },
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    expect(await urlAlive("https://image.tmdb.org/t/p/w500/fixture.jpg")).toBe(
      true,
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][1].redirect).toBe("manual");
  });
  it("uses a bounded GET fallback and recognizes gone artwork", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 405 }))
      .mockResolvedValueOnce(new Response(null, { status: 410 }));
    vi.stubGlobal("fetch", fetcher);
    expect(await urlAlive("https://image.tmdb.org/fixture.jpg")).toBe(false);
    expect(fetcher.mock.calls[1][1].headers).toEqual({ Range: "bytes=0-0" });
  });
  it("keeps artwork during a transient outage", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await urlAlive("https://image.tmdb.org/fixture.jpg")).toBe(true);
  });
});
