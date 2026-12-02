import { describe, expect, it } from "vitest";
import { kontrollUtkastTillRad, nyttKontrollUtkast } from "./kontrollutkast";

describe("Aktivt val av kontrollansvarig", () => {
  it("lämnar första kontrollmomentet utan ansvarig", () => {
    expect(nyttKontrollUtkast().ansvarig).toBeNull();
  });

  it("ger inte nästa kontrollmoment samma ansvarig som ett tidigare", () => {
    const forsta = nyttKontrollUtkast();
    forsta.ansvarig = "valt-person-id";
    const nasta = nyttKontrollUtkast();
    expect(nasta.ansvarig).toBeNull();
    expect(forsta.ansvarig).toBe("valt-person-id");
  });
});

describe("Kontrollens beskrivning och metod", () => {
  it("börjar med tomma frivilliga instruktioner", () => {
    const utkast = nyttKontrollUtkast();
    expect(utkast.beskrivning).toBe("");
    expect(utkast.metod).toBe("");
    expect(kontrollUtkastTillRad(utkast)).toMatchObject({ beskrivning: null, metod: null });
  });

  it("bevarar beskrivning och metod som separata fält vid sparande", () => {
    const utkast = { ...nyttKontrollUtkast(), namn: " Fakturakontroll ", beskrivning: "<p>Kontrollera attest och belopp.</p>", metod: "<p>Jämför fakturan med beställningen.</p>" };
    expect(kontrollUtkastTillRad(utkast)).toMatchObject({
      namn: "Fakturakontroll",
      beskrivning: "<p>Kontrollera attest och belopp.</p>",
      metod: "<p>Jämför fakturan med beställningen.</p>",
      ansvarig: null,
    });
    expect(kontrollUtkastTillRad(nyttKontrollUtkast()).metod).toBeNull();
  });
});