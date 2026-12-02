import { describe, expect, it } from "vitest";
import { europeisktTal, tolkaTal, normaliseraMatt, talSchema } from "./sifferformat";

describe("europeiska och amerikanska tal", () => {
  it.each([
    ["1,0", 1], ["1.0", 1], ["1 234,56", 1234.56], ["1.234,56", 1234.56],
    ["1,234.56", 1234.56], ["1,234", 1.234], ["1.234", 1234],
    ["1.234.567", 1234567], ["1,234,567", 1234567], ["−1\u202f234,56", -1234.56],
    ["0", 0], ["1234.567", 1234.567], ["1234,567", 1234.567],
  ])("%s blir %s", (input, value) => expect(tolkaTal(input)).toBe(value));
  it("normaliserar amerikansk inmatning till europeisk spartext", () => {
    expect(europeisktTal("1,234.56")).toBe("1234,56");
    expect(europeisktTal("1.234")).toBe("1234");
    expect(europeisktTal("1,234")).toBe("1,234");
  });
  it("normaliserar mål, utgångsvärde och delmål utan omtolkning", () => {
    const rows = normaliseraMatt([{ malvarde: "1,234.56", utgangsvarde: "1.234", delmal: [{ period: "T1", varde: "1,234" }] }]);
    expect(rows[0]).toEqual({ malvarde: "1234,56", utgangsvarde: "1234", delmal: [{ period: "T1", varde: "1,234" }] });
    expect(normaliseraMatt(rows)).toEqual(rows);
  });
  it.each(["12,34.56", "1 23", "1,2,3", "1.2.3", "1e3", "12 kg", "Infinity", "<script>"])("avvisar %s på både klient och server", (input) => {
    expect(() => tolkaTal(input)).toThrow();
    expect(talSchema.safeParse(input).success).toBe(false);
  });
  it("tomt är null, aldrig noll", () => expect(tolkaTal(" ")).toBeNull());
  it("numeriska sparade värden ändras inte av europeisk tolkningsprioritet", () => {
    expect(tolkaTal(1.234)).toBe(1.234);
    expect(europeisktTal(1.234)).toBe("1,234");
  });
});
import { forslagsTal } from "./sifferformat";
describe("forslagsTal", () => {
  it("tömmer ogiltiga föreslagna värden", () => { expect(forslagsTal("≥ 80 %")).toBe(""); });
  it("behåller giltiga tal i europeisk form", () => { expect(forslagsTal("1.5")).toBe("1,5"); });
});
