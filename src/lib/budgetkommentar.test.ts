import { describe, expect, it } from "vitest";
import { BUDGET_MALL, budgetStatus, harBudgetInnehall, laggTillBudgetRubriker } from "./budgetkommentar";

describe("budgetkommentar", () => {
  it("tomma stödrubriker är inte ett eget svar", () => {
    expect(harBudgetInnehall(BUDGET_MALL)).toBe(false);
    expect(harBudgetInnehall("<p>&nbsp;<br /></p>")).toBe(false);
    expect(harBudgetInnehall(BUDGET_MALL + "<p>Vi prioriterar ordinarie bemanning.</p>")).toBe(true);
  });
  it("stödrubriker bevarar egen text och dubblas inte", () => {
    const text = "Vi prioriterar ordinarie bemanning.";
    const ut = laggTillBudgetRubriker(text);
    expect(ut).toContain(text);
    expect(laggTillBudgetRubriker(ut)).toBe(ut);
  });
  it("status skiljer saknad kommentar, sparat utkast och klarmarkerad kommentar", () => {
    expect(budgetStatus(BUDGET_MALL, "2026-11-25")).toBe("saknas");
    expect(budgetStatus("Egen budgetkommentar", null)).toBe("utkast");
    expect(budgetStatus("Egen budgetkommentar", "2026-11-25")).toBe("klar");
  });
});