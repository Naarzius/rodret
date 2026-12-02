import { describe, it, expect } from "vitest";
import { rensaKontrollforslag } from "./kontrollforslag";
describe("rensaKontrollforslag", () => {
  it("tar bort förslag utan namn och begränsar till 6", () => {
    const f = Array.from({ length: 8 }, (_, i) => ({ namn: i === 0 ? "  " : `K${i}`, beskrivning: "", metod: "", frekvens: "arsvis" as const, motivering: "" }));
    const r = rensaKontrollforslag(f);
    expect(r.length).toBe(6);
    expect(r[0]?.namn).toBe("K1");
  });
  it("innehåller aldrig någon ansvarig", () => {
    const r = rensaKontrollforslag([{ namn: "A", beskrivning: "", metod: "", frekvens: "arsvis", motivering: "" }]);
    expect(Object.keys(r[0]!)).not.toContain("ansvarig");
  });
});
