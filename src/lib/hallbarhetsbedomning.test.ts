import { describe, it, expect } from "vitest";
import { verifieraForslag, medGranskarbedomning, hallbarhetInskickHinder } from "./hallbarhetsbedomning";
const mal = (id: string, ja = false) => ({ id, har_hallbarhet: ja, hallbarhetsomrade_id: ja ? "e" : null, hallbarhetsomrade2_id: null });
describe("hållbarhetsbedömning", () => {
  it("ett Ja utan ordagrant citat ur målet tas bort", () => {
    const r = verifieraForslag({ bedomningar: [
      { mal_id: "1", har_hallbarhet: true, omrade_id: "o", motivering: "", citat: "minska energin" },
      { mal_id: "2", har_hallbarhet: true, omrade_id: "o", motivering: "", citat: "påhittat" },
    ] }, [{ id: "1", text: "<p>Vi ska minska energin</p>" }, { id: "2", text: "Annat" }], ["o"]);
    expect(r.map((b) => b.mal_id)).toEqual(["1"]);
  });
  it("bara godkända granskarbedömningar räknas, enhetens Ja gäller alltid", () => {
    const r = medGranskarbedomning([mal("1"), mal("2"), mal("3", true)], [
      { mal_id: "1", status: "godkand", har_hallbarhet: true, hallbarhetsomrade_id: "o" },
      { mal_id: "2", status: "forslag", har_hallbarhet: true, hallbarhetsomrade_id: "o" },
      { mal_id: "3", status: "godkand", har_hallbarhet: false, hallbarhetsomrade_id: null },
    ]);
    expect(r.map((m) => m.hbKalla)).toEqual(["granskare", null, "enhet"]);
  });
  it("inskick kräver aktivt svar och område vid Ja", () => {
    expect(hallbarhetInskickHinder({ hallbarhet_besvarad: false })).not.toBeNull();
    expect(hallbarhetInskickHinder({ hallbarhet_besvarad: true, har_hallbarhet: true })).not.toBeNull();
    expect(hallbarhetInskickHinder({ hallbarhet_besvarad: true, har_hallbarhet: false })).toBeNull();
  });
});
