import { describe, expect, it } from "vitest";
import { matcharKortSok } from "./do-board-sok";

describe("Sökning bland do-boardens kort", () => {
  const kort = { titel: "Intern kontroll 2027", beskrivning: "<p>Gå igenom <strong>rapporten</strong> med Exempelperson B</p>" };

  it("hittar titel oavsett stora bokstäver", () => {
    expect(matcharKortSok(kort, [], "KONTROLL")).toBe(true);
    expect(matcharKortSok(kort, [], "budget")).toBe(false);
  });
  it("söker i hela den läsbara beskrivningen", () => {
    expect(matcharKortSok(kort, [], "rapporten med Exempelperson B")).toBe(true);
    expect(matcharKortSok(kort, [], "strong")).toBe(false);
  });
  it("hittar även checkpunkter som inte ryms på kortet", () => {
    const punkter = ["Första", "Andra", "Tredje", "Boka riskmöte"].map((text) => ({ text }));
    expect(matcharKortSok(kort, punkter, "riskmöte")).toBe(true);
    expect(matcharKortSok(kort, [], "riskmöte")).toBe(false);
  });
  it("kräver alla sökord men låter dem finnas i olika fält", () => {
    expect(matcharKortSok(kort, [{ text: "Boka riskmöte" }], "  Exempelperson B   riskmöte ")).toBe(true);
    expect(matcharKortSok(kort, [], "Exempelperson B riskmöte")).toBe(false);
  });
  it("tom sökning visar kort även utan beskrivning och checklista", () => {
    expect(matcharKortSok({ titel: "Uppgift", beskrivning: null }, [], "  ")).toBe(true);
  });
});