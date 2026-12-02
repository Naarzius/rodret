import { describe, it, expect } from "vitest";
import { underlagsRader, type Verkstadsunderlag } from "./verkstadsunderlag-export";

describe("hela gruppens exportunderlag", () => {
  it("bevarar samtliga originalsvar ordagrant även med okända frågenycklar", () => {
    const u = {
      session: { titel: "Test", ar: 2027, fokusomraden: [], hyresgast_fokus: [], nulage_text: "<p>Sammanfattning</p>", onskat_lage: null, slutar_vi_gora: null },
      inspel: [
        { id: "1", typ: "nulage", text: "Exakt text\nmed radbrytning & åäö", pastaende_nyckel: "nulage:fungerar" },
        { id: "2", typ: "nulage", text: "Okänd fråga – originalsvar", pastaende_nyckel: "äldre-fråga" },
        { id: "3", typ: "onskat", text: "Vi vill förbättra samarbetet.", pastaende_nyckel: null },
      ], forflyttning: [], tolkningar: [], affarsmal: [],
    } as unknown as Verkstadsunderlag;
    expect(underlagsRader(u).filter((r) => r.typ === "svar").map((r) => r.text)).toEqual([
      "Exakt text\nmed radbrytning & åäö", "Okänd fråga – originalsvar", "Vi vill förbättra samarbetet.",
    ]);
  });
});