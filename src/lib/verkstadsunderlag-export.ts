import { sparaFil } from "@/lib/spara-fil";
import { orgStilar } from "./org-dokument";
import { Document, Packer, Paragraph, TextRun, HeadingLevel, LevelFormat, Footer, PageNumber } from "docx";
import { jsPDF } from "jspdf";
import { FRAGOR, PAVERKAN_LABEL, FOKUS_KATEGORIER, fokusKategori } from "./malverkstan";
import type { Planeringssession, Planeringsforslag, Planeringstolkning, Planeringsinspel } from "./malverkstan";
import { rikTextTillPlain } from "./rik-text";

export type Verkstadsunderlag = {
  session: Planeringssession;
  inspel: Planeringsinspel[];
  forflyttning: Planeringsforslag[];
  tolkningar: Planeringstolkning[];
  affarsmal: { id: string; titel: string }[];
};
type Rad = { text: string; typ: "h1" | "h2" | "text" | "svar" };

export function underlagsRader(u: Verkstadsunderlag): Rad[] {
  const r: Rad[] = [];
  const add = (text: string | null | undefined, typ: Rad["typ"] = "text") => {
    for (const rad of rikTextTillPlain(text).split(/\n/).filter((t) => t.trim())) r.push({ text: rad, typ });
  };
  add("Era fokusområden", "h1");
  add("Fokusområdena har ingen sparad koppling till enskilda svar. Dokumentet innehåller hela gruppens underlag, inte verifierade källor för varje fokusområde.");
  for (const k of FOKUS_KATEGORIER) {
    add(k.titel, "h2");
    const lista = (u.session.fokusomraden ?? []).filter((f) => fokusKategori(f) === k.key);
    if (!lista.length) add("Inga fokusområden.");
    for (const f of lista) { add(f.titel, "h2"); add(f.beskrivning); }
  }
  for (const [typ, titel, sammanfattning] of [
    ["nulage", "Nuläge", u.session.nulage_text],
    ["onskat", "Önskat läge", u.session.onskat_lage],
  ] as const) {
    add(titel, "h1"); add("Gemensam sammanfattning", "h2"); add(sammanfattning || "Ingen sammanfattning skriven.");
    add("Allas inspel – originalsvar", "h2");
    const lista = u.inspel.filter((i) => i.typ === typ);
    const nyckel = (i: Planeringsinspel) => (i.pastaende_nyckel ?? "").split(":").pop();
    const grupper = [...FRAGOR[typ].map((f) => ({ fraga: f.fraga, svar: lista.filter((i) => nyckel(i) === f.nyckel) })),
      { fraga: "Övrigt", svar: lista.filter((i) => !FRAGOR[typ].some((f) => nyckel(i) === f.nyckel)) }];
    if (!lista.length) add("Inga inspel.");
    for (const g of grupper.filter((g) => g.svar.length)) {
      add(g.fraga, "h2");
      for (const s of g.svar) r.push({ text: s.text, typ: "svar" });
    }
  }
  add("Förflyttningen", "h1");
  for (const f of u.forflyttning) { add(f.titel, "h2"); add(f.motivering); }
  if (u.session.slutar_vi_gora) { add("Det här slutar vi göra", "h2"); add(u.session.slutar_vi_gora); }
  if (!u.forflyttning.length && !u.session.slutar_vi_gora) add("Inget sparat.");
  add("Vad kan vi påverka?", "h1");
  const tolkningar = u.tolkningar.filter((t) => t.paverkan || t.var_paverkar_vi || t.vad_gor_vi_redan || t.vad_behover_forandras || t.varfor_inte);
  if (!tolkningar.length) add("Inget ifyllt.");
  for (const t of tolkningar) {
    add(u.affarsmal.find((a) => a.id === t.affarsplansmal_id)?.titel ?? "Affärsmål", "h2");
    if (t.paverkan) add(PAVERKAN_LABEL[t.paverkan]);
    for (const [label, text] of [["Var påverkar vi?", t.var_paverkar_vi], ["Vad gör vi redan?", t.vad_gor_vi_redan], ["Vad behöver förändras?", t.vad_behover_forandras], ["Varför påverkar vi inte?", t.varfor_inte]]) {
      if (text) { add(label, "h2"); add(text); }
    }
  }
  add("Vad säger hyresgästerna?", "h1");
  add(`Enkätunderlag: ${u.session.hyresgast_omrade || "Hela organisationen"}`);
  if (u.session.hyresgast_analys) {
    add("Enkätens sammanfattning", "h2"); add(u.session.hyresgast_analys.sammanfattning);
    if (u.session.hyresgast_analys.period) add(`Period: ${u.session.hyresgast_analys.period}`);
  }
  add("Gruppens valda teman", "h2");
  if (!(u.session.hyresgast_fokus ?? []).length) add("Inga punkter valda.");
  for (const h of u.session.hyresgast_fokus ?? []) { add(h.titel, "h2"); add(h.varfor); }
  return r;
}

export function laddaUnderlagsfil(blob: Blob, filnamn: string) {
  return sparaFil(blob, filnamn);
}

export async function skapaUnderlagsfiler(u: Verkstadsunderlag) {
  const rader = underlagsRader(u);
  const meta = `${u.session.titel} · Verksamhetsår ${u.session.ar}`;
  const barn: Paragraph[] = [new Paragraph({ heading: HeadingLevel.TITLE, text: "Hela gruppens underlag" }), new Paragraph(meta)];
  for (const r of rader) {
    const delar = r.text.split(/\n/);
    for (const [i, text] of delar.entries()) barn.push(new Paragraph({
      heading: r.typ === "h1" ? HeadingLevel.HEADING_1 : r.typ === "h2" ? HeadingLevel.HEADING_2 : undefined,
      numbering: r.typ === "svar" && i === 0 ? { reference: "svar", level: 0 } : undefined,
      spacing: { after: 120 },
      children: [new TextRun(text)],
    }));
  }
  const doc = new Document({
    styles: orgStilar,
    numbering: { config: [{ reference: "svar", levels: [{ level: 0, format: LevelFormat.BULLET, text: "•", style: { paragraph: { indent: { left: 360, hanging: 180 } } } }] }] },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } },
      footers: { default: new Footer({ children: [new Paragraph({ children: [new TextRun("Rodret · Sida "), new TextRun({ children: [PageNumber.CURRENT] })] })] }) }, children: barn }],
  });
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  for (const [file, style] of [["DejaVuSerif.ttf", "normal"], ["DejaVuSerif-Bold.ttf", "bold"]] as const) {
    const response = await fetch(`/fonts/${file}`);
    if (!response.ok) throw new Error("Dokumentets typsnitt kunde inte hämtas.");
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    pdf.addFileToVFS(file, btoa(binary)); pdf.addFont(file, "Underlag", style);
  }
  let y = 20;
  const page = () => { pdf.addPage(); y = 20; };
  const text = (r: Rad) => {
    const size = r.typ === "h1" ? 16 : r.typ === "h2" ? 12 : 10;
    const lineHeight = size * 0.48;
    const bold = r.typ === "h1" || r.typ === "h2";
    pdf.setFont("Underlag", bold ? "bold" : "normal"); pdf.setFontSize(size);
    const x = r.typ === "svar" ? 20 : 15;
    const lines = pdf.splitTextToSize(r.text, 195 - x) as string[];
    const tarvligPlats = bold ? lines.length * lineHeight + 16 : Math.min(lines.length, 3) * lineHeight;
    if (y + tarvligPlats > 275) page();
    if (r.typ === "svar") pdf.text("•", 15, y);
    for (const line of lines) { if (y > 275) page(); pdf.text(line, x, y); y += lineHeight; }
    y += bold ? 4 : 2.5;
  };
  text({ typ: "h1", text: "Hela gruppens underlag" }); text({ typ: "text", text: meta }); y += 3;
  for (const r of rader) text(r);
  for (let n = 1; n <= pdf.getNumberOfPages(); n++) {
    pdf.setPage(n); pdf.setFont("Underlag", "normal"); pdf.setFontSize(9);
    pdf.text(`Rodret · ${n} / ${pdf.getNumberOfPages()}`, 15, 287);
  }
  return { word: await Packer.toBlob(doc), pdf: pdf.output("blob"), namn: `Underlag_${u.session.titel.replace(/[^\p{L}\p{N}]+/gu, "_")}_${u.session.ar}` };
}