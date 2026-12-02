import { z } from "zod";

export const TALHJALP = "Skriv ett tal, till exempel 1 234,56 eller 1,234.56. Tvetydiga tal tolkas europeiskt: 1,234 är ett decimaltal och 1.234 är 1 234. Ta bort enheter och annan text och försök igen.";

/** Human-entered values only. Database numbers must never be reparsed as localized text. */
export function tolkaTal(input: string | number | null | undefined): number | null {
  if (input == null || (typeof input === "string" && !input.trim())) return null;
  if (typeof input === "number") return z.number().finite().parse(input);
  let text = z.string().max(100).parse(input).trim().replace(/[\u00a0\u202f]/g, " ").replace(/^−/, "-");
  const sign = /^[+-]/.test(text) ? text.slice(0, 1) : "";
  text = text.replace(/^[+-]/, "");
  const fail = (): never => { throw new Error(TALHJALP); };
  if (!/^[\d., ]+$/.test(text)) return fail();
  let canonical: string;
  if (text.includes(" ")) {
    if (!/^\d{1,3}(?: \d{3})+(?:[.,]\d+)?$/.test(text)) return fail();
    canonical = text.replaceAll(" ", "").replace(",", ".");
  } else if (text.includes(",") && text.includes(".")) {
    const decimal = text.lastIndexOf(",") > text.lastIndexOf(".") ? "," : ".";
    const group = decimal === "," ? "." : ",";
    const parts = text.split(decimal);
    if (parts.length !== 2 || !/^\d+$/.test(parts[1])) return fail();
    const groups = parts[0].split(group);
    if (!/^\d{1,3}$/.test(groups[0]) || groups.slice(1).some((g) => !/^\d{3}$/.test(g))) return fail();
    canonical = `${groups.join("")}.${parts[1]}`;
  } else if (text.includes(",")) {
    if (/^\d+,\d+$/.test(text)) canonical = text.replace(",", ".");
    else if (/^\d{1,3}(?:,\d{3}){2,}$/.test(text)) canonical = text.replaceAll(",", "");
    else return fail();
  } else if (/^\d{1,3}(?:\.\d{3})+$/.test(text)) {
    canonical = text.replaceAll(".", "");
  } else {
    if (!/^\d+(?:\.\d+)?$/.test(text)) return fail();
    canonical = text;
  }
  const result = Number(sign + canonical);
  if (!Number.isFinite(result)) return fail();
  return result;
}

/** Comma decimal without grouping: an unambiguous persisted draft representation. */
export function europeisktTal(input: string | number | null | undefined): string {
  const value = tolkaTal(input);
  return value == null ? "" : value.toLocaleString("sv-SE", { useGrouping: false, maximumFractionDigits: 20 });
}

export function visaTal(value: number | null | undefined): string {
  return value == null ? "—" : value.toLocaleString("sv-SE", { maximumFractionDigits: 20 });
}

export function giltigtTal(input: string): boolean {
  try { tolkaTal(input); return true; } catch { return false; }
}

export const talSchema = z.union([z.string().max(100), z.number().finite(), z.null()])
  .transform((value, ctx) => {
    try { return tolkaTal(value); } catch { ctx.addIssue({ code: "custom", message: TALHJALP }); return z.NEVER; }
  });

export function normaliseraMatt<T extends { typ?: string; malvarde: string; utgangsvarde: string; delmal?: { period: string; varde: string }[] }>(rows: T[]): T[] {
  return rows.map((row) => row.typ === "bedomning" ? row : ({
    ...row, malvarde: europeisktTal(row.malvarde), utgangsvarde: europeisktTal(row.utgangsvarde),
    ...(row.delmal ? { delmal: row.delmal.map((d) => ({ ...d, varde: europeisktTal(d.varde) })) } : {}),
  }));
}
/** Suggested (not user-typed) values: keep only a valid number, otherwise leave the field empty. */
export function forslagsTal(input: string | number | null | undefined): string {
  try { return europeisktTal(input); } catch { return ""; }
}
