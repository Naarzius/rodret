const ORIGIN = import.meta.env.VITE_APP_ORIGIN || "https://example.invalid";

export function notisSokvag(notis: { lank?: string | null; mal_id?: string | null; typ: string }): string {
  const path = notis.lank;
  if (path && /^\/(?!\/)[a-zA-Z0-9/_?=&%-]*$/.test(path)) return path;
  if (notis.mal_id) return `/mal/${encodeURIComponent(notis.mal_id)}`;
  if (notis.typ.includes("atgard") || notis.typ.includes("risk")) return "/intern-kontroll/atgarder";
  if (notis.typ.includes("kontroll")) return "/intern-kontroll/kontrollmoment";
  if (notis.typ.includes("behorighet") || notis.typ.includes("roll")) return "/mitt-team";
  if (notis.typ.includes("deadline") || notis.typ.includes("inlamning")) return "/uppfoljningar";
  if (notis.typ.includes("do_kort")) return "/do-board";
  return "/hem";
}

export function notisUrl(notis: Parameters<typeof notisSokvag>[0]) {
  return ORIGIN + notisSokvag(notis);
}

export function escapeMejlText(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

type MejlNotis = { titel: string; meddelande: string | null; typ: string; mal_id?: string | null; lank?: string | null };

export function notisSammanfattning(innehall: unknown) {
  if (!Array.isArray(innehall)) return [];
  return innehall.filter((n): n is MejlNotis => n !== null && typeof n === "object" && typeof n.titel === "string" && typeof n.typ === "string")
    .map((n) => ({ ...n, meddelande: typeof n.meddelande === "string" ? n.meddelande : null, mal_id: typeof n.mal_id === "string" ? n.mal_id : null, lank: typeof n.lank === "string" ? n.lank : null }));
}

export function notisMejl(notis: MejlNotis & { innehall?: unknown }) {
  if (notis.typ === "daglig_sammanfattning") {
    const rader = notisSammanfattning(notis.innehall);
    const granskning = rader.filter((n) => ["mal_inskickad", "chef_svar", "risk_att_granska"].includes(n.typ));
    const personligt = rader.filter((n) => !granskning.includes(n));
    const avsnitt = (titel: string, items: MejlNotis[]) => items.length ? `<h2>${titel} (${items.length})</h2><ul>${items.map((n) => `<li><a href="${escapeMejlText(notisUrl(n))}">${escapeMejlText(n.titel)}</a><p>${escapeMejlText(n.meddelande ?? "").replace(/\n/g, "<br>")}</p></li>`).join("")}</ul>` : "";
    return { amne: `Rodret: ${rader.length} nya händelser – daglig sammanfattning`, html: `<h1>Din dagliga sammanfattning</h1>${avsnitt("Granskning", granskning)}${avsnitt("Personligt", personligt)}<p><a href="${ORIGIN}/mina-notiser">Mina notiser</a></p><p>Organisationen · Rodret</p>` };
  }
  return {
    amne: `Rodret: ${notis.titel.replace(/[\r\n]/g, " ").slice(0, 180)}`,
    html: `<h1>${escapeMejlText(notis.titel)}</h1><p>${escapeMejlText(notis.meddelande ?? "")}</p><p><a href="${escapeMejlText(notisUrl(notis))}">${notisUrl(notis).includes("/riskinventering/guide") ? "Öppna guiden i Rodret" : "Öppna i Rodret"}</a></p><p>Organisationen · Rodret</p>`,
  };
}