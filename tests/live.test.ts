import { expect, it } from "vitest";
import { isActive } from "@/components/realtime-matches";

it("a match is followed live from 20 minutes before until it ends, even when it starts late", () => {
  const start = "2027-02-06T10:00:00Z";
  const at = (t: string) => Date.parse(`2027-02-06T${t}:00Z`);
  expect(isActive("scheduled", start, at("09:30"))).toBe(false);
  expect(isActive("scheduled", start, at("09:45"))).toBe(true);
  expect(isActive("scheduled", start, at("10:50"))).toBe(true);
  expect(isActive("scheduled", start, at("13:30"))).toBe(false);
  expect(isActive("live", start, at("15:00"))).toBe(true);
  expect(isActive("delayed", start, at("08:00"))).toBe(true);
  expect(isActive("completed", start, at("10:30"))).toBe(false);
  expect(isActive("cancelled", start, at("10:00"))).toBe(false);
});
