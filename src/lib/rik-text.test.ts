import { describe, it, expect } from "vitest";
import { rikTextTillPlain } from "./rik-text";

describe("rikTextTillPlain", () => {
  it("gör <br /> till radbrytningar", () => {
    expect(rikTextTillPlain("a:<br />- b<br />- c")).toBe("a:\n- b\n- c");
  });
  it("tar bort &nbsp; och tomma div", () => {
    expect(rikTextTillPlain("föreskrifter.&nbsp;<div>&nbsp;</div>")).toBe("föreskrifter.");
  });
  it("tar bort <p>-taggar", () => {
    expect(rikTextTillPlain("<p>organisation.</p>")).toBe("organisation.");
  });
  it("avkodar &nbsp; i vanlig text", () => {
    expect(rikTextTillPlain("a&nbsp;b")).toBe("a b");
  });
});
