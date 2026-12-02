import { sparaFil } from "@/lib/spara-fil";
import { Document, Packer, Paragraph, TextRun, Footer, PageNumber, Table, TableRow, TableCell, WidthType, BorderStyle, ShadingType, AlignmentType } from "docx";
import { jsPDF } from "jspdf";
import { planrader, type Planrad, type Planunderlag } from "./enhetsplan";

export async function skapaPlanfil(u: Planunderlag, format: "word" | "pdf") {
  const rader = planrader(u);
  if (format === "word") {
    const BLA = "222423", ROD = "CF0035", LJUS = "F7EFE8", LINJE = "E6DCD3", GRA = "6B6560", TEAL = "1E6964";
    const W = 9706, ETIKETT = 2900;
    const kant = { style: BorderStyle.SINGLE, size: 4, color: LINJE };
    const ingen = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
    const cell = (text: string, w: number, label: boolean) => new TableCell({
      width: { size: w, type: WidthType.DXA }, margins: { top: 110, bottom: 110, left: 160, right: 160 },
      shading: label ? { fill: LJUS, type: ShadingType.CLEAR, color: "auto" } : undefined,
      borders: { top: kant, bottom: kant, left: ingen, right: ingen },
      children: [new Paragraph({ children: [new TextRun({ text, bold: label, color: label ? GRA : BLA, size: 20 })] })],
    });
    const children: (Paragraph | Table)[] = [];
    let grupp: Planrad[] = []; let forstaMal = true;
    const tom = () => {
      if (!grupp.length) return;
      children.push(new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [ETIKETT, W - ETIKETT],
        rows: grupp.map((f) => new TableRow({ cantSplit: true, children: [cell(f.etikett ?? "", ETIKETT, true), cell(f.varde ?? "", W - ETIKETT, false)] })) }));
      children.push(new Paragraph({ spacing: { after: 200 }, children: [] }));
      grupp = [];
    };
    for (const r of rader) {
      if (r.typ === "falt") { grupp.push(r); continue; }
      tom();
      if (r.typ === "titel") children.push(
        new Paragraph({ spacing: { after: 80 }, children: [new TextRun({ text: "Organisationen · RODRET", bold: true, size: 18, color: ROD, characterSpacing: 40 })] }),
        new Paragraph({ spacing: { after: 160 }, border: { bottom: { style: BorderStyle.SINGLE, size: 24, color: ROD, space: 10 } }, children: [new TextRun({ text: r.text, bold: true, size: 44, color: BLA })] }));
      else if (r.typ === "ingress") children.push(new Paragraph({ spacing: { after: 60 }, children: [new TextRun({ text: r.text, size: 22, color: GRA })] }));
      else if (r.typ === "mal") {
        children.push(new Paragraph({ pageBreakBefore: !forstaMal, keepNext: true, spacing: { before: forstaMal ? 600 : 0, after: 60 },
          children: [new TextRun({ text: r.nr ?? "", bold: true, size: 20, color: ROD, characterSpacing: 30 })] }));
        children.push(new Paragraph({ keepNext: true, spacing: { after: 280 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: ROD, space: 8 } },
          children: [new TextRun({ text: r.varde ?? r.text, bold: true, size: 34, color: BLA })] }));
        forstaMal = false;
      } else if (r.typ === "h2") children.push(new Paragraph({ keepNext: true, spacing: { before: 400, after: 160 },
        border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: LINJE, space: 4 } },
        children: [new TextRun({ text: r.text.toUpperCase(), bold: true, size: 20, color: TEAL, characterSpacing: 30 })] }));
      else if (r.typ === "h3") children.push(new Paragraph({ keepNext: true, spacing: { before: 280, after: 120 },
        children: [...(r.nr ? [new TextRun({ text: ` ${r.nr} `, bold: true, size: 22, color: "FFFFFF", shading: { fill: ROD, type: ShadingType.CLEAR, color: "auto" } }), new TextRun({ text: "  ", size: 24 })] : []),
          new TextRun({ text: r.varde ?? r.text, bold: true, size: 24, color: BLA })] }));
      else for (const text of r.text.split("\n")) children.push(new Paragraph({ spacing: { after: 140, line: 340 }, children: [new TextRun({ text, size: 22, color: BLA })] }));
    }
    tom();
    const doc = new Document({
      styles: { default: { document: { run: { font: "Arial", size: 22 } } } },
      sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1200, bottom: 1100, left: 1100, right: 1100 } } },
        footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: "Organisationen · Rodret · Sida ", size: 16, color: GRA }), new TextRun({ children: [PageNumber.CURRENT], size: 16, color: GRA })] })] }) },
        children,
      }],
    });
    const raw = await Packer.toBlob(doc);
    return new Blob([raw], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  }
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  await Promise.all(([ ["DejaVuSerif.ttf", "normal"], ["DejaVuSerif-Bold.ttf", "bold"] ] as const).map(async ([file, style]) => {
    const response = await fetch(`/fonts/${file}`);
    if (!response.ok) throw new Error("Dokumentets typsnitt kunde inte hämtas.");
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte);
    pdf.addFileToVFS(file, btoa(binary)); pdf.addFont(file, "Plan", style);
  }));
  let y = 20;
  let forsta = true;
  for (const r of rader) {
    if (r.typ === "mal") { if (!forsta) { pdf.addPage(); y = 20; } forsta = false; }
    const rubrik = r.typ === "titel" || r.typ === "mal" || r.typ === "h2" || r.typ === "h3";
    const size = r.typ === "titel" ? 20 : r.typ === "mal" ? 16 : r.typ === "h2" ? 12.5 : r.typ === "h3" ? 11.5 : 11;
    const height = size * 0.48;
    pdf.setFont("Plan", rubrik ? "bold" : "normal"); pdf.setFontSize(size);
    const farg: [number, number, number] = r.typ === "h2" ? [30, 105, 100] : r.typ === "falt" ? [80, 76, 72] : [34, 36, 35];
    pdf.setTextColor(...farg);
    const lines = pdf.splitTextToSize(r.typ === "h2" ? r.text.toUpperCase() : r.typ === "mal" ? (r.varde ?? r.text) : r.text, 180) as string[];
    if (y + Math.min(lines.length, 3) * height + (rubrik ? 12 : 0) > 275) { pdf.addPage(); y = 20; }
    if (r.typ === "h2") y += 5; if (r.typ === "h3") y += 2;
    if (r.typ === "mal") { pdf.setFontSize(9.5); pdf.setTextColor(207, 0, 53); pdf.text(r.nr ?? "", 15, y); y += 6; pdf.setFontSize(size); pdf.setTextColor(...farg); }
    for (const line of lines) { if (y > 275) { pdf.addPage(); y = 20; } pdf.text(line, 15, y); y += height; }
    if (r.typ === "mal") { pdf.setDrawColor(207, 0, 53); pdf.setLineWidth(0.6); pdf.line(15, y - 2, 195, y - 2); y += 3; }
    y += rubrik ? 5 : r.typ === "falt" ? 2 : 3.5;
  }
  for (let i = 1; i <= pdf.getNumberOfPages(); i++) { pdf.setPage(i); pdf.setFont("Plan", "normal"); pdf.setFontSize(9); pdf.setTextColor(107, 101, 96); pdf.text(`Organisationen · Rodret · ${i} / ${pdf.getNumberOfPages()}`, 15, 287); }
  return new Blob([pdf.output("arraybuffer")], { type: "application/pdf" });
}

export async function hamtaPlanfil(blob: Blob, namn: string) {
  await sparaFil(blob, namn);
}
