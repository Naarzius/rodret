import { describe, expect, it } from "vitest";
import { foraldraSida, harTidigareSteg } from "./tillbaka";

describe("tillbaka", () => {
  it("går ett steg upp, inte till startsidan", () => {
    expect(foraldraSida("/affarsplan/granskning/dialog")).toBe("/affarsplan/granskning");
    expect(foraldraSida("/mal")).toBe("/hem");
  });
  it("backar bara när det finns ett tidigare steg i Rodret", () => {
    expect(harTidigareSteg({ __TSR_index: 0 })).toBe(false);
    expect(harTidigareSteg({ __TSR_index: 3 })).toBe(true);
  });
});
