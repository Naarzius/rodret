import { describe, expect, it } from "vitest";
import { kanAndraMal, nyaMalAndringar, inskickningsPatch } from "./mal-redigering";

describe("målkomplettering", () => {
  it("komplettering bevarar inskickad status och ursprunglig inskickningstid", () => {
    const ursprung = { status: "inskickad", inskickad_at: "2026-11-20T08:00:00Z" };
    expect({ ...ursprung, ...inskickningsPatch(ursprung.status, true, "2026-11-26T08:00:00Z") }).toEqual(ursprung);
  });
  it("ett återöppnat mål kan skickas in på nytt", () => {
    expect(inskickningsPatch("avvisad", true, "2026-11-26T08:00:00Z")).toEqual({ status: "inskickad", inskickad_at: "2026-11-26T08:00:00Z" });
  });
  it("inskickade mål kan kompletteras med befintlig rätt", () => {
    expect(kanAndraMal("inskickad", false, true)).toBe(true);
  });
  it("enhetens målredigerare kan ändra godkända mål under året", () => {
    expect(kanAndraMal("godkand", false, true)).toBe(true);
  });
  it("godkännande ger inte redigeringsrätt till andra", () => {
    expect(kanAndraMal("godkand", false, false)).toBe(false);
  });
  it("ändringar bevarar godkännande och tidigare inskickningstid", () => {
    const ursprung = { status: "godkand", inskickad_at: "2026-11-20T08:00:00Z" };
    expect({ ...ursprung, ...inskickningsPatch(ursprung.status, true, "2026-11-26T08:00:00Z") }).toEqual(ursprung);
  });
  it("öppnade mål kan kompletteras igen", () => {
    expect(kanAndraMal("avvisad", false, true)).toBe(true);
  });
  it("status ger aldrig mer behörighet", () => {
    expect(kanAndraMal("inskickad", false, false)).toBe(false);
  });
  it("avslutade mål är fortfarande låsta", () => {
    expect(kanAndraMal("inskickad", true, true)).toBe(false);
  });
  it("visar innehållsändringar efter återkopplingen, inte statusändringar", () => {
    expect(nyaMalAndringar([
      { falt: "matt", created_at: "2026-11-26T09:00:00Z" },
      { falt: "status", created_at: "2026-11-26T09:00:00Z" },
      { falt: "titel", created_at: "2026-11-25T09:00:00Z" },
    ], "2026-11-26T08:00:00Z")).toEqual([{ falt: "matt", created_at: "2026-11-26T09:00:00Z" }]);
  });
});