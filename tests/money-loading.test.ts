import { describe, expect, it } from "vitest";

import { remainingMinimumLoadingMs } from "../hooks/use-minimum-loading";

describe("Money skeleton minimum loading time", () => {
  it("waits until the 300 ms minimum has elapsed", () => {
    expect(remainingMinimumLoadingMs(100, 150, 300)).toBe(250);
    expect(remainingMinimumLoadingMs(100, 400, 300)).toBe(0);
  });

  it("does not delay when loading never began", () => {
    expect(remainingMinimumLoadingMs(null, 400, 300)).toBe(0);
  });
});
