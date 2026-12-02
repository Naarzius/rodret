import { describe, expect, it } from "vitest";
import { raknaMalinnehall } from "./malinnehall";

describe("målens registrerade innehåll", () => {
  const rader = [
    { id: "utkast", nyckeltal: 0, aktiviteter: 0 },
    { id: "inskickat", nyckeltal: 0, aktiviteter: 3 },
    { id: "godkant", nyckeltal: 2, aktiviteter: 1 },
    { id: "aterlamnat", nyckeltal: 1, aktiviteter: 0 },
  ];
  it("räknar mål utan nyckeltal, inklusive utkast", () => {
    const r = raknaMalinnehall(rader);
    expect(r.totalt).toBe(4);
    expect(r.utanNyckeltal.map((m) => m.id)).toEqual(["utkast", "inskickat"]);
    expect(r.andelUtanNyckeltal).toBe(50);
  });
  it("räknar mål utan aktiviteter även om de har nyckeltal", () => {
    const r = raknaMalinnehall(rader);
    expect(r.utanAktiviteter.map((m) => m.id)).toEqual(["utkast", "aterlamnat"]);
    expect(r.andelUtanAktiviteter).toBe(50);
  });
  it("kräver både nyckeltal och aktiviteter för båda-gruppen", () => {
    const r = raknaMalinnehall(rader);
    expect(r.medBada.map((m) => m.id)).toEqual(["godkant"]);
    expect(r.andelMedBada).toBe(25);
  });
  it("tar med mål med noll poster i snitten", () => {
    const r = raknaMalinnehall(rader);
    expect(r.snittNyckeltal).toBe(0.75);
    expect(r.snittAktiviteter).toBe(1);
  });
  it("räknar endast det valda underlaget", () => {
    const r = raknaMalinnehall(rader.filter((m) => m.id === "godkant"));
    expect(r.totalt).toBe(1);
    expect(r.andelMedBada).toBe(100);
    expect(r.snittNyckeltal).toBe(2);
  });
  it("hanterar en tom enhet utan ogiltiga procent eller snitt", () => {
    const r = raknaMalinnehall([]);
    expect(r.totalt).toBe(0);
    expect(r.andelUtanNyckeltal).toBe(0);
    expect(r.snittAktiviteter).toBe(0);
  });
});