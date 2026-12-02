import { describe, it, expect } from "vitest";
import { granskningsAntal } from "./enhetsgranskning-regler";
describe("enhetsgranskning", () => {
  it("räknar inskickade mål separat", () => {
    expect(granskningsAntal([{status:"inskickad",avvisad_kommentar:null},{status:"utkast",avvisad_kommentar:null}]).attGranska).toBe(1);
  });
  it("tar med återlämnade utkast men inte vanliga utkast", () => {
    expect(granskningsAntal([{status:"utkast",avvisad_kommentar:"Förtydliga"},{status:"utkast",avvisad_kommentar:null},{status:"avvisad",avvisad_kommentar:"Omformulera"}]).komplettering).toBe(2);
  });
  it("godkända mål räknas oberoende av tidigare återkoppling", () => {
    expect(granskningsAntal([{status:"godkand",avvisad_kommentar:"Tidigare feedback"}])).toEqual({attGranska:0,komplettering:0,godkanda:1});
  });
});