import { describe, expect, it } from "vitest";
import { kanHanteraPipen } from "./pipen-regler";

describe("Pipen", () => {
  it("låter en privat boards ägare hantera sina uppgifter utan chefsroll", () => {
    expect(kanHanteraPipen(null, false, false)).toBe(true);
  });
  it("behåller gemensamma boards befintliga chefsregel", () => {
    expect(kanHanteraPipen("enhet", false, false)).toBe(false);
    expect(kanHanteraPipen("enhet", true, false)).toBe(true);
  });
  it("ger inte skrivrätt via Visa som", () => {
    expect(kanHanteraPipen(null, true, true)).toBe(false);
    expect(kanHanteraPipen("enhet", true, true)).toBe(false);
  });
});