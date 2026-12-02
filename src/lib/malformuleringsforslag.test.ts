import { describe, expect, it } from "vitest";
import { granskaMalforslag, malforslagTillText, SparadeMalforslagSchema, sparatMalforslag } from "./malformuleringsforslag";
const underlag = [
  { id: "fokus:1", namn: "Trygghet", text: "Hyresgästerna vill känna sig trygga på gården." },
];
const f = {
  titel: "Trygga gårdar",
  malformulering: "Hyresgästerna känner sig trygga på gården.",
  beskrivning: "Utgå från gruppens resonemang.",
  affarsmal_id: "a",
  kallor: [{ id: "fokus:1", citat: underlag[0].text }],
};
describe("Frivilliga målformuleringar", () => {
  it("återläser hela listan med stabila förslags-ID:n efter återbesök", () => {
    const id = "8576d23a-733d-5262-92a5-97773ff4433d";
    const lista = { komplettering: "", forslag: [{ ...f, id, underlag }] };
    expect(SparadeMalforslagSchema.parse(JSON.parse(JSON.stringify(lista)))).toEqual(lista);
  });
  it("markerar bara ett faktiskt sparat förslag även om titeln har bearbetats", () => {
    expect(sparatMalforslag("valt", [{ malforslagId: "valt" }])).toBe(true);
    expect(sparatMalforslag("annat", [{ malforslagId: "valt" }, null])).toBe(false);
    expect(sparatMalforslag("valt", [])).toBe(false);
  });
  it("behåller förslag med ordagrann förankring i gruppens fokusområde", () => {
    expect(
      granskaMalforslag({ forslag: [f], komplettering: "" }, underlag, new Set(["a"])).forslag[0]
        .underlag[0].text,
    ).toBe(underlag[0].text);
  });
  it("avvisar påhittad förankring", () => {
    expect(
      granskaMalforslag(
        {
          forslag: [{ ...f, kallor: [{ id: "fokus:1", citat: "95 procent är otrygga" }] }],
          komplettering: "",
        },
        underlag,
        new Set(["a"]),
      ).forslag,
    ).toEqual([]);
  });
  it("tomt underlag ger komplettering och inga mål", () => {
    const r = granskaMalforslag({ forslag: [f], komplettering: "" }, [], new Set(["a"]));
    expect(r.forslag).toEqual([]);
    expect(r.komplettering.length).toBeGreaterThan(0);
  });
  it("accepterar inte ett affärsmål utanför tillåtna val", () => {
    expect(
      granskaMalforslag({ forslag: [f], komplettering: "" }, underlag, new Set(["annat"])).forslag,
    ).toEqual([]);
  });
  it("överför både målformulering och beskrivning till redigerbar text", () => {
    expect(malforslagTillText(f)).toBe(
      "Hyresgästerna känner sig trygga på gården.\n\nUtgå från gruppens resonemang.",
    );
  });
});
