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
  WidthType,
  BorderStyle,
  ShadingType,
  Header,
  Footer,
  PageNumber,
  AlignmentType,
  ImageRun,
} from "docx";
import * as XLSX from "xlsx";
import { toPng } from "html-to-image";
import jsPDF from "jspdf";
import { MALL_FARGER } from "./rapport-mall";
import { AKTIVITET_LABEL } from "@/lib/types";
import type {
  Malomrade,
  Affarsplansmal,
  Verksamhetsmal,
  Organisationsenhet,
} from "@/lib/data";
import type { AktivitetStatus, Trafikljus } from "@/lib/types";
import orgLogo from "@/assets/org-logo.png.asset.json";

export type ExportDetalj = {
  matt: { id: string; namn: string; enhet_text: string | null; malvarde: number | null }[];
  aktiviteter: { id: string; titel: string; status: AktivitetStatus }[];
  senasteTrafikljus: Trafikljus | null;
};

export type ExportData = {
  ar: number;
  enhetLabel: string;
  omraden: Malomrade[];
  affars: Affarsplansmal[];
  mal: Verksamhetsmal[];
  enhetById: Map<string, Organisationsenhet>;
  detaljer: Record<string, ExportDetalj>;
};

function trafikljusText(tl: Trafikljus | null): string {
  if (tl === "gron") return "På rätt spår";
  if (tl === "gul") return "Risk / avvikelse";
  if (tl === "rod") return "Kräver åtgärd";
  return "Utan status";
}

function filnamn(ar: number, enhetLabel: string, ext: string): string {
  const slug = enhetLabel
    .replace(/[åä]/gi, "a")
    .replace(/[ö]/gi, "o")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/(^-|-$)/g, "");
  return `roda-traden-${ar}-${slug}.${ext}`;
}

function ladda(blob: Blob, namn: string) {
  return sparaFil(blob, namn);
}

/* ── PNG / PDF via html-to-image ───────────────────────────────── */

async function fangaNod(node: HTMLElement): Promise<string> {
  // Vit bakgrund för läsbarhet i export
  return toPng(node, {
    backgroundColor: "#ffffff",
    pixelRatio: 2,
    cacheBust: true,
    // Se till att hela bredden fångas även om sidan har horisontell scroll
    width: node.scrollWidth,
    height: node.scrollHeight,
    style: {
      width: `${node.scrollWidth}px`,
      height: `${node.scrollHeight}px`,
    },
  });
}

export async function exporteraPng(node: HTMLElement, data: ExportData) {
  const dataUrl = await fangaNod(node);
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  ladda(blob, filnamn(data.ar, data.enhetLabel, "png"));
}

export async function exporteraPdf(node: HTMLElement, data: ExportData) {
  const dataUrl = await fangaNod(node);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Kunde inte ladda bild"));
    img.src = dataUrl;
  });

  // Landskap A3 för att få plats med hela kedjan
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a3" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 10;

  // Titel
  pdf.setFontSize(16);
  pdf.setTextColor(26, 26, 26);
  pdf.text(`Den röda tråden ${data.ar}`, margin, margin + 4);
  pdf.setFontSize(10);
  pdf.setTextColor(107, 107, 107);
  pdf.text(data.enhetLabel, margin, margin + 10);
  pdf.text(
    `Utskriven ${new Date().toLocaleDateString("sv-SE")}`,
    pageW - margin,
    margin + 10,
    { align: "right" },
  );

  const topOffset = margin + 14;
  const availW = pageW - margin * 2;
  const availH = pageH - topOffset - margin;
  const ratio = img.width / img.height;
  let w = availW;
  let h = w / ratio;
  if (h > availH) {
    h = availH;
    w = h * ratio;
  }
  const x = margin + (availW - w) / 2;
  pdf.addImage(dataUrl, "PNG", x, topOffset, w, h);
  pdf.save(filnamn(data.ar, data.enhetLabel, "pdf"));
}

/* ── Excel ─────────────────────────────────────────────────────── */

export function exporteraExcel(data: ExportData) {
  const affarsById = new Map(data.affars.map((a) => [a.id, a]));
  const omradeById = new Map(data.omraden.map((o) => [o.id, o]));

  const rader = data.mal.map((m) => {
    const ap = m.affarsplansmal_id ? affarsById.get(m.affarsplansmal_id) : null;
    const omr = ap?.malomrade_id ? omradeById.get(ap.malomrade_id) : null;
    const enhet = data.enhetById.get(m.enhet_id);
    const det = data.detaljer[m.id];
    const matt = det?.matt ?? [];
    const akt = det?.aktiviteter ?? [];
    return {
      Målområde: omr?.titel ?? "—",
      Affärsmål: ap?.titel ?? "—",
      Verksamhetsmål: m.titel,
      Enhet: enhet?.namn ?? "—",
      Ägare: m.agare ?? "—",
      Status: trafikljusText(det?.senasteTrafikljus ?? null),
      "Antal nyckeltal": matt.length,
      Nyckeltal: matt
        .map((n) =>
          n.malvarde != null
            ? `${n.namn} (mål: ${n.malvarde}${n.enhet_text ? ` ${n.enhet_text}` : ""})`
            : n.namn,
        )
        .join("; "),
      "Antal aktiviteter": akt.length,
      "Aktiviteter klara": akt.filter((a) => a.status === "klar").length,
      Aktiviteter: akt
        .map((a) => `${a.titel} [${AKTIVITET_LABEL[a.status] ?? a.status}]`)
        .join("; "),
    };
  });

  const ws = XLSX.utils.json_to_sheet(rader);
  // Kolumnbredder
  ws["!cols"] = [
    { wch: 22 }, { wch: 28 }, { wch: 34 }, { wch: 22 }, { wch: 18 },
    { wch: 18 }, { wch: 10 }, { wch: 50 }, { wch: 10 }, { wch: 10 }, { wch: 60 },
  ];

  // Målområdes-sammanfattning
  const perOmrade = new Map<string, { titel: string; antal: number; gron: number; gul: number; rod: number }>();
  for (const m of data.mal) {
    const ap = m.affarsplansmal_id ? affarsById.get(m.affarsplansmal_id) : null;
    const omr = ap?.malomrade_id ? omradeById.get(ap.malomrade_id) : null;
    const key = omr?.id ?? "__utan";
    const bucket = perOmrade.get(key) ?? {
      titel: omr?.titel ?? "Utan målområde",
      antal: 0, gron: 0, gul: 0, rod: 0,
    };
    bucket.antal++;
    const tl = data.detaljer[m.id]?.senasteTrafikljus;
    if (tl === "gron") bucket.gron++;
    else if (tl === "gul") bucket.gul++;
    else if (tl === "rod") bucket.rod++;
    perOmrade.set(key, bucket);
  }
  const sammanfattning = Array.from(perOmrade.values()).map((b) => ({
    Målområde: b.titel,
    "Antal mål": b.antal,
    "På rätt spår": b.gron,
    "Risk/avvikelse": b.gul,
    "Kräver åtgärd": b.rod,
    "Utan status": b.antal - b.gron - b.gul - b.rod,
  }));
  const ws2 = XLSX.utils.json_to_sheet(sammanfattning);
  ws2["!cols"] = [{ wch: 30 }, { wch: 12 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 14 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Röda tråden");
  XLSX.utils.book_append_sheet(wb, ws2, "Per målområde");
  XLSX.writeFile(wb, filnamn(data.ar, data.enhetLabel, "xlsx"));
}

/* ── Word ──────────────────────────────────────────────────────── */

export async function exporteraWord(data: ExportData, treeNode?: HTMLElement | null) {
  let logoBuf: ArrayBuffer | null = null;
  try {
    const res = await fetch(orgLogo.url);
    logoBuf = await res.arrayBuffer();
  } catch {
    logoBuf = null;
  }

  // Bilaga: fånga trädet som PNG om noden är tillgänglig
  let treeImg: { data: ArrayBuffer; width: number; height: number } | null = null;
  if (treeNode) {
    try {
      const dataUrl = await fangaNod(treeNode);
      const res = await fetch(dataUrl);
      const buf = await res.arrayBuffer();
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("bild"));
        img.src = dataUrl;
      });
      // Skala till maxbredd i landskaps-A4 = ~24cm ≈ 907px vid 96dpi
      const maxW = 900;
      const ratio = img.width / img.height;
      const w = Math.min(maxW, img.width);
      const h = w / ratio;
      treeImg = { data: buf, width: Math.round(w), height: Math.round(h) };
    } catch {
      treeImg = null;
    }
  }

  const H1 = (t: string) =>
    new Paragraph({
      spacing: { before: 400, after: 160 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12, color: MALL_FARGER.rod, space: 4 },
      },
      children: [new TextRun({ text: t, bold: true, size: 36, color: MALL_FARGER.rubrik, font: "Calibri" })],
    });

  const H2 = (t: string) =>
    new Paragraph({
      spacing: { before: 280, after: 100 },
      children: [
        new TextRun({ text: t.toUpperCase(), bold: true, size: 22, color: MALL_FARGER.rod, font: "Calibri" }),
      ],
    });

  const H3 = (t: string) =>
    new Paragraph({
      spacing: { before: 200, after: 60 },
      children: [
        new TextRun({ text: t, bold: true, size: 24, color: MALL_FARGER.rubrik, font: "Calibri" }),
      ],
    });

  const brod = (t: string, opts: { italic?: boolean; color?: string } = {}) =>
    new Paragraph({
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: t,
          italics: opts.italic,
          color: opts.color ?? MALL_FARGER.brodtext,
          size: 22,
          font: "Calibri",
        }),
      ],
    });

  const affarsById = new Map(data.affars.map((a) => [a.id, a]));
  const omradeById = new Map(data.omraden.map((o) => [o.id, o]));

  // mål → grupperade
  const malPerAffars = new Map<string, Verksamhetsmal[]>();
  const malUtanAffars: Verksamhetsmal[] = [];
  for (const m of data.mal) {
    if (m.affarsplansmal_id && affarsById.has(m.affarsplansmal_id)) {
      const arr = malPerAffars.get(m.affarsplansmal_id) ?? [];
      arr.push(m);
      malPerAffars.set(m.affarsplansmal_id, arr);
    } else {
      malUtanAffars.push(m);
    }
  }

  const affarsPerOmrade = new Map<string, Affarsplansmal[]>();
  for (const a of data.affars) {
    const key = a.malomrade_id ?? "__utan";
    const arr = affarsPerOmrade.get(key) ?? [];
    arr.push(a);
    affarsPerOmrade.set(key, arr);
  }

  const malCard = (m: Verksamhetsmal) => {
    const det = data.detaljer[m.id];
    const tl = trafikljusText(det?.senasteTrafikljus ?? null);
    const enhet = data.enhetById.get(m.enhet_id)?.namn ?? "—";
    const linje = { style: BorderStyle.SINGLE, size: 4, color: MALL_FARGER.linje };
    const borders = { top: linje, bottom: linje, left: linje, right: linje };
    const matt = det?.matt ?? [];
    const akt = det?.aktiviteter ?? [];

    const mattPara =
      matt.length > 0
        ? matt.map(
            (n) =>
              new Paragraph({
                spacing: { before: 20 },
                children: [
                  new TextRun({ text: "• ", size: 18, color: MALL_FARGER.dampad, font: "Calibri" }),
                  new TextRun({ text: n.namn, size: 18, color: MALL_FARGER.brodtext, font: "Calibri" }),
                  ...(n.malvarde != null
                    ? [
                        new TextRun({
                          text: ` (mål: ${n.malvarde}${n.enhet_text ? ` ${n.enhet_text}` : ""})`,
                          size: 16,
                          color: MALL_FARGER.dampad,
                          font: "Calibri",
                        }),
                      ]
                    : []),
                ],
              }),
          )
        : [
            new Paragraph({
              children: [
                new TextRun({
                  text: "Inga nyckeltal registrerade.",
                  italics: true,
                  size: 16,
                  color: MALL_FARGER.dampad,
                  font: "Calibri",
                }),
              ],
            }),
          ];

    const aktPara =
      akt.length > 0
        ? akt.map(
            (a) =>
              new Paragraph({
                spacing: { before: 20 },
                children: [
                  new TextRun({ text: "• ", size: 18, color: MALL_FARGER.dampad, font: "Calibri" }),
                  new TextRun({ text: a.titel, size: 18, color: MALL_FARGER.brodtext, font: "Calibri" }),
                  new TextRun({
                    text: ` — ${AKTIVITET_LABEL[a.status] ?? a.status}`,
                    size: 16,
                    color: MALL_FARGER.dampad,
                    font: "Calibri",
                  }),
                ],
              }),
          )
        : [
            new Paragraph({
              children: [
                new TextRun({
                  text: "Inga aktiviteter registrerade.",
                  italics: true,
                  size: 16,
                  color: MALL_FARGER.dampad,
                  font: "Calibri",
                }),
              ],
            }),
          ];

    return new Table({
      width: { size: 9120, type: WidthType.DXA },
      columnWidths: [4560, 4560],
      rows: [
        new TableRow({
          children: [
            new TableCell({
              borders,
              width: { size: 9120, type: WidthType.DXA },
              columnSpan: 2,
              margins: { top: 140, bottom: 100, left: 160, right: 160 },
              shading: { fill: "FAFAFA", type: ShadingType.CLEAR, color: "auto" },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: m.titel, bold: true, size: 22, color: MALL_FARGER.rubrik, font: "Calibri" }),
                  ],
                }),
                new Paragraph({
                  spacing: { before: 40 },
                  children: [
                    new TextRun({
                      text: `${enhet} · ${m.agare ?? "Ingen ägare"} · ${tl}`,
                      size: 18,
                      color: MALL_FARGER.dampad,
                      font: "Calibri",
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
        new TableRow({
          children: [
            new TableCell({
              borders,
              width: { size: 4560, type: WidthType.DXA },
              margins: { top: 100, bottom: 120, left: 160, right: 160 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: "Nyckeltal", bold: true, size: 18, color: MALL_FARGER.rubrik, font: "Calibri" }),
                  ],
                }),
                ...mattPara,
              ],
            }),
            new TableCell({
              borders,
              width: { size: 4560, type: WidthType.DXA },
              margins: { top: 100, bottom: 120, left: 160, right: 160 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({ text: "Aktiviteter", bold: true, size: 18, color: MALL_FARGER.rubrik, font: "Calibri" }),
                  ],
                }),
                ...aktPara,
              ],
            }),
          ],
        }),
      ],
    });
  };

  const kropp: (Paragraph | Table)[] = [];

  const skrivOmrade = (omrade: Malomrade | null, aparIds: Affarsplansmal[]) => {
    kropp.push(H2(omrade?.titel ?? "Utan målområde"));
    if (omrade?.beskrivning) kropp.push(brod(omrade.beskrivning, { color: MALL_FARGER.dampad }));
    if (aparIds.length === 0) {
      kropp.push(brod("Inga affärsmål registrerade.", { italic: true, color: MALL_FARGER.dampad }));
      return;
    }
    for (const ap of [...aparIds].sort((a, b) => a.sortering - b.sortering)) {
      kropp.push(H3(ap.titel));
      if (ap.beskrivning) kropp.push(brod(ap.beskrivning, { color: MALL_FARGER.dampad }));
      const koppl = malPerAffars.get(ap.id) ?? [];
      if (koppl.length === 0) {
        kropp.push(brod("Inga verksamhetsmål kopplade.", { italic: true, color: MALL_FARGER.dampad }));
      } else {
        for (const m of koppl) {
          kropp.push(malCard(m));
          kropp.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
        }
      }
    }
  };

  for (const o of [...data.omraden].sort((a, b) => a.sortering - b.sortering)) {
    skrivOmrade(o, affarsPerOmrade.get(o.id) ?? []);
  }
  const utanOmrade = affarsPerOmrade.get("__utan") ?? [];
  if (utanOmrade.length > 0 || malUtanAffars.length > 0) {
    kropp.push(H2("Övrigt"));
    for (const ap of utanOmrade) {
      kropp.push(H3(ap.titel));
      const koppl = malPerAffars.get(ap.id) ?? [];
      for (const m of koppl) {
        kropp.push(malCard(m));
        kropp.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
      }
    }
    if (malUtanAffars.length > 0) {
      kropp.push(H3("Verksamhetsmål utan affärsmål"));
      for (const m of malUtanAffars) {
        kropp.push(malCard(m));
        kropp.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
      }
    }
  }

  const utskriven = new Date().toLocaleDateString("sv-SE", {
    year: "numeric", month: "long", day: "numeric",
  });

  const doc = new Document({
    creator: "Rodret",
    title: `Den röda tråden ${data.ar}`,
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
                  new TextRun({ text: "Rodret · Exempelbolaget", size: 16, color: MALL_FARGER.dampad, font: "Calibri" }),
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
              new TextRun({ text: `Den röda tråden ${data.ar}`, bold: true, size: 52, color: MALL_FARGER.rubrik, font: "Calibri" }),
            ],
          }),
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({ text: data.enhetLabel, size: 28, color: MALL_FARGER.dampad, font: "Calibri" }),
            ],
          }),
          new Paragraph({
            spacing: { after: 400 },
            border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: MALL_FARGER.rod, space: 4 } },
            children: [
              new TextRun({ text: `Utskriven: ${utskriven}`, size: 18, color: MALL_FARGER.dampad, font: "Calibri" }),
            ],
          }),

          H1("Spårbarhet från strategi till aktivitet"),
          brod(
            "Denna rapport visar hur Organisationen:s målområden hänger ihop hela vägen ner till konkreta verksamhetsmål, nyckeltal och aktiviteter — den röda tråden.",
            { color: MALL_FARGER.dampad },
          ),

          ...kropp,

          ...(treeImg
            ? [
                H1("Bilaga: Överblick av röda tråden"),
                brod(
                  "Skärmavbild från Rodret som visar hela styrkedjan i visuell form.",
                  { color: MALL_FARGER.dampad },
                ),
                new Paragraph({
                  children: [
                    new ImageRun({
                      type: "png",
                      data: treeImg.data,
                      transformation: { width: treeImg.width, height: treeImg.height },
                      altText: {
                        title: "Röda tråden",
                        description: "Överblick av styrkedjan",
                        name: "roda-traden",
                      },
                    }),
                  ],
                }),
              ]
            : []),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  ladda(blob, filnamn(data.ar, data.enhetLabel, "docx"));
}
