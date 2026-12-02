import { describe, expect, it } from "vitest";
import { notisLeverans } from "./notis-preferenser";

describe("ansvarsstyrd mejlfördelning", () => {
  it("samlar målgranskning även när direktmejl valts", () => expect(notisLeverans("mal_inskickad", "direkt")).toBe("daglig"));
  it("samlar riskgranskning", () => expect(notisLeverans("risk_att_granska")).toBe("daglig"));
  it("mejlar aktivitetstilldelning direkt", () => expect(notisLeverans("aktivitet_tilldelad")).toBe("direkt"));
  it("mejlar riskbeslut direkt", () => expect(notisLeverans("risk_ikp_beslut")).toBe("direkt"));
  it("mejlar mål som behöver justeras direkt", () => expect(notisLeverans("mal_avvisad")).toBe("direkt"));
  it("visar vanliga ändringar bara i Rodret", () => expect(notisLeverans("aktivitet_andrad")).toBe("rodret"));
  it("visar kommentarer bara i Rodret som standard", () => expect(notisLeverans("ny_kommentar")).toBe("rodret"));
  it("samlar även tilldelningar vid personligt dagligt val", () => expect(notisLeverans("aktivitet_tilldelad", "daglig")).toBe("daglig"));
  it("stänger av mejl även för granskningsärenden", () => expect(notisLeverans("mal_inskickad", "rodret")).toBe("rodret"));
  it("skiljer nytt kontrollansvar från vanlig ändring", () => {
    expect(notisLeverans("kontrollmoment_andrad", "standard", "Du har fått ett ansvar")).toBe("direkt");
    expect(notisLeverans("kontrollmoment_andrad", "standard", "Ändring i ditt arbete")).toBe("rodret");
  });
});