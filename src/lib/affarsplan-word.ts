import { sparaFil } from "@/lib/spara-fil";
import { rikTextParagrafer } from "./rik-text-word";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
  ImageRun,
  PageNumber,
  Header,
  Footer,
} from "docx";
import { MALL_FARGER } from "./rapport-mall";
import orgLogo from "@/assets/org-logo.png.asset.json";

type Omrade = { id: string; titel: string; beskrivning: string | null; sortering: number };
type Affarsmal = {
  id: string;
  titel: string;
  beskrivning: string | null;
  sortering: number;
  malomrade_id: string | null;
};

export async function laddaNerAffarsplanWord(args: {
  ar: number;
  omraden: Omrade[];
  affarsmal: Affarsmal[];
}) {
  const { ar, omraden, affarsmal } = args;

  let logoBuf: ArrayBuffer | null = null;
  try {
    const res = await fetch(orgLogo.url);
    logoBuf = await res.arrayBuffer();
  } catch {
    logoBuf = null;
  }

  const rubrik = (text: string, size = 30) =>
    new Paragraph({
      spacing: { before: 320, after: 120 },
      children: [
        new TextRun({ text, bold: true, size, color: MALL_FARGER.rubrik, font: "Calibri" }),
      ],
    });

  const underrubrik = (text: string) =>
    new Paragraph({
      spacing: { before: 200, after: 80 },
      children: [
        new TextRun({ text, bold: true, size: 26, color: MALL_FARGER.rod, font: "Calibri" }),
      ],
    });

  const affarsmalRubrik = (text: string) =>
    new Paragraph({
      spacing: { before: 160, after: 40 },
      children: [
        new TextRun({ text, bold: true, size: 22, color: MALL_FARGER.rubrik, font: "Calibri" }),
      ],
    });

  const brod = (text: string, opts: { color?: string; italic?: boolean } = {}) =>
    new Paragraph({
      spacing: { after: 100 },
      children: [
        new TextRun({
          text,
          italics: opts.italic,
          color: opts.color ?? MALL_FARGER.brodtext,
          size: 22,
          font: "Calibri",
        }),
      ],
    });

  const sorterade = [...omraden].sort((a, b) => a.sortering - b.sortering);
  const utanOmrade = affarsmal.filter((a) => !a.malomrade_id);

  const kropp: Paragraph[] = [];

  for (const o of sorterade) {
    kropp.push(underrubrik(o.titel));
    if (o.beskrivning) kropp.push(brod(o.beskrivning, { color: MALL_FARGER.dampad }));

    const koppl = affarsmal
      .filter((a) => a.malomrade_id === o.id)
      .sort((a, b) => a.sortering - b.sortering);

    if (koppl.length === 0) {
      kropp.push(brod("Inga affärsmål registrerade under detta målområde.", { italic: true, color: MALL_FARGER.dampad }));
      continue;
    }
    for (const a of koppl) {
      kropp.push(affarsmalRubrik(a.titel));
      if (a.beskrivning) {
        kropp.push(...rikTextParagrafer(a.beskrivning));
      }
    }
  }

  if (utanOmrade.length > 0) {
    kropp.push(underrubrik("Övriga affärsmål"));
    for (const a of utanOmrade.sort((x, y) => x.sortering - y.sortering)) {
      kropp.push(affarsmalRubrik(a.titel));
      if (a.beskrivning) {
        kropp.push(...rikTextParagrafer(a.beskrivning));
      }
    }
  }

  const doc = new Document({
    creator: "Rodret",
    title: `Affärsplan ${ar}`,
    styles: {
      default: { document: { run: { font: "Calibri", size: 22 } } },
      paragraphStyles: [
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: { size: 40, bold: true, font: "Calibri", color: MALL_FARGER.rubrik },
          paragraph: { spacing: { before: 240, after: 160 }, outlineLevel: 0 },
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1200, right: 1200, bottom: 1200, left: 1200 },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `Affärsplan ${ar} · Organisationen`,
                    size: 16,
                    color: MALL_FARGER.dampad,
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
                alignment: AlignmentType.CENTER,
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
            spacing: { before: 240, after: 60 },
            heading: HeadingLevel.HEADING_1,
            children: [
              new TextRun({ text: `Affärsplan ${ar}`, bold: true, size: 48, color: MALL_FARGER.rubrik, font: "Calibri" }),
            ],
          }),
          new Paragraph({
            spacing: { after: 240 },
            border: {
              bottom: { style: BorderStyle.SINGLE, size: 6, color: MALL_FARGER.rod, space: 4 },
            },
            children: [
              new TextRun({ text: "Exempelbolaget", size: 26, color: MALL_FARGER.dampad, font: "Calibri" }),
            ],
          }),
          rubrik("Målområden och affärsmål"),
          brod(
            "Affärsplanen anger ramen för året. Målområdena beskriver Organisationen:s prioriterade utvecklingsområden, och under varje målområde finns affärsmål som cheferna sedan kopplar sina verksamhetsmål till.",
            { color: MALL_FARGER.dampad },
          ),
          ...kropp,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  await sparaFil(blob, `affarsplan-${ar}.docx`);
}
