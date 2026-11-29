import { describe, expect, it } from "vitest";

describe("test runtime", () => {
  it("runs inside the Workers runtime", () => {
    expect(navigator.userAgent).toBe("Cloudflare-Workers");
  });
});
