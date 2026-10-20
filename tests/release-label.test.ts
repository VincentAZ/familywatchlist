import { describe, expect, it } from "vitest";
import { releaseLabel } from "@/lib/release-label";

describe("release labels", () => {
  it("preserves the precision supplied by the provider", () => {
    expect(releaseLabel("2026")).toBe("2026");
    expect(releaseLabel("2026-11")).toBe("Nov 2026");
    expect(releaseLabel("2026-12-18")).toBe("Dec 18, 2026");
    expect(releaseLabel("2026-01-01")).toBe("Jan 1, 2026");
  });

  it("leaves unrecognized provider values intact", () => {
    for (const value of ["TBA", "2026-13", "2026-01-00", "2026-01-32", ""]) {
      expect(releaseLabel(value)).toBe(value);
    }
  });
});
