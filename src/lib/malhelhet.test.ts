import { describe, it, expect } from "vitest";
import { raknaHelhet } from "./malhelhet";
const m = (id: string, a: string | null, h = false, ho: string | null = null) => ({ id, enhet_id: "e" + id, status: "inskickad", affarsplansmal_id: a, har_hallbarhet: h, hallbarhetsomrade_id: ho, hallbarhetsomrade2_id: null });
describe("raknaHelhet", () => {
  it("visar affärsmål som saknar mål", () => {
    const r = raknaHelhet([m("1", "a1")], [{ id: "a1", titel: "A1", malomrade_id: "o" }, { id: "a2", titel: "A2", malomrade_id: "o" }], [{ id: "o", titel: "O" }], []);
    expect(r.affarsmalUtanMal.map((a) => a.id)).toEqual(["a2"]);
    expect(r.perOmrade[0]?.antal).toBe(1);
  });
  it("räknar andel mål med hållbarhetsperspektiv", () => {
    const r = raknaHelhet([m("1", null, true, "h"), m("2", null)], [], [], [{ id: "h", titel: "H" }]);
    expect(r.andelHallbarhet).toBe(50);
    expect(r.perHallbarhet[0]?.antal).toBe(1);
    expect(r.utanAffarsmal).toBe(2);
  });
});
import { behallVerifierade } from "./malhelhet";
describe("behallVerifierade", () => {
  it("tar bort påståenden med påhittade citat", () => {
    const tom = { rubrik: "", sammanfattning: "", styrkor: [], luckor: [] };
    const r = behallVerifierade({ lage: "", balans: [], rekommendationer: [], sammanfattning: "", affarsmal: [{ ...tom, styrkor: [{ text: "a", mal_ids: ["1"], citat: "finns" }, { text: "b", mal_ids: ["1"], citat: "påhittat" }] }], hallbarhet: tom, trygghet: tom, overlapp: [], fragor_till_ledningen: [], underlagsbegransningar: [] }, ["1"], "texten finns här");
    expect(r.borttagna).toBe(1);
    expect(r.resultat.affarsmal[0]?.styrkor.map((f) => f.text)).toEqual(["a"]);
  });
});
