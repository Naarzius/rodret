import { Paragraph, TextRun } from "docx";
import { rikTextTillBlock } from "./rik-text";

/**
 * Gör om sparad rik text (fetstil, kursiv, rubriker, listor) till Word-stycken
 * så att formateringen följer med i exporten.
 */
export function rikTextParagrafer(
  text: string | null | undefined,
  opts: { farg?: string; rubrikFarg?: string; size?: number; font?: string } = {},
): Paragraph[] {
  const font = opts.font ?? "Calibri";
  const size = opts.size ?? 20;
  const farg = opts.farg ?? "333333";
  const rubrikFarg = opts.rubrikFarg ?? farg;

  return rikTextTillBlock(text).map((b) => {
    const arRubrik = b.typ === "rubrik" || b.typ === "underrubrik";
    const runs = b.runs.map(
      (r) =>
        new TextRun({
          text: r.text,
          bold: arRubrik ? true : r.bold,
          italics: r.italic,
          underline: r.underline ? {} : undefined,
          size: b.typ === "rubrik" ? size + 4 : b.typ === "underrubrik" ? size + 2 : size,
          color: arRubrik ? rubrikFarg : farg,
          font,
        }),
    );

    if (b.typ === "punkt" || b.typ === "numrerad") {
      return new Paragraph({
        spacing: { before: 40, after: 40 },
        indent: { left: 360, hanging: 180 },
        children: [
          new TextRun({ text: b.typ === "punkt" ? "• " : "– ", size, color: farg, font }),
          ...runs,
        ],
      });
    }

    return new Paragraph({
      spacing: arRubrik ? { before: 160, after: 60 } : { before: 60, after: 60 },
      children: runs,
    });
  });
}
