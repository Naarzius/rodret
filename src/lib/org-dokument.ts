// Gemensam Organisationen-design för Word-dokument som Rodret skapar (färger enligt Organisationen:s grafiska manual).
export const ORG_FARG = { rod: "CF0035", ink: "222423", teal: "1E6964", gra: "6B6560", cream: "F7EFE8", linje: "E6DCD3" };
const rubrik = (id: string, name: string, size: number, color: string, before: number, after: number, outlineLevel: number) => ({
  id, name, basedOn: "Normal", next: "Normal", quickFormat: true,
  run: { font: "Arial", bold: true, size, color },
  paragraph: { keepNext: true, spacing: { before, after }, outlineLevel },
});
export const orgStilar = {
  default: { document: { run: { font: "Arial", size: 22, color: ORG_FARG.ink }, paragraph: { spacing: { line: 320, after: 120 } } } },
  paragraphStyles: [
    { ...rubrik("Heading1", "Heading 1", 34, ORG_FARG.ink, 400, 200, 0), paragraph: { keepNext: true, spacing: { before: 400, after: 200 }, outlineLevel: 0, border: { bottom: { style: "single" as const, size: 12, color: ORG_FARG.rod, space: 6 } } } },
    rubrik("Heading2", "Heading 2", 26, ORG_FARG.teal, 320, 140, 1),
    rubrik("Heading3", "Heading 3", 23, ORG_FARG.ink, 240, 100, 2),
    rubrik("Title", "Title", 44, ORG_FARG.ink, 0, 200, 0),
  ],
};
