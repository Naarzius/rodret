import { orgStilar } from "./org-dokument";
import { rikTextParagrafer } from "./rik-text-word";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  AlignmentType,
  HeadingLevel,
  WidthType,
} from "docx";
import {
  BEDOMNING_LABEL,
  ATGARD_STATUS_LABEL,
  FREKVENS_LABEL,
  kvartalForFrekvens,
  periodLage,
  PERIOD_LAGE_LABEL,
  rikstniva,
  RISK_NIVA_LABEL,
  type Bedomning,
  type IkAggregatRad,
} from "./internkontroll";

export type IkRapportTyp = "halvar" | "helar";

export const IK_RAPPORT_LABEL: Record<IkRapportTyp, string> = {
  halvar: "Halvårsrapport internkontroll",
  helar: "Helårsrapport internkontroll",
};

function rubrik(text: string, level: (typeof HeadingLevel)[keyof typeof HeadingLevel]) {
  return new Paragraph({ text, heading: level, spacing: { before: 240, after: 120 } });
}

function brodtext(text: string) {
  return new Paragraph({
    children: [new TextRun({ text, size: 22 })],
    spacing: { after: 100 },
  });
}

function cell(text: string, bold = false) {
  return new TableCell({
    children: [
      new Paragraph({
        children: [new TextRun({ text, bold, size: 20, font: "Arial" })],
      }),
    ],
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
  });
}

function tabell(rubriker: string[], rader: string[][]) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({ tableHeader: true, children: rubriker.map((r) => cell(r, true)) }),
      ...rader.map((r) => new TableRow({ children: r.map((c) => cell(c)) })),
    ],
  });
}

export async function skapaInternkontrollRapport(args: {
  ar: number;
  typ: IkRapportTyp;
  omfattning: string;
  rader: IkAggregatRad[];
  enhetNamn: (enhetId: string) => string;
  analys?: string | null;
  godkannande?: { at: string; av: string | null; kommentar: string | null } | null;
}): Promise<Blob> {
  const { ar, typ, omfattning, rader, enhetNamn, analys, godkannande } = args;

  const kvartal = typ === "halvar" ? [1, 2] : [1, 2, 3, 4];

  const relevanta = rader.filter((r) => r.km.status === "aktiv");
  let planerade = 0;
  let genomforda = 0;
  let avvikelser = 0;
  for (const r of relevanta) {
    for (const q of kvartalForFrekvens(r.km.frekvens)) {
      if (!kvartal.includes(q)) continue;
      planerade++;
      const l = periodLage(r.utforanden, q);
      if (l === "klar" || l === "avvikelse") genomforda++;
      if (l === "avvikelse") avvikelser++;
    }
  }
  const grad = planerade ? Math.round((genomforda / planerade) * 100) : 0;

  const atgarder = new Map<string, IkAggregatRad["atgarder"][number]>();
  for (const r of rader) for (const a of r.atgarder) atgarder.set(a.id, a);
  const oppna = [...atgarder.values()].filter(
    (a) => a.status !== "klar" && a.status !== "avbruten",
  );

  /* Gruppera per enhet */
  const perEnhet = new Map<string, IkAggregatRad[]>();
  for (const r of rader) {
    const arr = perEnhet.get(r.plan.enhet_id) ?? [];
    arr.push(r);
    perEnhet.set(r.plan.enhet_id, arr);
  }

  const barn: Paragraph[] | (Paragraph | Table)[] = [];
  const body: (Paragraph | Table)[] = barn as (Paragraph | Table)[];

  /* Framsida */
  body.push(
    new Paragraph({
      children: [new TextRun({ text: "Exempelbolaget", bold: true, size: 28, font: "Arial" })],
      spacing: { after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: `${IK_RAPPORT_LABEL[typ]} ${ar}`, bold: true, size: 56, font: "Arial" }),
      ],
      spacing: { after: 120 },
    }),
    new Paragraph({
      children: [new TextRun({ text: omfattning, size: 26, italics: true })],
      spacing: { after: 400 },
    }),
    new Paragraph({
      children: [
        new TextRun({
          text: `Skapad ${new Date().toISOString().slice(0, 10)} i Rodret`,
          size: 20,
          font: "Arial",
          color: "808080",
        }),
      ],
      alignment: AlignmentType.LEFT,
      pageBreakBefore: false,
    }),
  );

  /* Sammanfattning */
  body.push(rubrik("Sammanfattning", HeadingLevel.HEADING_1));
  body.push(
    brodtext(
      `Rapporten omfattar ${perEnhet.size} enhet(er), ${new Set(rader.map((r) => r.risk.id)).size} risker och ${relevanta.length} aktiva kontrollmoment. ` +
        `Av ${planerade} planerade kontrolltillfällen är ${genomforda} genomförda (${grad} %). ` +
        `${avvikelser} kontrolltillfällen resulterade i avvikelse. ${oppna.length} åtgärder är öppna.`,
    ),
  );
  body.push(
    tabell(
      ["Nyckeltal", "Värde"],
      [
        ["Planerade kontrolltillfällen", String(planerade)],
        ["Genomförda", `${genomforda} (${grad} %)`],
        ["Avvikelser", String(avvikelser)],
        ["Öppna åtgärder", String(oppna.length)],
      ],
    ),
  );

  /* Årets samlade analys */
  if (analys?.trim()) {
    body.push(rubrik("Årets samlade analys", HeadingLevel.HEADING_1));
    body.push(...rikTextParagrafer(analys));
  }

  if (godkannande) {
    body.push(rubrik("Ledningens godkännande", HeadingLevel.HEADING_1));
    body.push(
      brodtext(
        `Rapporten godkändes ${godkannande.at.slice(0, 10)}${godkannande.av ? ` av ${godkannande.av}` : ""}.` +
          (godkannande.kommentar ? ` ${godkannande.kommentar}` : ""),
      ),
    );
  }



  /* Riskområdesanalys */
  body.push(rubrik("Analys per riskområde", HeadingLevel.HEADING_1));
  const perOmrade = new Map<string, IkAggregatRad[]>();
  for (const r of rader) {
    const nyckel = r.risk.riskomrade?.trim() || "Övrigt";
    const arr = perOmrade.get(nyckel) ?? [];
    arr.push(r);
    perOmrade.set(nyckel, arr);
  }
  body.push(
    tabell(
      ["Riskområde", "Risker", "Kontroller", "Genomförda", "Avvikelser"],
      [...perOmrade.entries()]
        .sort((a, b) => a[0].localeCompare(b[0], "sv"))
        .map(([omrade, rows]) => {
          let g = 0;
          let a = 0;
          for (const r of rows)
            for (const q of kvartalForFrekvens(r.km.frekvens)) {
              if (!kvartal.includes(q)) continue;
              const l = periodLage(r.utforanden, q);
              if (l === "klar" || l === "avvikelse") g++;
              if (l === "avvikelse") a++;
            }
          return [
            omrade,
            String(new Set(rows.map((r) => r.risk.id)).size),
            String(rows.length),
            String(g),
            String(a),
          ];
        }),
    ),
  );

  /* Per enhet */
  body.push(rubrik("Enheternas internkontroll", HeadingLevel.HEADING_1));
  for (const [enhetId, rows] of [...perEnhet.entries()].sort((a, b) =>
    enhetNamn(a[0]).localeCompare(enhetNamn(b[0]), "sv"),
  )) {
    body.push(rubrik(enhetNamn(enhetId), HeadingLevel.HEADING_2));

    const riskIds = new Set(rows.map((r) => r.risk.id));
    body.push(
      brodtext(
        `${riskIds.size} risker och ${rows.length} kontrollmoment. ` +
          `Kontrollerna dokumenteras löpande i Rodret.`,
      ),
    );

    body.push(
      tabell(
        ["Risk", "Nivå", "Kontrollmoment", "Frekvens", "Status i perioden"],
        rows.map((r) => {
          const niva = rikstniva(r.risk.sannolikhet, r.risk.konsekvens);
          const lagen = kvartalForFrekvens(r.km.frekvens)
            .filter((q) => kvartal.includes(q))
            .map((q) => `Q${q}: ${PERIOD_LAGE_LABEL[periodLage(r.utforanden, q)]}`)
            .join(", ");
          return [
            r.risk.titel,
            niva ? RISK_NIVA_LABEL[niva] : "—",
            r.km.namn,
            FREKVENS_LABEL[r.km.frekvens],
            lagen || "—",
          ];
        }),
      ),
    );

    const avv = rows.flatMap((r) =>
      r.utforanden
        .filter((u) => u.avvikelse || u.bedomning === "avvikelse")
        .map((u) => ({ km: r.km.namn, u })),
    );
    if (avv.length > 0) {
      body.push(rubrik("Avvikelser", HeadingLevel.HEADING_3));
      body.push(
        tabell(
          ["Kontrollmoment", "Period", "Bedömning", "Iakttagelse"],
          avv.map(({ km, u }) => [
            km,
            u.period ?? u.utford_datum,
            BEDOMNING_LABEL[(u.bedomning ?? "avvikelse") as Bedomning] ?? "Avvikelse",
            u.avvikelsebeskrivning ?? u.kommentar ?? "—",
          ]),
        ),
      );
    }

    const enhetAtg = new Map<string, IkAggregatRad["atgarder"][number]>();
    for (const r of rows) for (const a of r.atgarder) enhetAtg.set(a.id, a);
    if (enhetAtg.size > 0) {
      body.push(rubrik("Åtgärder", HeadingLevel.HEADING_3));
      body.push(
        tabell(
          ["Åtgärd", "Status", "Klar senast"],
          [...enhetAtg.values()].map((a) => [
            a.namn,
            ATGARD_STATUS_LABEL[a.status],
            a.deadline ?? "—",
          ]),
        ),
      );
    }
  }

  const doc = new Document({
    styles: orgStilar,
    sections: [{ children: body }],
  });
  return Packer.toBlob(doc);
}

export function ikRapportFilnamn(typ: IkRapportTyp, ar: number, omfattning: string) {
  const rent = omfattning.replace(/[^\wåäöÅÄÖ-]+/g, "_");
  return `Internkontroll_${typ === "halvar" ? "halvar" : "helar"}_${ar}_${rent}.docx`;
}
