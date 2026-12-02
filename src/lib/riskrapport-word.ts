import { orgStilar } from "./org-dokument";
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, HeadingLevel, WidthType, PageBreak } from "docx";
import { FREKVENS_LABEL, rikstniva, RISK_NIVA_LABEL, type Kontrollmoment, type Risk } from "./internkontroll";
import { rikTextTillPlain } from "./rik-text";
import {
  beslutstext, kontrollerForRisk, rapportStatus, riskerForRapport, riskvardeAv,
  RISKRAPPORT_LABEL, statusSammanstallning, type RiskrapportTyp,
} from "./riskrapport";

const rubrik = (text: string, level: (typeof HeadingLevel)[keyof typeof HeadingLevel]) =>
  new Paragraph({ text, heading: level, spacing: { before: 240, after: 120 } });
const text = (t: string, italics = false) =>
  new Paragraph({ children: [new TextRun({ text: t, italics, size: 22 })], spacing: { after: 100 } });
const cell = (t: string, bold = false, w?: number) =>
  new TableCell({
    width: w ? { size: w, type: WidthType.PERCENTAGE } : undefined,
    children: [new Paragraph({ children: [new TextRun({ text: t || "—", bold, size: 20, font: "Arial" })] })],
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
  });
const tabell = (h: string[], rader: string[][]) =>
  new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [
    new TableRow({ tableHeader: true, children: h.map((x) => cell(x, true)) }),
    ...rader.map((r) => new TableRow({ children: r.map((c) => cell(c)) })),
  ] });
const faktatabell = (rader: [string, string][]) =>
  new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: rader.map(([k, v]) => new TableRow({ children: [cell(k, true, 30), cell(v, false, 70)] })) });

function varde(r: Risk) {
  const v = riskvardeAv(r);
  const n = rikstniva(r.sannolikhet, r.konsekvens);
  return v ? `${v}${n ? ` (${RISK_NIVA_LABEL[n]})` : ""} – S${r.sannolikhet} × K${r.konsekvens}` : "Ej värderad";
}

export async function skapaRiskrapport(args: {
  typ: RiskrapportTyp; ar: number; omfattning: string; risker: Risk[]; kontrollmoment: Kontrollmoment[];
  enhetNamn: (planId: string) => string;
}): Promise<Blob> {
  const { typ, ar, omfattning, kontrollmoment, enhetNamn } = args;
  const risker = riskerForRapport(typ, args.risker);
  const body: (Paragraph | Table)[] = [
    new Paragraph({ children: [new TextRun({ text: "Exempelbolaget", bold: true, size: 28, font: "Arial" })], spacing: { after: 200 } }),
    new Paragraph({ children: [new TextRun({ text: `${RISKRAPPORT_LABEL[typ]} ${ar}`, bold: true, size: 52, font: "Arial" })] }),
    text(`Omfattning: ${omfattning} · Framtagen ${new Date().toISOString().slice(0, 10)}`, true),
    rubrik("Sammanfattning", HeadingLevel.HEADING_1),
  ];
  if (typ === "tillsynsplan") {
    body.push(text(`Tillsynsplanen omfattar ${risker.length} risker som beslutats ingå i internkontrollplanen ${ar}. Risker som hanteras på enheterna eller saknar beslut ingår inte.`));
  } else {
    body.push(text(`Rapporten omfattar samtliga ${risker.length} registrerade risker för ${ar}, oavsett om de ingår i internkontrollplanen eller inte.`));
    body.push(tabell(["Läge", "Antal"], statusSammanstallning(risker).map((s) => [s.etikett, String(s.antal)])));
  }
  if (risker.length === 0) body.push(text("Inga risker att redovisa.", true));
  else {
    body.push(rubrik("Översikt", HeadingLevel.HEADING_1));
    body.push(tabell(
      typ === "samlad" ? ["Risk", "Enhet", "Riskområde", "Riskvärde", "Läge"] : ["Risk", "Enhet", "Riskområde", "Riskvärde", "Kontroller"],
      risker.map((r) => [r.titel, enhetNamn(r.plan_id), r.riskomrade ?? "", String(riskvardeAv(r) || "—"),
        typ === "samlad" ? rapportStatus(r.ikp_status) : String(kontrollerForRisk(r, kontrollmoment).length)]),
    ));
    body.push(new Paragraph({ children: [new PageBreak()] }), rubrik(typ === "tillsynsplan" ? "Risker och planerade kontroller" : "Riskerna i detalj", HeadingLevel.HEADING_1));
    for (const r of risker) {
      body.push(rubrik(r.titel, HeadingLevel.HEADING_2));
      body.push(faktatabell([
        ["Enhet", enhetNamn(r.plan_id)],
        ["Riskområde", [r.riskomrade, r.delomrade].filter(Boolean).join(" – ")],
        ["Riskägare", r.agare ?? ""],
        ["Riskvärde", varde(r)],
        ["Beskrivning", rikTextTillPlain(r.beskrivning)],
        ["Orsak", rikTextTillPlain(r.orsak)],
        ["Konsekvens", rikTextTillPlain(r.konsekvens_beskrivning)],
        ["Läge", rapportStatus(r.ikp_status)],
        ["Beslut", beslutstext(r)],
        ["Motivering", rikTextTillPlain(r.ikp_motivering)],
      ]));
      const km = kontrollerForRisk(r, kontrollmoment);
      if (km.length) body.push(text(""), tabell(["Kontrollmoment", "Frekvens", "Ansvarig", "Beskrivning och metod"],
        km.map((k) => [k.namn, FREKVENS_LABEL[k.frekvens] ?? k.frekvens, k.ansvarig ?? "Ej vald",
          [rikTextTillPlain(k.beskrivning), rikTextTillPlain(k.metod)].filter(Boolean).join("\n")])));
      else body.push(text(typ === "tillsynsplan" ? "Kontrollmoment saknas – behöver beslutas." : "Inga kontrollmoment.", true));
    }
  }
  const doc = new Document({ styles: orgStilar, sections: [{ children: body }] });
  return Packer.toBlob(doc);
}
