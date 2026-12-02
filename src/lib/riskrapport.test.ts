import { describe, expect, it } from "vitest";
import { riskerForRapport } from "./riskrapport";
import type { Risk } from "./internkontroll";

const r = (id: string, ikp_status: Risk["ikp_status"]) => ({ id, titel: id, ikp_status, sannolikhet: 2, konsekvens: 2 }) as Risk;
const alla = [r("a", "i_planen"), r("b", "pa_enheten"), r("c", "till_ledning"), r("d", "foreslagen")];

describe("riskrapporter", () => {
  it("samlad rapport tar med alla risker oavsett plan", () => {
    expect(riskerForRapport("samlad", alla).map((x) => x.id).sort()).toEqual(["a", "b", "c", "d"]);
  });
  it("tillsynsplanen tar bara med risker beslutade till planen", () => {
    expect(riskerForRapport("tillsynsplan", alla).map((x) => x.id)).toEqual(["a"]);
  });
});
