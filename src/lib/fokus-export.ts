import { sparaFil } from "@/lib/spara-fil";
import { orgStilar } from "./org-dokument";
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
import { jsPDF } from "jspdf";
import { FOKUS_KATEGORIER, fokusKategori, type Fokusomrade } from "./malverkstan";

type Underlag = { enhetNamn: string; titel: string; ar: number; fokus: Fokusomrade[] };

const filnamn = (u: Underlag, ext: string) =>
  `Fokusomraden_${u.enhetNamn.replace(/[^\p{L}\p{N}]+/gu, "_")}_${u.ar}.${ext}`;

const ladda = (blob: Blob, namn: string) => sparaFil(blob, namn);

export async function exporteraFokusWord(u: Underlag) {
  const barn: Paragraph[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun("Era fokusområden")] }),
    new Paragraph({
      children: [new TextRun({ text: `${u.enhetNamn} · ${u.titel} · ${new Date().toLocaleDateString("sv-SE")}`, color: "666666" })],
    }),
  ];
  for (const k of FOKUS_KATEGORIER) {
    const lista = u.fokus.filter((f) => fokusKategori(f) === k.key);
    barn.push(new Paragraph({ heading: HeadingLevel.HEADING_1, spacing: { before: 360 }, children: [new TextRun(k.titel)] }));
    if (!lista.length) {
      barn.push(new Paragraph({ children: [new TextRun({ text: "Inga fokusområden.", italics: true })] }));
      continue;
    }
    lista.forEach((f, i) => {
      barn.push(new Paragraph({ spacing: { before: 200 }, children: [new TextRun({ text: `${i + 1}. ${f.titel}`, bold: true })] }));
      barn.push(new Paragraph({ children: [new TextRun({ text: "Varför: ", bold: true }), new TextRun(f.beskrivning)] }));
    });
  }
  const doc = new Document({
    styles: orgStilar,
    sections: [{ children: barn }],
  });
  ladda(await Packer.toBlob(doc), filnamn(u, "docx"));
}

export function exporteraFokusPdf(u: Underlag) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const bredd = 180;
  let y = 20;
  const rad = (text: string, size: number, stil: "normal" | "bold" = "normal", mellan = 2) => {
    pdf.setFont("helvetica", stil);
    pdf.setFontSize(size);
    const rader = pdf.splitTextToSize(text, bredd) as string[];
    for (const r of rader) {
      if (y > 280) { pdf.addPage(); y = 20; }
      pdf.text(r, 15, y);
      y += size * 0.45;
    }
    y += mellan;
  };
  rad("Era fokusområden", 20, "bold");
  rad(`${u.enhetNamn} · ${u.titel} · ${new Date().toLocaleDateString("sv-SE")}`, 10, "normal", 6);
  for (const k of FOKUS_KATEGORIER) {
    const lista = u.fokus.filter((f) => fokusKategori(f) === k.key);
    rad(k.titel, 14, "bold", 3);
    if (!lista.length) rad("Inga fokusområden.", 10, "normal", 5);
    lista.forEach((f, i) => {
      rad(`${i + 1}. ${f.titel}`, 11, "bold", 1);
      rad(`Varför: ${f.beskrivning}`, 10, "normal", 4);
    });
    y += 3;
  }
  pdf.save(filnamn(u, "pdf"));
}
