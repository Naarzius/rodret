import { describe, expect, it } from "vitest";
import { riskTillrackligtBeskriven } from "./riskunderlag";

describe("riskTillrackligtBeskriven", () => {
  it("nekar testtext", () => {
    expect(riskTillrackligtBeskriven({ titel: "test", beskrivning: "test", orsak: "tesst", konsekvens: "test" })).toBe(false);
  });
  it("godkänner en riktig beskrivning", () => {
    expect(riskTillrackligtBeskriven({ titel: "Fel i fakturor", beskrivning: "En faktura betalas med fel belopp", orsak: "Brister i attesten", konsekvens: "Ekonomisk förlust" })).toBe(true);
  });
});
