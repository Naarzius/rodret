import { describe, expect, it } from "vitest";
import { malForRisk, planriskLuckor, riskensHanteringsniva, valdaRiskMal } from "./riskhantering";

describe("Riskens hantering och målkoppling", () => {
  it("markerar planrisker utan kontroll", () => {
    expect(planriskLuckor("i_planen", [])).toEqual(["Saknar kontroll"]);
  });
  it("markerar ett saknat aktivt valt kontrollansvar", () => {
    expect(planriskLuckor("i_planen", [{ status: "aktiv", ansvarig: null, nasta_deadline: "2027-02-01" }])).toEqual(["Saknar kontrollansvarig"]);
  });
  it("markerar en aktiv kontroll utan nästa datum", () => {
    expect(planriskLuckor("i_planen", [{ status: "aktiv", ansvarig: "person-id", nasta_deadline: null }])).toEqual(["Saknar nästa kontrolldatum"]);
  });
  it("ger inte enhetsrisker eller väntande risker planens kompletteringskrav", () => {
    expect(planriskLuckor("pa_enheten", [])).toEqual([]);
    expect(planriskLuckor("till_ledning", [])).toEqual([]);
  });
  it("kräver inte nya uppgifter på avslutade kontroller", () => {
    expect(planriskLuckor("i_planen", [{ status: "avslutad", ansvarig: null, nasta_deadline: null }])).toEqual([]);
  });
  it("låter bara beslutade planrisker räknas som del av planen", () => {
    expect(riskensHanteringsniva("i_planen")).toBe("plan");
    for (const status of ["ej_foreslagen", "foreslagen", "under_beredning", "till_ledning"] as const) {
      expect(riskensHanteringsniva(status)).toBe("vantar");
    }
  });
  it("behåller enhetshanterade risker utanför internkontrollplanen", () => {
    expect(riskensHanteringsniva("pa_enheten")).toBe("enhet");
  });
  it("väljer mål för exakt riskens enhet och år", () => {
    const mal = [
      { id: "eget", enhet_id: "ekonomi", ar: 2027 },
      { id: "annan-enhet", enhet_id: "centrum", ar: 2027 },
      { id: "annat-ar", enhet_id: "ekonomi", ar: 2026 },
    ];
    expect(malForRisk(mal, "ekonomi", 2027).map((m) => m.id)).toEqual(["eget"]);
  });
  it("tillåter ingen koppling och flera aktivt valda mål utan dubbletter", () => {
    const mal = [{ id: "a" }, { id: "b" }];
    expect(valdaRiskMal([], mal)).toEqual([]);
    expect(valdaRiskMal(["a", "b", "a", "utanför"], mal)).toEqual(["a", "b"]);
  });
});