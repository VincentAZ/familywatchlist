// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "@/middleware";

afterEach(() => vi.unstubAllEnvs());

it("moves alternate-host sign-in to the callback host before cookies are created", () => {
  vi.stubEnv("AUTH_URL", "https://www.familywatchlist.tv");
  for (const path of ["/login?callbackUrl=%2Fboard", "/signup", "/api/auth/csrf", "/api/auth/signin/google"]) {
    const request = new NextRequest(`https://watch-list.vercel.app${path}`);
    const response = middleware(request);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(`https://www.familywatchlist.tv${path}`);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(response.headers.get("cache-control")).toBe("no-store");
  }
});

it("does not redirect canonical requests, including behind a TLS proxy", () => {
  vi.stubEnv("AUTH_URL", "https://www.familywatchlist.tv");
  for (const protocol of ["http", "https"]) {
    const response = middleware(new NextRequest(`${protocol}://www.familywatchlist.tv/api/auth/callback/google`));
    expect(response.headers.get("location")).toBeNull();
  }
});

it("leaves local development alone without a configured auth origin", () => {
  vi.stubEnv("AUTH_URL", undefined);
  vi.stubEnv("NEXTAUTH_URL", undefined);
  expect(middleware(new NextRequest("http://localhost:3111/login")).headers.get("location")).toBeNull();
});

it("uses the incoming host when Next normalizes its internal request URL", () => {
  vi.stubEnv("AUTH_URL", "http://localhost:3111");
  const request = new NextRequest("http://localhost:3111/login", {
    headers: { host: "127.0.0.1:3111" },
  });
  expect(middleware(request).headers.get("location")).toBe("http://localhost:3111/login");
});

it("honors the legacy auth origin without accepting a destination from the query", () => {
  vi.stubEnv("AUTH_URL", undefined);
  vi.stubEnv("NEXTAUTH_URL", "https://www.familywatchlist.tv/api/auth");
  const response = middleware(new NextRequest("https://watch-list.vercel.app/login?callbackUrl=https://other.example"));
  expect(new URL(response.headers.get("location")!).origin).toBe("https://www.familywatchlist.tv");
});
