import { describe, expect, it } from "vitest";
import { planmal, planrader, type Planunderlag } from "./enhetsplan";

describe("enhetens planexport", () => {
  const mal = [{ enhet_id: "egen", ar: 2027 }, { enhet_id: "barn", ar: 2027 }, { enhet_id: "annan", ar: 2027 }, { enhet_id: "egen", ar: 2026 }];
  const val = { enhetId: "egen", ar: 2027, underenheter: false, grenIds: new Set(["egen", "barn"]), period: null };
  it("tar bara enhetens egna mål som standard", () => { expect(planmal(mal, val)).toEqual([mal[0]]); });
  it("tar underenheterna först efter aktivt val utan att ta andra grenar", () => { expect(planmal(mal, { ...val, underenheter: true })).toEqual([mal[0], mal[1]]); });
  it("tar endast valt år", () => { expect(planmal(mal, { ...val, ar: 2026 })).toEqual([mal[3]]); });
  it("lämnar ut mål utanför aktuell vy även vid explicit enhetsval", () => { expect(planmal(mal, { ...val, enhetId: "annan" })).toEqual([]); });
  const underlag = { namn: "Enheten", ar: 2027, period: "T1", underenheter: false,
    mal: [{ id: "m", enhet_id: "egen", ar: 2027, titel: "Mål", status: "utkast" }],
    orgs: [], affars: [], omraden: [], delomraden: [], hallbarhet: [], profiler: [], ansvar: [], aktiviteter: [],
    matt: [{ id: "t", mal_id: "m", namn: "Nyckeltal", typ: "tal", riktning: "oka", frekvens: "T1", malvarde: 1234.56, utgangsvarde: 0 }],
    varden: [{ matt_id: "t", ar: 2027, period: "T1", varde: 7 }, { matt_id: "t", ar: 2027, period: "T2", varde: 99 }],
    uppfoljningar: [],
  } as unknown as Planunderlag;
  it("tar bara valt periodutfall", () => { const r = planrader(underlag).map((r) => r.text); expect(r).toContain("Utfall Prognos T1: 7"); expect(r.some((s) => s.includes("99"))).toBe(false); });
  it("utelämnar alla utfall när uppföljning inte valts", () => { expect(planrader({ ...underlag, period: null }).some((r) => r.text.startsWith("Utfall"))).toBe(false); });
  it("tar med budgetkommentaren även när planen saknar mål och periodutfall", () => {
    const r = planrader({ ...underlag, mal: [], period: null, budgetkommentarer: [{ enhet_id: "egen", kommentar: "<p>Vi prioriterar ordinarie bemanning.</p>", klarmarkerad_at: null, updated_at: "2026-11-25T10:23:00Z" }] });
    expect(r.some((rad) => rad.text === "Vi prioriterar ordinarie bemanning.")).toBe(true);
    expect(r.some((rad) => rad.etikett === "Budgetkommentarens status" && rad.varde === "Sparat utkast")).toBe(true);
  });
  it("numrerar mål och aktiviteter, men inte ett ensamt nyckeltal", () => {
    const r = planrader({ ...underlag, aktiviteter: [{ id: "a1", mal_id: "m", titel: "Första", status: "ej_paborjad" }, { id: "a2", mal_id: "m", titel: "Andra", status: "ej_paborjad" }] as never });
    expect(r.find((x) => x.typ === "mal")?.nr).toBe("MÅL 1");
    expect(r.filter((x) => x.typ === "h3").map((x) => x.nr)).toEqual([undefined, "1", "2"]);
  });
});
