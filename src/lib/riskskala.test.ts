import { describe, it, expect, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { kvalificerarForPlan, rikstniva, SANNOLIKHET_SKALA, KONSEKVENS_SKALA } from "./internkontroll";

describe("Organisationen:s riskskala", () => {
  it("riskvärde 8 kvalificerar inte till planen", () => expect(kvalificerarForPlan(2, 4)).toBe(false));
  it("riskvärde 9 kvalificerar till planen", () => expect(kvalificerarForPlan(3, 3)).toBe(true));
  it("riskvärde 8 är inte hög nivå", () => expect(rikstniva(4, 2)).toBe("medium"));
  it("benämningar följer dokumentet", () => {
    expect(SANNOLIKHET_SKALA[4].namn).toBe("Sannolik");
    expect(KONSEKVENS_SKALA[2].namn).toBe("Lindrig/kännbar");
  });
});
