import { sparaFil } from "@/lib/spara-fil";
import { orgStilar } from "./org-dokument";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  AlignmentType,
  BorderStyle,
  WidthType,
  ShadingType,
  Header,
  Footer,
  PageNumber,
  ImageRun,
} from "docx";
import { rikTextParagrafer } from "./rik-text-word";
import { MALL_FARGER, periodInfo, rapportFilnamn, statusText } from "./rapport-mall";
import type { Period } from "@/lib/types";
import orgLogo from "@/assets/org-logo.png.asset.json";

type MalRad = {
  id: string;
  titel: string;
  agare: string | null;
  enhet_id: string;
  affarsplansmal_id: string | null;
  beskrivning: string | null;
  beror_malomrade_ids?: string[] | null;
};

type UppfRad = { status: string; kommentar?: string | null };

type Malomrade = {
  id: string;
  titel: string;
  beskrivning: string | null;
  sortering: number;
};

type Affarsmal = {
  id: string;
  titel: string;
  beskrivning: string | null;
  malomrade_id?: string | null;
  sortering?: number;
};

type KommentarEnhet = {
  enhet: { id: string; namn: string };
  kommentar: string | null;
};

export async function skapaWordRapportBlob(args: {
  period: Period;
  ar: number;
  enhetLabel: string;
  ekonomikommentar: string | null;
  mal: MalRad[];
  uppfMap: Map<string, UppfRad>;
  enhetById: Map<string, { namn: string }>;
  affars: Affarsmal[];
  stats: { total: number; gron: number; gul: number; rod: number; ingen: number };
  ansvarigChef?: string | null;
  malomraden?: Malomrade[];
  overgripandeKommentarer?: KommentarEnhet[];
  ekonomiKommentarer?: KommentarEnhet[];
}) {
  const {
    period,
    ar,
    enhetLabel,
    mal,
    uppfMap,
    enhetById,
    affars,
    ansvarigChef,
    malomraden = [],
    overgripandeKommentarer = [],
    ekonomiKommentarer = [],
  } = args;
  const info = periodInfo(period);

  let logoBuf: ArrayBuffer | null = null;
  try {
    const res = await fetch(orgLogo.url);
    logoBuf = await res.arrayBuffer();
  } catch {
    logoBuf = null;
  }

  const H1 = (text: string) =>
    new Paragraph({
      spacing: { before: 400, after: 160 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12, color: MALL_FARGER.rod, space: 4 },
      },
      children: [
        new TextRun({ text, bold: true, size: 36, color: MALL_FARGER.rubrik, font: "Calibri" }),
      ],
    });

  const H2 = (text: string, color: string = MALL_FARGER.rod) =>
    new Paragraph({
      spacing: { before: 320, after: 100 },
      children: [
        new TextRun({ text: text.toUpperCase(), bold: true, size: 22, color, font: "Calibri" }),
      ],
    });


  const H3 = (text: string) =>
    new Paragraph({
      spacing: { before: 240, after: 80 },
      children: [
        new TextRun({ text, bold: true, size: 24, color: MALL_FARGER.rubrik, font: "Calibri" }),
      ],
    });

  const brod = (text: string, opts: { italic?: boolean; color?: string; size?: number } = {}) =>
    new Paragraph({
      spacing: { after: 100 },
      children: [
        new TextRun({
          text,
          italics: opts.italic,
          color: opts.color ?? MALL_FARGER.brodtext,
          size: opts.size ?? 22,
          font: "Calibri",
        }),
      ],
    });

  const kommentarBlock = (namn: string, kommentar: string) => {
    const rows: Paragraph[] = [
      new Paragraph({
        spacing: { before: 160, after: 40 },
        children: [
          new TextRun({ text: namn, bold: true, size: 22, color: MALL_FARGER.rubrik, font: "Calibri" }),
        ],
      }),
    ];
    rows.push(
      ...rikTextParagrafer(kommentar, { farg: MALL_FARGER.brodtext, rubrikFarg: MALL_FARGER.rubrik, size: 22 }),
    );
    return rows;
  };

  const malCard = (m: MalRad) => {
    const u = uppfMap.get(m.id);
    const st = statusText(u?.status ?? "ingen");
    const enhet = enhetById.get(m.enhet_id)?.namn ?? "—";
    const agare = m.agare ?? "Ingen ägare";
    const linje = { style: BorderStyle.SINGLE, size: 4, color: MALL_FARGER.linje };
    const borders = { top: linje, bottom: linje, left: linje, right: linje };
    return new Table({
      width: { size: 9120, type: WidthType.DXA },
      columnWidths: [6720, 2400],
      rows: [
        new TableRow({
          children: [
            new TableCell({
              borders,
              width: { size: 6720, type: WidthType.DXA },
              margins: { top: 140, bottom: 140, left: 160, right: 160 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: m.titel, bold: true, size: 22, color: MALL_FARGER.rubrik, font: "Calibri" }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 40, after: 40 },
                  children: [
                    new TextRun({ text: `${enhet} · ${agare}`, size: 18, color: MALL_FARGER.dampad, font: "Calibri" }),
                  ],
                }),
                ...(() => {
                  const namn = (m.beror_malomrade_ids ?? []).map((id) => malomraden.find((o) => o.id === id)?.titel).filter(Boolean);
                  return namn.length
                    ? [new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: `Berör även: ${namn.join(", ")}`, italics: true, size: 18, color: MALL_FARGER.dampad, font: "Calibri" })] })]
                    : [];
                })(),
                ...(u?.kommentar
                  ? rikTextParagrafer(u.kommentar, {
                      farg: MALL_FARGER.brodtext,
                      rubrikFarg: MALL_FARGER.rubrik,
                      size: 20,
                    })
                  : [
                      new Paragraph({
                        spacing: { before: 60 },
                        children: [
                          new TextRun({
                            text: "Ingen kommentar för perioden.",
                            italics: true,
                            size: 20,
                            color: MALL_FARGER.dampad,
                            font: "Calibri",
                          }),
                        ],
                      }),
                    ]),
              ],
            }),
            new TableCell({
              borders,
              width: { size: 2400, type: WidthType.DXA },
              margins: { top: 140, bottom: 140, left: 160, right: 160 },
              shading: { fill: "FAFAFA", type: ShadingType.CLEAR, color: "auto" },
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({ text: "Status", size: 16, color: MALL_FARGER.dampad, font: "Calibri" }),
                  ],
                }),
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  spacing: { before: 80 },
                  children: [
                    new TextRun({ text: st.text, bold: true, size: 20, color: st.color, font: "Calibri" }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    });
  };

  const affarsmalBlock = (ap: Affarsmal): (Paragraph | Table)[] => {
    const koppl = mal.filter((m) => m.affarsplansmal_id === ap.id);
    const out: (Paragraph | Table)[] = [H3(ap.titel)];
    if (ap.beskrivning) out.push(brod(ap.beskrivning, { color: MALL_FARGER.dampad }));
    if (koppl.length === 0) {
      out.push(brod("Inga verksamhetsmål kopplade.", { italic: true, color: MALL_FARGER.dampad }));
    } else {
      for (const m of koppl) {
        out.push(malCard(m));
        out.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
      }
    }
    return out;
  };

  // Bygg verksamhetsmålsträdet: målområde → affärsmål → mål
  const malSektioner: (Paragraph | Table)[] = [];
  const omraden = [...malomraden].sort((a, b) => a.sortering - b.sortering);
  // Endast affärsmål som har verksamhetsmål i rapportens omfattning.
  const anvandaApIds = new Set(mal.map((m) => m.affarsplansmal_id).filter(Boolean) as string[]);
  const relevantaAffars = affars.filter((a) => anvandaApIds.has(a.id));
  const utanOmrade = relevantaAffars.filter((a) => !a.malomrade_id);
  const sektioner = omraden
    .map((o) => ({ omrade: o, apar: relevantaAffars.filter((a) => a.malomrade_id === o.id) }))
    .filter((s) => s.apar.length > 0);


  if (sektioner.length === 0 && utanOmrade.length === 0) {
    malSektioner.push(
      brod("Inga målområden eller affärsmål registrerade.", {
        italic: true,
        color: MALL_FARGER.dampad,
      }),
    );
  }

  for (const { omrade, apar } of sektioner) {
    malSektioner.push(H2(omrade.titel));
    if (omrade.beskrivning) malSektioner.push(brod(omrade.beskrivning, { color: MALL_FARGER.dampad }));
    const sorterade = [...apar].sort((a, b) => (a.sortering ?? 0) - (b.sortering ?? 0));
    for (const ap of sorterade) malSektioner.push(...affarsmalBlock(ap));
  }
  if (utanOmrade.length > 0) {
    malSektioner.push(H2("Övriga affärsmål", MALL_FARGER.dampad));
    for (const ap of utanOmrade) malSektioner.push(...affarsmalBlock(ap));
  }

  // Övergripande sammanfattning
  const overgripandeBlock: Paragraph[] = [];
  if (overgripandeKommentarer.length === 0) {
    overgripandeBlock.push(
      brod("Ingen övergripande sammanfattning registrerad för perioden.", {
        italic: true,
        color: MALL_FARGER.dampad,
      }),
    );
  } else {
    for (const { enhet, kommentar } of overgripandeKommentarer) {
      if (!kommentar) continue;
      overgripandeBlock.push(...kommentarBlock(enhet.namn, kommentar));
    }
  }

  // Ekonomi
  const ekonomiBlock: Paragraph[] = [];
  if (ekonomiKommentarer.length === 0) {
    ekonomiBlock.push(
      brod("Ingen ekonomikommentar registrerad för perioden.", {
        italic: true,
        color: MALL_FARGER.dampad,
      }),
    );
  } else {
    for (const { enhet, kommentar } of ekonomiKommentarer) {
      if (!kommentar) continue;
      ekonomiBlock.push(...kommentarBlock(enhet.namn, kommentar));
    }
  }

  const utskriven = new Date().toLocaleDateString("sv-SE", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const doc = new Document({
    creator: "Rodret",
    title: `${info.lang} ${ar} – ${enhetLabel}`,
    styles: orgStilar,
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: "Rodret · Exempelbolaget",
                    color: MALL_FARGER.dampad,
                    size: 16,
                    font: "Calibri",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: "Sida ", size: 16, color: MALL_FARGER.dampad, font: "Calibri" }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: MALL_FARGER.dampad, font: "Calibri" }),
                  new TextRun({ text: " av ", size: 16, color: MALL_FARGER.dampad, font: "Calibri" }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: MALL_FARGER.dampad, font: "Calibri" }),
                ],
              }),
            ],
          }),
        },
        children: [
          // 1. Framsida
          ...(logoBuf
            ? [
                new Paragraph({
                  children: [
                    new ImageRun({
                      type: "png",
                      data: logoBuf,
                      transformation: { width: 90, height: 45 },
                      altText: { title: "Organisationen", description: "Exempelbolaget", name: "org-logo" },
                    }),
                  ],
                }),
              ]
            : []),
          new Paragraph({
            spacing: { before: 400, after: 40 },
            children: [
              new TextRun({ text: `${info.lang} ${ar}`, bold: true, size: 52, color: MALL_FARGER.rubrik, font: "Calibri" }),
            ],
          }),
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({ text: enhetLabel, size: 28, color: MALL_FARGER.dampad, font: "Calibri" }),
            ],
          }),
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({ text: `Utskriven: ${utskriven}`, size: 18, color: MALL_FARGER.dampad, font: "Calibri" }),
            ],
          }),
          ...(ansvarigChef
            ? [
                new Paragraph({
                  spacing: { after: 60 },
                  children: [
                    new TextRun({ text: `Ansvarig: ${ansvarigChef}`, size: 18, color: MALL_FARGER.dampad, font: "Calibri" }),
                  ],
                }),
              ]
            : []),
          new Paragraph({
            spacing: { after: 400 },
            border: {
              bottom: { style: BorderStyle.SINGLE, size: 6, color: MALL_FARGER.rod, space: 4 },
            },
            children: [],
          }),

          // 2. Övergripande sammanfattning
          H1("Övergripande sammanfattning"),
          ...overgripandeBlock,

          // 3. Ekonomi
          H1("Ekonomi"),
          ...ekonomiBlock,

          // 4. Verksamhetsmål
          H1("Verksamhetsmål"),
          ...malSektioner,

          // 5. Alla mål – status
          ...(mal.length > 0
            ? [H1("Alla mål – status"), byggMalTabell(mal, uppfMap, enhetById)]
            : []),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const filnamn = `${rapportFilnamn(period, ar, enhetLabel)}.docx`;
  return { blob, filnamn };
}

function byggMalTabell(
  mal: MalRad[],
  uppfMap: Map<string, UppfRad>,
  enhetById: Map<string, { namn: string }>,
) {
  const linje = { style: BorderStyle.SINGLE, size: 6, color: MALL_FARGER.linje };
  const cellBorders = { top: linje, bottom: linje, left: linje, right: linje };

  const th = (text: string, width: number) =>
    new TableCell({
      borders: cellBorders,
      width: { size: width, type: WidthType.DXA },
      margins: { top: 100, bottom: 100, left: 120, right: 120 },
      shading: { fill: "F2F2F2", type: ShadingType.CLEAR, color: "auto" },
      children: [
        new Paragraph({
          children: [
            new TextRun({ text, bold: true, size: 18, color: MALL_FARGER.rubrik, font: "Calibri" }),
          ],
        }),
      ],
    });

  const td = (text: string, width: number, color?: string) =>
    new TableCell({
      borders: cellBorders,
      width: { size: width, type: WidthType.DXA },
      margins: { top: 100, bottom: 100, left: 120, right: 120 },
      children: [
        new Paragraph({
          children: [
            new TextRun({
              text: text || "—",
              size: 18,
              color: color ?? MALL_FARGER.brodtext,
              font: "Calibri",
            }),
          ],
        }),
      ],
    });

  const widths = [3600, 2400, 1800, 1320];

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      th("Mål", widths[0]),
      th("Enhet", widths[1]),
      th("Ägare", widths[2]),
      th("Status", widths[3]),
    ],
  });

  const rows = mal.map((m) => {
    const u = uppfMap.get(m.id);
    const st = statusText(u?.status ?? "ingen");
    return new TableRow({
      children: [
        td(m.titel, widths[0]),
        td(enhetById.get(m.enhet_id)?.namn ?? "—", widths[1]),
        td(m.agare ?? "—", widths[2]),
        td(st.text, widths[3], st.color),
      ],
    });
  });

  return new Table({
    width: { size: 9120, type: WidthType.DXA },
    columnWidths: widths,
    rows: [headerRow, ...rows],
  });
}

export async function laddaNerWordRapport(args: Parameters<typeof skapaWordRapportBlob>[0]) {
  const { blob, filnamn } = await skapaWordRapportBlob(args);
  await sparaFil(blob, filnamn);
}
