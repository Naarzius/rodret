/**
 * Rik text (formaterad text) i Rodret.
 *
 * Texter sparas som enkel HTML (p, h2, h3, ul/ol/li, strong, em, u, br).
 * Äldre texter är ren text — hanteras transparent av hjälpfunktionerna nedan.
 */

const TILLATNA_TAGGAR = new Set([
  "p", "br", "strong", "b", "em", "i", "u", "h2", "h3", "ul", "ol", "li", "blockquote", "div", "span",
]);

export function arRikText(s: string | null | undefined): boolean {
  if (!s) return false;
  return /<(p|div|br|ul|ol|li|h2|h3|strong|b|em|i|u|blockquote)\b[^>]*>/i.test(s);
}

/** Tar bort allt utom en liten vitlista av taggar, samt alla attribut. */
export function saneraRikText(html: string): string {
  let ut = html
    // ta bort script/style/iframe helt (inkl innehåll)
    .replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, "")
    // ta bort kommentarer
    .replace(/<!--[\s\S]*?-->/g, "");

  ut = ut.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (_m, tag: string, _attr: string) => {
    const t = tag.toLowerCase();
    if (!TILLATNA_TAGGAR.has(t)) return "";
    const stangd = /^<\//.test(_m) ? "/" : "";
    const sjalvstangande = t === "br" ? " /" : "";
    return `<${stangd}${t}${sjalvstangande}>`;
  });

  return ut;
}

function avkoda(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/** HTML → läsbar ren text (för Word-fallback, AI-underlag, sökningar). */
export function rikTextTillPlain(s: string | null | undefined): string {
  if (!s) return "";
  if (!arRikText(s)) return /&(nbsp|amp|lt|gt|quot|#39);/.test(s) ? avkoda(s).replace(/\u00a0/g, " ") : s;
  return avkoda(
    s
      .replace(/<li[^>]*>/gi, "\n• ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|h2|h3|li|div|blockquote)>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/[ \t\u00a0]+\n/g, "\n")
    .replace(/\n[ \t\u00a0]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type RikBlockTyp = "rubrik" | "underrubrik" | "stycke" | "punkt" | "numrerad";
export type RikRun = { text: string; bold?: boolean; italic?: boolean; underline?: boolean };
export type RikBlock = { typ: RikBlockTyp; runs: RikRun[] };

/**
 * HTML → block med formaterade textrutor. Används av Word-exporten så att
 * fetstil, kursiv, rubriker och listor följer med ut i dokumentet.
 */
export function rikTextTillBlock(s: string | null | undefined): RikBlock[] {
  if (!s) return [];
  if (!arRikText(s)) {
    return s
      .split(/\n+/)
      .map((rad) => rad.trim())
      .filter(Boolean)
      .map((rad) => ({ typ: "stycke" as const, runs: [{ text: rad }] }));
  }

  const html = saneraRikText(s);
  const block: RikBlock[] = [];
  const blockRe = /<(h2|h3|p|li|blockquote|div)>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  let hittade = false;
  let numrerad = false;

  // Håll reda på om vi är i en ol för att välja punkt/numrerad
  const olRanges: Array<[number, number]> = [];
  const olRe = /<ol>[\s\S]*?<\/ol>/gi;
  let om: RegExpExecArray | null;
  while ((om = olRe.exec(html))) olRanges.push([om.index, om.index + om[0].length]);

  while ((m = blockRe.exec(html))) {
    hittade = true;
    const tag = m[1].toLowerCase();
    const inre = m[2];
    numrerad = olRanges.some(([a, b]) => m!.index >= a && m!.index < b);
    const typ: RikBlockTyp =
      tag === "h2" ? "rubrik" : tag === "h3" ? "underrubrik" : tag === "li" ? (numrerad ? "numrerad" : "punkt") : "stycke";
    const runs = tillRuns(inre);
    if (runs.length === 0) continue;
    block.push({ typ, runs });
  }

  if (!hittade) {
    const runs = tillRuns(html);
    if (runs.length) block.push({ typ: "stycke", runs });
  }
  return block;
}

function tillRuns(inre: string): RikRun[] {
  const runs: RikRun[] = [];
  const bitar = inre.split(/(<\/?(?:strong|b|em|i|u|br)\s*\/?>)/gi);
  let bold = false;
  let italic = false;
  let underline = false;
  for (const bit of bitar) {
    if (!bit) continue;
    const taggMatch = bit.match(/^<(\/?)(strong|b|em|i|u|br)\s*\/?>$/i);
    if (taggMatch) {
      const stangd = taggMatch[1] === "/";
      const t = taggMatch[2].toLowerCase();
      if (t === "b" || t === "strong") bold = !stangd;
      else if (t === "i" || t === "em") italic = !stangd;
      else if (t === "u") underline = !stangd;
      else if (t === "br") runs.push({ text: "\n" });
      continue;
    }
    const text = avkoda(bit.replace(/<[^>]+>/g, ""));
    if (!text.trim() && !text.includes("\n")) continue;
    runs.push({ text, bold: bold || undefined, italic: italic || undefined, underline: underline || undefined });
  }
  return runs.filter((r) => r.text.length > 0);
}

/** Ren text → enkel HTML (används när gammal text öppnas i editorn). */
export function plainTillRikText(s: string | null | undefined): string {
  if (!s) return "";
  if (arRikText(s)) return s;
  return s
    .split(/\n{2,}/)
    .map(
      (stycke) =>
        `<p>${stycke
          .split(/\n/)
          .map((r) => escapeHtml(r))
          .join("<br />")}</p>`,
    )
    .join("");
}

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
