import { describe, expect, it } from "vitest";
import { granskaBidrag, granskaPerspektiv } from "./hallbarhetsbidrag";
describe("hållbarhetsbidrag", () => {
  it("släpper igenom ett förslag med verifierat stöd i målet", () => {
    expect(granskaBidrag({ forslag: "Vi minskar energianvändningen.", forklaring: "", citat: "Minska energianvändningen", tydligKoppling: true }, ["Minska energianvändningen i våra hus"]).forslag).toBe("Vi minskar energianvändningen.");
  });
  it("tvingar inte fram en svag hållbarhetskoppling", () => {
    expect(granskaBidrag({ forslag: "Påhittat bidrag", forklaring: "Kopplingen är för svag.", citat: "Test", tydligKoppling: false }, ["Test"]).forslag).toBe("");
  });
  it("stoppar förslag med påhittade källcitat", () => {
    expect(granskaBidrag({ forslag: "Påhittat bidrag", forklaring: "", citat: "Spara 50 procent", tydligKoppling: true }, ["Minska energianvändningen"]).forslag).toBe("");
  });
});
describe("en andra tanke om hållbarhet", () => {
  it("föreslår ett tillgängligt område utifrån ordagrant målunderlag", () => {
    expect(granskaPerspektiv({ forslag: "Vi minskar energianvändningen.", forklaring: "Överväg miljöperspektivet.", citat: "Minska energianvändningen", tydligKoppling: true, omradeId: "energi" }, ["Minska energianvändningen i våra hus"], ["energi"]).omradeId).toBe("energi");
  });
  it("ger ingen områdestilldelning när ingen tydlig koppling finns", () => {
    expect(granskaPerspektiv({ forslag: "Ogrundat förslag", forklaring: "Ingen tydlig koppling syns.", citat: "", tydligKoppling: false, omradeId: "energi" }, [], ["energi"])).toEqual({ forslag: "", forklaring: "Ingen tydlig koppling syns.", omradeId: null });
  });
  it("stoppar ett påhittat perspektiv utan stöd i målet", () => {
    expect(granskaPerspektiv({ forslag: "Vi sparar energi.", forklaring: "", citat: "Spara energi", tydligKoppling: true, omradeId: "energi" }, ["Förbättra städningen"], ["energi"]).omradeId).toBeNull();
  });
  it("stoppar ett område som inte finns bland tillgängliga områden", () => {
    expect(granskaPerspektiv({ forslag: "Vi sparar energi.", forklaring: "", citat: "Spara energi", tydligKoppling: true, omradeId: "okant" }, ["Spara energi"], ["energi"]).forslag).toBe("");
  });
});