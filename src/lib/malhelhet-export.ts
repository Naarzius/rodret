import { AlignmentType, ImageRun, BorderStyle, Document, HeadingLevel, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from "docx";
import { orgStilar } from "./org-dokument";
import { hamtaPlanfil } from "./enhetsplan-export";

// Underlag för export av Målens helhetsbild. Endast exakta siffror och gruppens egen slutsats – aldrig AI-text.
export type HelhetRapport = {
  ar: number;
  totalt: number;
  kopplade: number;
  antalHallbarhet: number;
  andelHallbarhet: number;
  affarsmalMedMal: number;
  affarsmalTotalt: number;
  omraden: { titel: string; antal: number; pct: number; farg: string }[];
  utanAffarsmal: number;
  affarsmal: { nr: string; titel: string; omrade: string; antal: number; pct: number; enheter: number; farg: string; perEnhet: { enhet: string; mal: string[] }[] }[];
  hallbarhet: { titel: string; antal: number }[];
  slutsats: string;
};
export type Exportformat = "word" | "pdf" | "pptx";

const ROD = "CF0035", TEAL = "1E6964", MORK = "222423", GRA = "6B6560";
const status = (a: { antal: number; pct: number }) => (a.antal === 0 ? "Saknar mål" : a.pct < 5 ? "Tunt" : "");

export async function exporteraHelhet(rap: HelhetRapport, format: Exportformat, detaljer: boolean, filnamn: string) {
  const blob = format === "word" ? await word(rap, detaljer) : format === "pdf" ? await pdfFil(rap, detaljer) : await pptx(rap, detaljer);
  await hamtaPlanfil(blob, filnamn);
}

// Ritar ett ringdiagram som bild (för Word).
async function ringBild(bitar: { varde: number; farg: string }[], mitt: string, under: string): Promise<Uint8Array | null> {
  if (typeof document === "undefined") return null;
  const S = 600, c = document.createElement("canvas"); c.width = S; c.height = S;
  const g = c.getContext("2d"); if (!g) return null;
  const summa = bitar.reduce((x, b) => x + b.varde, 0) || 1; let v = -Math.PI / 2;
  g.lineWidth = 110;
  for (const b of bitar.filter((x) => x.varde > 0)) {
    const slut = v + (b.varde / summa) * Math.PI * 2;
    g.strokeStyle = `#${b.farg}`; g.beginPath(); g.arc(S / 2, S / 2, 220, v + 0.012, slut - 0.012); g.stroke();
    const andel = Math.round((b.varde / summa) * 100);
    if (andel >= 5) { const m = (v + slut) / 2; g.fillStyle = "#FFFFFF"; g.font = "bold 30px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(`${andel}%`, S / 2 + 220 * Math.cos(m), S / 2 + 220 * Math.sin(m)); }
    v = slut;
  }
  g.fillStyle = `#${MORK}`; g.font = "bold 72px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(mitt, S / 2, S / 2 - 12);
  g.fillStyle = `#${GRA}`; g.font = "28px sans-serif"; g.fillText(under, S / 2, S / 2 + 44);
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

// ---------- Word ----------
async function word(r: HelhetRapport, detaljer: boolean) {
  const p = (t: string, o: { bold?: boolean; color?: string; size?: number } = {}) => new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: t, ...o })] });
  const kant = { style: BorderStyle.SINGLE, size: 4, color: "E5E1DC" };
  const cell = (t: string, o: { bold?: boolean; fill?: string; color?: string; right?: boolean; w?: number } = {}) => new TableCell({
    width: o.w ? { size: o.w, type: WidthType.PERCENTAGE } : undefined,
    shading: o.fill ? { type: ShadingType.CLEAR, color: "auto", fill: o.fill } : undefined,
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    borders: { top: kant, bottom: kant, left: kant, right: kant },
    children: [new Paragraph({ alignment: o.right ? AlignmentType.RIGHT : AlignmentType.LEFT, children: [new TextRun({ text: t, bold: o.bold, color: o.color })] })],
  });
  const tabell = (huvud: string[], rader: string[][], farger?: string[]) => new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [
    new TableRow({ tableHeader: true, children: huvud.map((h, i) => cell(h, { bold: true, fill: "F4EFEA", right: i > 0 && i >= huvud.length - 2 })) }),
    ...rader.map((rad, ri) => new TableRow({ children: rad.map((t, i) => cell(t, { right: i > 0 && i >= rad.length - 2, bold: i === rad.length - 1, color: i === 0 && farger ? farger[ri] : undefined })) })),
  ] });
  const ringO = await ringBild([...r.omraden.map((o) => ({ varde: o.antal, farg: o.farg })), { varde: r.utanAffarsmal, farg: "D9D4CE" }], String(r.totalt), "mål totalt");
  const ringA = await ringBild(r.affarsmal.map((a) => ({ varde: a.antal, farg: a.farg })), `${r.affarsmalMedMal}/${r.affarsmalTotalt}`, "affärsmål med mål");
  const ringH = await ringBild([{ varde: r.antalHallbarhet, farg: TEAL }, { varde: Math.max(0, r.totalt - r.antalHallbarhet), farg: "E5E1DC" }], `${r.andelHallbarhet} %`, "med hållbarhet");
  const bild = (d: Uint8Array | null) => (d ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new ImageRun({ type: "png", data: d, transformation: { width: 260, height: 260 } })] })] : []);
  const barn: (Paragraph | Table)[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, text: `Målens helhetsbild ${r.ar}` }),
    p("Organisationen · Rodret · Underlag för ledningsgrupp och styrelse", { color: GRA }),
    new Paragraph({ heading: HeadingLevel.HEADING_1, text: "Målen per målområde" }),
    ...bild(ringO),
    tabell(["Målområde", "Antal mål", "Andel"], [...r.omraden.map((o) => [`● ${o.titel}`, String(o.antal), `${o.pct} %`]), ...(r.utanAffarsmal ? [["Utan affärsmål", String(r.utanAffarsmal), `${r.totalt ? Math.round((r.utanAffarsmal / r.totalt) * 100) : 0} %`]] : [])], r.omraden.map((o) => o.farg)),
    new Paragraph({ heading: HeadingLevel.HEADING_1, text: "Målen per affärsmål" }),
    ...bild(ringA),
    tabell(["Affärsmål", "Målområde", "Enheter", "Andel"], r.affarsmal.map((a) => [`${a.nr}. ${a.titel}${status(a) ? ` (${status(a)})` : ""}`, a.omrade, String(a.enheter), `${a.pct} % (${a.antal})`])),
    new Paragraph({ heading: HeadingLevel.HEADING_1, text: "Hållbarhet i målen" }),
    ...bild(ringH),
    p(`${r.andelHallbarhet} % av målen (${r.antalHallbarhet} av ${r.totalt}) har ett hållbarhetsperspektiv.`, { bold: true }),
    tabell(["Hållbarhetsområde", "Antal mål"], r.hallbarhet.map((h) => [h.titel, String(h.antal)])),
    new Paragraph({ heading: HeadingLevel.HEADING_1, text: "Helheten i korthet" }),
    tabell(["Nyckeltal", "Värde"], [
      ["Registrerade mål", String(r.totalt)],
      ["Kopplade till ett affärsmål", `${r.totalt ? Math.round((r.kopplade / r.totalt) * 100) : 0} % (${r.kopplade} av ${r.totalt})`],
      ["Har hållbarhetsperspektiv", `${r.andelHallbarhet} % (${r.antalHallbarhet} av ${r.totalt})`],
      ["Affärsmål som täcks", `${r.affarsmalMedMal} av ${r.affarsmalTotalt}`],
    ]),
    p("Siffrorna räknas direkt ur Rodret. Varje mål räknas en gång, mot sitt huvudsakliga affärsmål. Procent = andel av alla registrerade mål.", { color: GRA, size: 18 }),
    new Paragraph({ heading: HeadingLevel.HEADING_1, text: "Granskningsgruppens slutsats" }),
    ...(r.slutsats.trim() ? r.slutsats.split(/\n+/).map((t) => p(t)) : [p("Ingen slutsats är skriven ännu.", { color: GRA })]),
  ];
  if (detaljer) {
    barn.push(new Paragraph({ heading: HeadingLevel.HEADING_1, text: "Bilaga: enheter och mål per affärsmål", pageBreakBefore: true }));
    for (const a of r.affarsmal) {
      barn.push(new Paragraph({ heading: HeadingLevel.HEADING_2, text: `${a.nr}. ${a.titel}` }));
      barn.push(p(`${a.antal} mål (${a.pct} %) från ${a.enheter} enheter · ${a.omrade}`, { color: GRA }));
      if (!a.perEnhet.length) barn.push(p("Inget mål är registrerat mot detta affärsmål.", { color: ROD }));
      for (const e of a.perEnhet) {
        barn.push(p(e.enhet, { bold: true, color: TEAL }));
        e.mal.forEach((m) => barn.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun(m)] })));
      }
    }
  }
  const raw = await Packer.toBlob(new Document({ styles: orgStilar, sections: [{ children: barn }] }));
  return new Blob([raw], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

// ---------- PDF ----------
async function pdfFil(r: HelhetRapport, detaljer: boolean) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  await Promise.all(([["DejaVuSerif.ttf", "normal"], ["DejaVuSerif-Bold.ttf", "bold"]] as const).map(async ([file, style]) => {
    const res = await fetch(`/fonts/${file}`); if (!res.ok) throw new Error("Dokumentets typsnitt kunde inte hämtas.");
    const bytes = new Uint8Array(await res.arrayBuffer()); let bin = ""; for (const b of bytes) bin += String.fromCharCode(b);
    pdf.addFileToVFS(file, btoa(bin)); pdf.addFont(file, "H", style);
  }));
  const rgb = (h: string) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)] as [number, number, number];
  const text = (t: string, x: number, y: number, o: { size?: number; bold?: boolean; color?: string; align?: "left" | "right" | "center"; w?: number } = {}) => {
    pdf.setFont("H", o.bold ? "bold" : "normal"); pdf.setFontSize(o.size ?? 10); pdf.setTextColor(...rgb(o.color ?? MORK));
    const rader = o.w ? (pdf.splitTextToSize(t, o.w) as string[]) : [t];
    rader.forEach((l, i) => pdf.text(l, x, y + i * (o.size ?? 10) * 0.42, { align: o.align ?? "left" }));
    return rader.length * (o.size ?? 10) * 0.42;
  };
  const donut = (cx: number, cy: number, R: number, ri: number, bitar: { varde: number; farg: string; etikett?: string }[], mitt: string, under: string) => {
    const summa = bitar.reduce((s, b) => s + b.varde, 0) || 1; let v = -Math.PI / 2;
    for (const b of bitar.filter((x) => x.varde > 0)) {
      const slut = v + (b.varde / summa) * Math.PI * 2; const steg = Math.max(4, Math.ceil(((slut - v) / (Math.PI * 2)) * 120));
      pdf.setFillColor(...rgb(b.farg));
      for (let i = 0; i < steg; i++) {
        const a1 = v + ((slut - v) * i) / steg, a2 = v + ((slut - v) * (i + 1)) / steg + 0.004;
        const p = [[cx + R * Math.cos(a1), cy + R * Math.sin(a1)], [cx + R * Math.cos(a2), cy + R * Math.sin(a2)], [cx + ri * Math.cos(a2), cy + ri * Math.sin(a2)], [cx + ri * Math.cos(a1), cy + ri * Math.sin(a1)]];
        pdf.triangle(p[0]![0]!, p[0]![1]!, p[1]![0]!, p[1]![1]!, p[2]![0]!, p[2]![1]!, "F");
        pdf.triangle(p[0]![0]!, p[0]![1]!, p[2]![0]!, p[2]![1]!, p[3]![0]!, p[3]![1]!, "F");
      }
      const mid = (v + slut) / 2, rm = (R + ri) / 2;
      if (b.etikett && b.varde / summa >= 0.05) text(b.etikett, cx + rm * Math.cos(mid), cy + rm * Math.sin(mid) + 1.2, { size: 8, bold: true, color: "FFFFFF", align: "center" });
      v = slut;
    }
    text(mitt, cx, cy + 1, { size: 20, bold: true, align: "center" });
    text(under, cx, cy + 6, { size: 7.5, color: GRA, align: "center" });
  };
  const sidhuvud = (rubrik: string) => { pdf.setFillColor(...rgb(ROD)); pdf.rect(0, 0, 210, 4, "F"); text(`MÅLENS HELHETSBILD ${r.ar}`, 15, 14, { size: 8, bold: true, color: ROD }); text(rubrik, 15, 24, { size: 18, bold: true }); };
  const stapel = (x: number, y: number, w: number, andel: number, farg: string) => { pdf.setFillColor(238, 234, 229); pdf.roundedRect(x, y, w, 1.6, 0.8, 0.8, "F"); if (andel > 0) { pdf.setFillColor(...rgb(farg)); pdf.roundedRect(x, y, Math.max(1.6, (w * andel) / 100), 1.6, 0.8, 0.8, "F"); } };

  // Sida 1: diagrammen först – kort titelband och målområden
  pdf.setFillColor(...rgb(ROD)); pdf.rect(0, 0, 210, 42, "F");
  text("Organisationen · RODRET", 15, 14, { size: 9, bold: true, color: "FFFFFF" });
  text(`Målens helhetsbild ${r.ar}`, 15, 27, { size: 24, bold: true, color: "FFFFFF" });
  text("Hur våra mål styr mot affärsplan, affärsmål och hållbarhet", 15, 35, { size: 10, color: "FFFFFF" });
  text("Målen per målområde", 15, 56, { size: 18, bold: true });
  donut(60, 108, 38, 24, [...r.omraden.map((o) => ({ varde: o.antal, farg: o.farg, etikett: `${o.pct}%` })), { varde: r.utanAffarsmal, farg: "D9D4CE" }], String(r.totalt), "mål totalt");
  let y = 80;
  r.omraden.forEach((o) => { pdf.setFillColor(...rgb(o.farg)); pdf.circle(112, y - 1.3, 1.6, "F"); text(o.titel, 116, y, { size: 11, bold: true }); text(`${o.pct} %`, 195, y, { size: 16, bold: true, align: "right" }); text(`${o.antal} mål`, 116, y + 5, { size: 8.5, color: GRA }); stapel(116, y + 8, 79, o.pct, o.farg); y += 20; });
  const storst = [...r.omraden].sort((a, b) => b.antal - a.antal)[0];
  if (storst) text(`${storst.pct} % av målen ligger inom ${storst.titel}.`, 15, 163, { size: 11, bold: true, w: 180 });

  // Sida 3: affärsmål
  pdf.addPage(); sidhuvud("Målen per affärsmål");
  donut(52, 72, 32, 20, r.affarsmal.map((a) => ({ varde: a.antal, farg: a.farg, etikett: a.nr })), `${r.affarsmalMedMal}/${r.affarsmalTotalt}`, "affärsmål med mål");
  text("Siffran på varje bit är affärsmålets nummer. Färgen visar målområdet.", 15, 112, { size: 8, color: GRA, w: 75 });
  y = 36; let omr = "";
  for (const a of r.affarsmal) {
    if (y > 278) { pdf.addPage(); sidhuvud("Målen per affärsmål (forts.)"); y = 36; omr = ""; }
    if (a.omrade !== omr) { omr = a.omrade; text(omr.toUpperCase(), 98, y, { size: 7.5, bold: true, color: GRA }); y += 5; }
    pdf.setFillColor(...rgb(a.farg)); pdf.circle(100, y - 1.2, 1.4, "F");
    text(`${a.nr}.`, 103, y, { size: 8.5, bold: true, color: GRA });
    const h = text(a.titel, 110, y, { size: 8.5, w: 70 });
    text(`${a.pct} %`, 195, y, { size: 9.5, bold: true, align: "right" });
    if (status(a)) text(status(a), 195, y + 4, { size: 7, bold: true, color: a.antal === 0 ? ROD : GRA, align: "right" });
    y += Math.max(h, 7) + 3;
  }

  // Sida 4: hållbarhet
  pdf.addPage(); sidhuvud("Hållbarhet i målen");
  pdf.setFillColor(247, 243, 239); pdf.roundedRect(15, 36, 55, 40, 2, 2, "F");
  text(`${r.andelHallbarhet} %`, 42.5, 55, { size: 26, bold: true, align: "center" }); text(`${r.antalHallbarhet} av ${r.totalt} mål har ett hållbarhetsperspektiv`, 42.5, 63, { size: 8, color: GRA, align: "center", w: 45 });
  y = 40; const maxH = Math.max(1, ...r.hallbarhet.map((h) => h.antal));
  r.hallbarhet.forEach((h) => { text(h.titel, 80, y, { size: 9.5 }); text(`${h.antal} mål`, 195, y, { size: 9.5, bold: true, align: "right" }); stapel(80, y + 2.5, 115, (h.antal / maxH) * 100, ROD); y += 10; });

  // Sista sidan: helheten i korthet och slutsatsen
  pdf.addPage(); sidhuvud("Helheten i korthet");
  const kpi = [
    { n: String(r.totalt), t: "Registrerade mål" },
    { n: `${r.totalt ? Math.round((r.kopplade / r.totalt) * 100) : 0} %`, t: "Kopplade till affärsmål" },
    { n: `${r.andelHallbarhet} %`, t: "Har hållbarhetsperspektiv" },
    { n: `${r.affarsmalMedMal}/${r.affarsmalTotalt}`, t: "Affärsmål som täcks" },
  ];
  kpi.forEach((k, i) => { const x = 15 + i * 46; pdf.setFillColor(247, 243, 239); pdf.roundedRect(x, 36, 42, 30, 2, 2, "F"); text(k.n, x + 5, 50, { size: 18, bold: true }); text(k.t, x + 5, 58, { size: 8, color: GRA, w: 34 }); });
  text("Så läser du underlaget", 15, 80, { size: 12, bold: true });
  text("Siffrorna räknas direkt ur Rodret. Varje mål räknas en gång, mot sitt huvudsakliga affärsmål. Procent avser andel av alla registrerade mål. Underlaget visar hur planen är tänkt att bidra, inte vad som har uppnåtts.", 15, 87, { size: 9.5, color: GRA, w: 180 });
  text("Granskningsgruppens slutsats", 15, 110, { size: 12, bold: true });
  text(r.slutsats.trim() || "Ingen slutsats är skriven ännu.", 15, 117, { size: 10, w: 180, color: r.slutsats.trim() ? MORK : GRA });

  if (detaljer) {
    pdf.addPage(); sidhuvud("Bilaga: enheter och mål per affärsmål"); y = 36;
    const ny = (beh: number) => { if (y + beh > 280) { pdf.addPage(); sidhuvud("Bilaga (forts.)"); y = 36; } };
    for (const a of r.affarsmal) {
      ny(18); pdf.setFillColor(...rgb(a.farg)); pdf.rect(15, y - 4, 1.4, 6, "F");
      y += text(`${a.nr}. ${a.titel}`, 19, y, { size: 10.5, bold: true, w: 176 }); text(`${a.antal} mål (${a.pct} %) från ${a.enheter} enheter · ${a.omrade}`, 19, y, { size: 8, color: GRA }); y += 6;
      if (!a.perEnhet.length) { text("Inget mål är registrerat mot detta affärsmål.", 19, y, { size: 9, color: ROD }); y += 7; }
      for (const e of a.perEnhet) { ny(10); text(e.enhet, 19, y, { size: 8.5, bold: true, color: TEAL }); y += 4.5; for (const m of e.mal) { ny(5); y += text(`•  ${m}`, 22, y, { size: 8.5, w: 172 }) + 0.8; } y += 2; }
      y += 4;
    }
  }
  for (let i = 1; i <= pdf.getNumberOfPages(); i++) { pdf.setPage(i); text(`Organisationen · Rodret · Målens helhetsbild ${r.ar} · ${i} / ${pdf.getNumberOfPages()}`, 15, 290, { size: 7.5, color: GRA }); }
  return new Blob([pdf.output("arraybuffer")], { type: "application/pdf" });
}

// ---------- PowerPoint ----------
async function pptx(r: HelhetRapport, detaljer: boolean) {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const p = new PptxGenJS(); p.layout = "LAYOUT_WIDE"; p.title = `Målens helhetsbild ${r.ar}`;
  const F = "DejaVu Sans", BG = "F7F3EF";
  const rubrik = (s: ReturnType<InstanceType<typeof PptxGenJS>["addSlide"]>, t: string) => { s.background = { color: "FFFFFF" }; s.addShape("rect", { x: 0, y: 0, w: 0.18, h: 7.5, fill: { color: ROD } }); s.addText(`MÅLENS HELHETSBILD ${r.ar}`, { x: 0.6, y: 0.35, w: 8, h: 0.3, fontFace: F, fontSize: 11, bold: true, color: ROD }); s.addText(t, { x: 0.6, y: 0.65, w: 12, h: 0.8, fontFace: F, fontSize: 32, bold: true, color: MORK }); s.addText("Organisationen · Rodret", { x: 0.6, y: 7.0, w: 4, h: 0.3, fontFace: F, fontSize: 10, color: GRA }); };

  const t = p.addSlide(); t.background = { color: ROD };
  t.addText("Organisationen · RODRET", { x: 0.8, y: 1.6, w: 8, h: 0.4, fontFace: F, fontSize: 14, bold: true, color: "FFFFFF" });
  t.addText(`Målens helhetsbild ${r.ar}`, { x: 0.8, y: 2.1, w: 11, h: 1.4, fontFace: F, fontSize: 54, bold: true, color: "FFFFFF" });
  t.addText("Hur våra mål styr mot affärsplan, affärsmål och hållbarhet", { x: 0.8, y: 3.6, w: 11, h: 0.6, fontFace: F, fontSize: 22, color: "FFFFFF" });

  const o = p.addSlide(); rubrik(o, "Målen per målområde");
  const od = [...r.omraden.map((x) => ({ n: x.titel, v: x.antal, c: x.farg })), ...(r.utanAffarsmal ? [{ n: "Utan affärsmål", v: r.utanAffarsmal, c: "D9D4CE" }] : [])];
  o.addChart("doughnut", [{ name: "Mål", labels: od.map((x) => x.n), values: od.map((x) => x.v) }], { x: 0.5, y: 1.6, w: 5.6, h: 5.2, holeSize: 58, chartColors: od.map((x) => x.c), showLegend: false, showPercent: true, showValue: false, dataLabelColor: "FFFFFF", dataLabelFontSize: 16, dataLabelFontBold: true, dataLabelFontFace: F });
  o.addText(String(r.totalt), { x: 2.3, y: 3.65, w: 2, h: 0.7, align: "center", fontFace: F, fontSize: 40, bold: true, color: MORK });
  o.addText("mål totalt", { x: 2.3, y: 4.3, w: 2, h: 0.4, align: "center", fontFace: F, fontSize: 14, color: GRA });
  r.omraden.forEach((x, i) => { const yy = 2.0 + i * 1.3; o.addShape("ellipse", { x: 6.8, y: yy + 0.12, w: 0.25, h: 0.25, fill: { color: x.farg } }); o.addText(x.titel, { x: 7.2, y: yy, w: 4, h: 0.5, fontFace: F, fontSize: 20, bold: true, color: MORK }); o.addText(`${x.antal} mål`, { x: 7.2, y: yy + 0.5, w: 4, h: 0.4, fontFace: F, fontSize: 14, color: GRA }); o.addText(`${x.pct}%`, { x: 10.8, y: yy - 0.05, w: 2, h: 0.7, align: "right", fontFace: F, fontSize: 32, bold: true, color: MORK }); });

  const a = p.addSlide(); rubrik(a, "Målen per affärsmål");
  a.addChart("doughnut", [{ name: "Mål", labels: r.affarsmal.map((x) => `${x.nr}. ${x.titel}`), values: r.affarsmal.map((x) => x.antal) }], { x: 0.4, y: 1.6, w: 4.6, h: 4.6, holeSize: 55, chartColors: r.affarsmal.map((x) => x.farg), showLegend: false, showPercent: false, showValue: false });
  a.addText(`${r.affarsmalMedMal}/${r.affarsmalTotalt}`, { x: 1.7, y: 3.55, w: 2, h: 0.6, align: "center", fontFace: F, fontSize: 30, bold: true, color: MORK });
  a.addText("affärsmål med mål", { x: 1.5, y: 4.1, w: 2.4, h: 0.4, align: "center", fontFace: F, fontSize: 12, color: GRA });
  a.addTable([[{ text: "", options: { fill: { color: BG } } }, { text: "Affärsmål", options: { bold: true, fill: { color: BG } } }, { text: "Andel", options: { bold: true, align: "right", fill: { color: BG } } }],
    ...r.affarsmal.map((x) => [{ text: "●", options: { color: x.farg, fontSize: 14 } }, { text: `${x.nr}. ${x.titel.length > 95 ? `${x.titel.slice(0, 92)}…` : x.titel}${status(x) ? `  · ${status(x)}` : ""}`, options: { color: x.antal === 0 ? ROD : MORK } }, { text: `${x.pct}%`, options: { bold: true, align: "right" } }])] as never,
    { x: 5.3, y: 1.55, w: 7.6, colW: [0.3, 6.5, 0.8], fontFace: F, fontSize: 10, color: MORK, border: { type: "solid", pt: 0.5, color: "E5E1DC" }, rowH: 0.36, valign: "middle" });

  const h = p.addSlide(); rubrik(h, "Hållbarhet i målen");
  h.addShape("roundRect", { x: 0.6, y: 1.8, w: 3.6, h: 3, fill: { color: BG }, rectRadius: 0.1 });
  h.addText(`${r.andelHallbarhet}%`, { x: 0.6, y: 2.1, w: 3.6, h: 1.4, align: "center", fontFace: F, fontSize: 66, bold: true, color: ROD });
  h.addText(`${r.antalHallbarhet} av ${r.totalt} mål har ett hållbarhetsperspektiv`, { x: 0.8, y: 3.5, w: 3.2, h: 1, align: "center", fontFace: F, fontSize: 16, color: GRA });
  h.addChart("bar", [{ name: "Mål", labels: r.hallbarhet.map((x) => x.titel), values: r.hallbarhet.map((x) => x.antal) }], { x: 4.8, y: 1.6, w: 8, h: 5.2, barDir: "bar", chartColors: [ROD], catAxisLabelFontFace: F, catAxisLabelFontSize: 12, valAxisHidden: true, valGridLine: { style: "none" }, showValue: true, dataLabelFontSize: 12 });

  const k = p.addSlide(); rubrik(k, "Helheten i korthet");
  [{ n: String(r.totalt), t: "Registrerade mål" }, { n: `${r.totalt ? Math.round((r.kopplade / r.totalt) * 100) : 0}%`, t: "Kopplade till ett affärsmål" }, { n: `${r.andelHallbarhet}%`, t: "Har hållbarhetsperspektiv" }, { n: `${r.affarsmalMedMal}/${r.affarsmalTotalt}`, t: "Affärsmål som täcks" }].forEach((x, i) => {
    const xx = 0.6 + i * 3.1; k.addShape("roundRect", { x: xx, y: 1.9, w: 2.85, h: 2.4, fill: { color: BG }, rectRadius: 0.1 });
    k.addText(x.n, { x: xx + 0.25, y: 2.1, w: 2.4, h: 1.2, fontFace: F, fontSize: 54, bold: true, color: i === 2 ? ROD : MORK });
    k.addText(x.t, { x: xx + 0.25, y: 3.3, w: 2.5, h: 0.8, fontFace: F, fontSize: 13, color: GRA });
  });
  k.addText("Siffrorna räknas direkt ur Rodret. Varje mål räknas en gång, mot sitt huvudsakliga affärsmål. Underlaget visar hur planen är tänkt att bidra, inte vad som har uppnåtts.", { x: 0.6, y: 4.8, w: 12, h: 0.9, fontFace: F, fontSize: 14, color: GRA });

  const s = p.addSlide(); rubrik(s, "Granskningsgruppens slutsats");
  s.addText(r.slutsats.trim() || "Ingen slutsats är skriven ännu.", { x: 0.6, y: 1.7, w: 12, h: 5, valign: "top", fontFace: F, fontSize: 20, color: r.slutsats.trim() ? MORK : GRA });

  if (detaljer) for (const x of r.affarsmal) {
    const d = p.addSlide(); rubrik(d, `Affärsmål ${x.nr}`);
    d.addText(x.titel, { x: 0.6, y: 1.45, w: 12, h: 0.8, fontFace: F, fontSize: 16, color: MORK });
    d.addText(`${x.antal} mål (${x.pct}%) från ${x.enheter} enheter · ${x.omrade}`, { x: 0.6, y: 2.2, w: 12, h: 0.4, fontFace: F, fontSize: 13, bold: true, color: x.antal ? TEAL : ROD });
    const rader = x.perEnhet.flatMap((e) => [{ text: e.enhet, options: { bold: true, color: TEAL, breakLine: true } }, ...e.mal.map((m) => ({ text: m, options: { bullet: true, breakLine: true } }))]);
    d.addText(rader.length ? rader : [{ text: "Inget mål är registrerat mot detta affärsmål.", options: { color: ROD } }], { x: 0.6, y: 2.7, w: 12, h: 4.2, valign: "top", fontFace: F, fontSize: 12, color: MORK, fit: "shrink" });
  }
  const buf = (await p.write({ outputType: "arraybuffer" })) as ArrayBuffer;
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
}
