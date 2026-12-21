import { describe, expect, it } from "vitest";
import { clientIp } from "./client-ip";

const h = (init: Record<string, string>) => new Headers(init);

describe("clientIp", () => {
  it("uses the address the proxy appended", () => {
    expect(clientIp(h({ "x-forwarded-for": "203.0.113.7" }))).toBe("203.0.113.7");
  });

  it("ignores addresses a client prepends to forge its identity", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" }))).toBe("203.0.113.7");
  });

  it("skips the configured number of trusted proxy hops", () => {
    expect(clientIp(h({ "x-forwarded-for": "6.6.6.6, 203.0.113.7, 10.0.0.2" }), 2)).toBe("203.0.113.7");
  });

  it("falls back to the first entry when the chain is shorter than the hop count", () => {
    expect(clientIp(h({ "x-forwarded-for": "203.0.113.7" }), 3)).toBe("203.0.113.7");
  });

  it("uses X-Real-IP when there is no forwarded chain", () => {
    expect(clientIp(h({ "x-real-ip": " 198.51.100.4 " }))).toBe("198.51.100.4");
  });

  it("returns 'unknown' without proxy headers", () => {
    expect(clientIp(h({}))).toBe("unknown");
  });
});
