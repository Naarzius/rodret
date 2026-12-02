import { describe, expect, it } from "vitest";
import { rensaRiskmalforslag } from "./riskmalforslag";

describe("rensaRiskmalforslag", () => {
  it("tar bort påhittade mål och dubbletter", () => {
    const r = rensaRiskmalforslag(
      [{ malId: "a", motivering: "x" }, { malId: "zz", motivering: "y" }, { malId: "a", motivering: "z" }],
      ["a", "b"],
    );
    expect(r.map((x) => x.malId)).toEqual(["a"]);
  });
  it("ger högst fem förslag", () => {
    const ids = ["1", "2", "3", "4", "5", "6"];
    expect(rensaRiskmalforslag(ids.map((malId) => ({ malId, motivering: "m" })), ids)).toHaveLength(5);
  });
});
