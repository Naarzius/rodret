import { describe, expect, it } from "vitest";
import { arIkpBeslutad, kanAndraIkp, valideraIkpBeslut, IKP_ARBETSLISTOR } from "./ikp-beredning";

describe("beredning till internkontrollplanen", () => {
  it("nya och redan påbörjade granskningar ligger tillsammans för direkt bedömning", () => {
    expect(IKP_ARBETSLISTOR.find(f => f.key === "nya")?.statusar).toEqual(["foreslagen", "ej_foreslagen", "under_beredning"]);
    expect(IKP_ARBETSLISTOR.flatMap(f => f.statusar).sort()).toEqual(["ej_foreslagen", "foreslagen", "under_beredning", "till_ledning", "i_planen", "pa_enheten"].sort());
  });
  it("den som registrerar risken kan inte välja planen", () => {
    expect(kanAndraIkp(false)).toBe(false);
  });
  it("internkontrollansvarig kan hantera", () => {
    expect(kanAndraIkp(true)).toBe(true);
  });
  it("bara i planen eller på enheten räknas som beslut", () => {
    expect(arIkpBeslutad("till_ledning")).toBe(false);
    expect(arIkpBeslutad("i_planen")).toBe(true);
  });
  it("internkontrollansvarig kan fatta direktbeslut på en ny risk", () => {
    expect(valideraIkpBeslut("foreslagen", "internkontrollansvarig", "2026-10-27", "Väsentlig risk", "2026-10-27")).toBeNull();
  });
  it("ledningsbeslut kräver att risken först lagts i förslaget", () => {
    expect(valideraIkpBeslut("foreslagen", "ledningsgruppen", "2026-10-27", "Beslut vid möte", "2026-10-27")).not.toBeNull();
    expect(valideraIkpBeslut("till_ledning", "ledningsgruppen", "2026-10-27", "Beslut vid möte", "2026-10-27")).toBeNull();
  });
  it("beslut kräver datum", () => {
    expect(valideraIkpBeslut("foreslagen", "internkontrollansvarig", "", "Motiv", "2026-10-27")).not.toBeNull();
  });
  it("beslut får inte dateras i framtiden", () => {
    expect(valideraIkpBeslut("foreslagen", "internkontrollansvarig", "2026-10-28", "Motiv", "2026-10-27")).not.toBeNull();
  });
  it("beslut kräver motivering", () => {
    expect(valideraIkpBeslut("foreslagen", "internkontrollansvarig", "2026-10-27", " ", "2026-10-27")).not.toBeNull();
  });
});
