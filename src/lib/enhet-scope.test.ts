import { describe, expect, it } from "vitest";
import { inomEnhetsvy } from "./enhet-scope";

describe("vald enhets risker", () => {
  it("Exempelområde B visar inte Ekonomis registrerade risker", () => {
    const centrum = new Set(["centrum"]);
    expect(inomEnhetsvy("centrum", centrum)).toBe(true);
    expect(inomEnhetsvy("ekonomi", centrum)).toBe(false);
  });
  it("en överordnad enhet inkluderar sin gren men inte andra grenar", () => {
    const gren = new Set(["forvaltning", "centrum"]);
    expect(inomEnhetsvy("centrum", gren)).toBe(true);
    expect(inomEnhetsvy("ekonomi", gren)).toBe(false);
    expect(inomEnhetsvy(null, gren)).toBe(false);
  });
});