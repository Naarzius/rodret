import { describe, expect, it } from "vitest";
import { malfeedbackSnapshot } from "./malfeedback-utkast";

const mal = { titel: "Stärkt uppföljning", beskrivning: "Vi följer upp avvikelser", hurVetVi: "Månadsvis" };

describe("målfeedback hör till det bedömda utkastet", () => {
  it("upptäcker justerad titel och beskrivning", () => {
    const bedomt = malfeedbackSnapshot(mal);
    expect(malfeedbackSnapshot({ ...mal, titel: "Färre avvikelser" })).not.toBe(bedomt);
    expect(malfeedbackSnapshot({ ...mal, beskrivning: "Avvikelser minskar" })).not.toBe(bedomt);
  });
  it("upptäcker ändrade nyckeltal, aktiviteter och affärsmål", () => {
    const bedomt = malfeedbackSnapshot(mal);
    expect(malfeedbackSnapshot({ ...mal, nyckeltal: [{ namn: "Avvikelser", malvarde: "5" }] })).not.toBe(bedomt);
    expect(malfeedbackSnapshot({ ...mal, aktiviteter: [{ titel: "Analysera avvikelser" }] })).not.toBe(bedomt);
    expect(malfeedbackSnapshot({ ...mal, affarsmal: { titel: "Ekonomisk bärkraft" } })).not.toBe(bedomt);
  });
  it("återställd text motsvarar bedömningen igen", () => {
    expect(malfeedbackSnapshot({ ...mal })).toBe(malfeedbackSnapshot(mal));
  });
  it("ordningen på extra målområden ändrar inte underlaget", () => {
    expect(malfeedbackSnapshot({ ...mal, berorAven: ["klimat", "socialt"] })).toBe(
      malfeedbackSnapshot({ ...mal, berorAven: ["socialt", "klimat"] }),
    );
  });
});