import { describe, expect, it } from "vitest";
import { filandelse } from "./spara-fil";

describe("filandelse", () => {
  it("ger .pptx för PowerPoint-filer utan ändelse i namnet", () => {
    expect(filandelse("application/vnd.openxmlformats-officedocument.presentationml.presentation", "Malens-helhetsbild-2027")).toBe(".pptx");
  });
  it("ger .docx för Word-filer även när filen saknar typ men namnet har ändelse", () => {
    expect(filandelse("", "rapport.docx")).toBe(".docx");
  });
  it("ger .pdf för PDF", () => {
    expect(filandelse("application/pdf", "plan")).toBe(".pdf");
  });
});
