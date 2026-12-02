import { describe, it, expect } from "vitest";
import { aktivtIkSteg } from "@/lib/ik-process";

describe("aktivtIkSteg", () => {
  it("januari är Planera kontroller", () => expect(aktivtIkSteg(0)).toBe("planera"));
  it("februari är Besluta", () => expect(aktivtIkSteg(1)).toBe("besluta"));
  it("mars till september är Kontrollera", () => {
    for (let m = 2; m <= 8; m++) expect(aktivtIkSteg(m)).toBe("kontrollera");
  });
  it("oktober och november är Identifiera", () => {
    expect(aktivtIkSteg(9)).toBe("identifiera");
    expect(aktivtIkSteg(10)).toBe("identifiera");
  });
  it("december är Bereda", () => expect(aktivtIkSteg(11)).toBe("bereda"));
});
