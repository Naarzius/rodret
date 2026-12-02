import { describe, it, expect } from "vitest";
import { giltigaAiKallor, lasBedomningar, sammanstallBedomning, type EnhetsAiResultat } from "./enhetsbedomning";
describe("enhetens gemensamma bedömning", () => {
  it("håller hållbarhetsnoteringar separat från affärsplanen och uppföljningen", () => {
    expect(lasBedomningar({ affarsplan: "Stödjer affärsmålet", hallbarhet: "Minskar klimatpåverkan", uppfoljning: "Följs med kWh" })).toEqual({ affarsplan: "Stödjer affärsmålet", hallbarhet: "Minskar klimatpåverkan", uppfoljning: "Följs med kWh" });
    expect(sammanstallBedomning({ affarsplan: "", hallbarhet: "Klimat", uppfoljning: "" })).toBe("Hållbarhet\nKlimat");
  });
  const del = { sammanfattning: "", bidrag: [{ text: "Bidrag", mal_ids: ["mal-1"], citat: "Minska energi" }], att_diskutera: [], fragor: [] };
  const r: EnhetsAiResultat = { sammanfattning: "", affarsplan: del, hallbarhet: del, uppfoljning: del, underlagsbegransningar: [] };
  it("godtar bara citat som faktiskt finns i underlaget", () => {
    expect(giltigaAiKallor(r, ["mal-1"], "Minska energi med mätning")).toBe(true);
    expect(giltigaAiKallor(r, ["mal-1"], "Inga energimål")).toBe(false);
  });
  it("nekar källhänvisningar till andra enheters mål", () => {
    expect(giltigaAiKallor(r, ["mal-2"], "Minska energi")).toBe(false);
  });
});