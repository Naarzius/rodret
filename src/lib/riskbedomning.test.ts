import { describe, expect, it } from "vitest";
import { avvikerFranAi, behoverAvstamning, kraverMotivering } from "./riskbedomning";

describe("riskbedömning", () => {
  it("kräver motivering för riskvärde 6 och 8 men inte 4 eller 9", () => {
    expect(kraverMotivering(2, 3)).toBe(true);
    expect(kraverMotivering(2, 4)).toBe(true);
    expect(kraverMotivering(2, 2)).toBe(false);
    expect(kraverMotivering(3, 3)).toBe(false);
  });
  it("avviker när Rodret hamnar över gränsen men chefen under", () => {
    expect(avvikerFranAi(2, 4, 3, 3)).toBe(true);
    expect(avvikerFranAi(2, 2, 2, 3)).toBe(false);
    expect(avvikerFranAi(1, 2, 3, 2)).toBe(true);
  });
  it("risker över gränsen behöver ingen avstämning", () => {
    expect(behoverAvstamning(3, 3, 1, 1)).toBe(false);
    expect(behoverAvstamning(1, 1, 4, 4)).toBe(true);
  });
});
