import { describe, expect, it } from "vitest";
import { enhetStatus, kanPaminnas } from "@/lib/riskinventering";

describe("riskinventering", () => {
  it("enhet utan risker är inte påbörjad", () => {
    expect(enhetStatus(0)).toBe("ej_paborjad");
    expect(enhetStatus(2)).toBe("paborjad");
  });
  it("påminnelse högst en gång per dag", () => {
    const nu = new Date("2026-12-01T12:00:00Z");
    expect(kanPaminnas(null, nu)).toBe(true);
    expect(kanPaminnas("2026-12-01T08:00:00Z", nu)).toBe(false);
    expect(kanPaminnas("2026-11-30T12:00:00Z", nu)).toBe(true);
  });
});
