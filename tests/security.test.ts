import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { sameOrigin, clientIp } = await import("@/lib/rate-limit");
const { isWebLink, badLink } = await import("@/lib/links");

const req = (headers: Record<string, string>) => new Request("https://arena.example/api/vote", { method: "POST", headers });

describe("sameOrigin", () => {
  it("allows this site and non-browser callers, refuses other sites", () => {
    expect(sameOrigin(req({ host: "arena.example", origin: "https://arena.example" }))).toBe(true);
    expect(sameOrigin(req({ host: "arena.example" }))).toBe(true);
    expect(sameOrigin(req({ host: "arena.example", origin: "https://evil.example" }))).toBe(false);
    expect(sameOrigin(req({ host: "arena.example", origin: "null" }))).toBe(false);
  });
});

describe("clientIp", () => {
  it("uses the address the host platform saw", () => {
    expect(clientIp(req({ "x-real-ip": "1.2.3.4", "x-forwarded-for": "9.9.9.9" }))).toBe("1.2.3.4");
    expect(clientIp(req({ "x-forwarded-for": "5.6.7.8, 10.0.0.1" }))).toBe("5.6.7.8");
  });
});

describe("isWebLink", () => {
  it("accepts web addresses and site paths only", () => {
    for (const ok of [null, "https://bits.ac.in/x?y=1", "http://example.com", "/rules"]) expect(isWebLink(ok)).toBe(true);
    for (const bad of ["javascript:alert(1)", "JavaScript:alert(1)", "data:text/html,hi", "//evil.example", "vbscript:x", "https://a b"]) expect(isWebLink(bad)).toBe(false);
    expect(badLink({ Website: "javascript:alert(1)" })).toMatch(/Website/);
  });
});
