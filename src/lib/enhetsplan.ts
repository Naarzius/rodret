import type { Tables } from "@/integrations/supabase/types";
import type { Verksamhetsmal } from "./data";
import { rikTextTillPlain } from "./rik-text";
import { visaTal } from "./sifferformat";
import { AKTIVITET_LABEL, PERIOD_LABEL, TRAFIKLJUS_LABEL } from "./types";
import type { Period } from "./types";

export type Planval = { enhetId: string; ar: number; underenheter: boolean; grenIds: Set<string>; period: Period | null };
export function planmal<T extends Pick<Verksamhetsmal, "enhet_id" | "ar">>(mal: T[], val: Planval): T[] {
  return mal.filter((m) => m.ar === val.ar && val.grenIds.has(m.enhet_id) && (val.underenheter || m.enhet_id === val.enhetId));
}
export type Planunderlag = {
  namn: string; ar: number; period: Period | null; underenheter: boolean;
  mal: Verksamhetsmal[]; orgs: { id: string; namn: string }[];
  affars: { id: string; titel: string; malomrade_id: string | null }[];
  omraden: { id: string; titel: string }[];
  delomraden: { id: string; namn: string }[];
  hallbarhet: { id: string; titel: string }[];
  profiler: { id: string; namn: string | null }[];
  ansvar: Tables<"mal_ansvarig">[]; matt: Tables<"matt">[];
  varden: Tables<"mattvarde">[]; aktiviteter: Tables<"aktivitet">[]; uppfoljningar: Tables<"uppfoljning">[];
  budgetkommentarer?: Pick<Tables<"ekonomikommentar">, "enhet_id" | "kommentar" | "klarmarkerad_at" | "updated_at">[];
};
export type Planrad = { text: string; typ: "titel" | "ingress" | "mal" | "h2" | "h3" | "falt" | "text"; etikett?: string; varde?: string; nr?: string };
export function planrader(u: Planunderlag): Planrad[] {
  const r: Planrad[] = [];
  const add = (text: string | null | undefined, typ: Planrad["typ"] = "text") => {
    const plain = rikTextTillPlain(text);
    if (plain.trim()) r.push({ text: plain, typ });
  };
  const falt = (etikett: string, varde: string | null | undefined) => {
    const v = rikTextTillPlain(varde).trim();
    if (v) r.push({ text: `${etikett}: ${v}`, typ: "falt", etikett, varde: v });
  };
  const person = (id: string | null | undefined, fallback?: string | null) => u.profiler.find((p) => p.id === id)?.namn || fallback || "Ej utsedd";
  const datum = (v: string | null) => v ? v.slice(0, 10) : "Ej angivet";
  add(`Verksamhetsplan ${u.ar} – ${u.namn}`, "titel");
  add(`${u.mal.length} mål · ${u.underenheter ? "Inklusive underenheter" : "Enhetens egna mål"}`, "ingress");
  add(u.period ? `Uppföljning: ${PERIOD_LABEL[u.period]}` : "Plan utan perioduppföljning", "ingress");
  if (u.budgetkommentarer?.length) {
    add("Kommentar till budget", "h2");
    for (const b of u.budgetkommentarer) {
      add(u.orgs.find((o) => o.id === b.enhet_id)?.namn ?? u.namn, "h3");
      falt("Budgetkommentarens status", b.klarmarkerad_at ? "Klarmarkerad" : "Sparat utkast");
      falt("Senast sparad", datum(b.updated_at));
      add(b.kommentar);
    }
  }
  u.mal.forEach((m, mi) => {
    const a = u.affars.find((a) => a.id === m.affarsplansmal_id);
    const ansvar = u.ansvar.filter((a) => a.mal_id === m.id);
    r.push({ text: `Mål ${mi + 1}. ${rikTextTillPlain(m.titel)}`, typ: "mal", nr: `MÅL ${mi + 1}`, varde: rikTextTillPlain(m.titel) });
    falt("Enhet", u.orgs.find((o) => o.id === m.enhet_id)?.namn ?? "Ej angiven");
    const del = u.delomraden.find((d) => d.id === m.delomrade_id);
    if (del) falt("Delområde", del.namn);
    const status = { utkast: "Utkast", inskickad: "Väntar på granskning", godkand: "Godkänt", avvisad: "Behöver omformuleras" };
    falt("Status", m.avslutad_at ? "Avslutat" : status[m.status]);
    falt("Målområde", u.omraden.find((o) => o.id === a?.malomrade_id)?.titel ?? "Ingen koppling");
    falt("Affärsmål", a?.titel ?? "Ingen koppling");
    const extra = (m.beror_malomrade_ids ?? []).map((id) => u.omraden.find((o) => o.id === id)?.titel).filter(Boolean);
    if (extra.length) falt("Berör även", extra.join(", "));
    falt("Huvudansvarig", person(ansvar.find((a) => a.huvudansvarig)?.user_id, m.agare));
    const ovriga = ansvar.filter((a) => !a.huvudansvarig);
    if (ovriga.length) falt("Övriga målansvariga", ovriga.map((a) => person(a.user_id)).join(", "));
    add("Målformulering och beskrivning", "h2"); add(m.beskrivning || "Ingen beskrivning registrerad.");
    for (const [id, text] of [[m.hallbarhetsomrade_id, m.hallbarhet_bidrag], [m.hallbarhetsomrade2_id, m.hallbarhet_bidrag2]]) {
      if (id) { add(`Hållbarhet: ${u.hallbarhet.find((h) => h.id === id)?.titel ?? "Kopplat hållbarhetsområde"}`, "h2"); add(text); }
    }
    if (m.inskickad_at) falt("Inskickat", datum(m.inskickad_at));
    if (m.granskad_at) falt("Granskat", `${datum(m.granskad_at)} · ${person(m.granskad_av)}`);
    if (m.avvisad_kommentar) { add("Granskningskommentar", "h2"); add(m.avvisad_kommentar); }
    add("Nyckeltal", "h2");
    const matt = u.matt.filter((t) => t.mal_id === m.id);
    if (!matt.length) add("Inga nyckeltal registrerade.");
    matt.forEach((t, ti) => {
      const tn = rikTextTillPlain(t.namn);
      r.push(matt.length > 1 ? { text: `${ti + 1}. ${tn}`, typ: "h3", nr: String(ti + 1), varde: tn } : { text: tn, typ: "h3", varde: tn });
      falt("Utgångsvärde", visaTal(t.utgangsvarde)); falt("Målvärde", visaTal(t.malvarde));
      falt("Typ och enhet", `${t.typ === "tal" ? "Tal" : t.typ === "bedomning" ? "Bedömning" : t.typ}${t.enhet_text ? ` (${t.enhet_text})` : ""}`);
      const riktning: Record<string, string> = { upp: "Öka", ner: "Minska", stabil: "Bibehålla", oka: "Öka", minska: "Minska", bibehalla: "Bibehålla" };
      const frekvens: Record<string, string> = { manad: "Varje månad", kvartal: "Varje kvartal", tertial: "Varje tertial", halvar: "Varje halvår", ar: "En gång per år" };
      falt("Riktning", riktning[t.riktning] ?? t.riktning); falt("Mäts", frekvens[t.frekvens] ?? t.frekvens);
      falt("Källa/definition", t.kalla || "Ej angiven");
      falt("Ansvarig", person(t.ansvarig_user_id, t.ansvarig));
      if (Array.isArray(t.delmal)) for (const d of t.delmal) {
        if (d && typeof d === "object" && !Array.isArray(d)) falt(`Delmål ${String(d.period ?? "")}`, String(d.varde ?? "—"));
      }
      if (u.period) {
        const v = u.varden.find((v) => v.matt_id === t.id && v.ar === u.ar && v.period === u.period);
        falt(`Utfall ${PERIOD_LABEL[u.period]}`, visaTal(v?.varde)); add(v?.kommentar);
      }
    });
    add("Aktiviteter", "h2");
    const aktiviteter = u.aktiviteter.filter((a) => a.mal_id === m.id);
    if (!aktiviteter.length) add("Inga aktiviteter registrerade.");
    aktiviteter.forEach((a, ai) => {
      const at = rikTextTillPlain(a.titel);
      r.push({ text: `${ai + 1}. ${at}`, typ: "h3", nr: String(ai + 1), varde: at }); add(a.beskrivning);
      falt("Huvudansvarig", person(a.ansvarig_user_id, a.ansvarig));
      if (a.medverkande_user_ids?.length) falt("Medverkande", a.medverkande_user_ids.map((id) => person(id)).join(", "));
      falt("Slutdatum", datum(a.deadline)); falt("Status", AKTIVITET_LABEL[a.status]);
    });
    if (u.period) {
      add(`Måluppföljning · ${PERIOD_LABEL[u.period]}`, "h2");
      const f = u.uppfoljningar.find((f) => f.mal_id === m.id && f.ar === u.ar && f.period === u.period);
      add(f ? TRAFIKLJUS_LABEL[f.status] : "Ej rapporterat"); add(f?.kommentar);
      if (f) falt("Senast uppdaterat", datum(f.updated_at));
    }
    if (m.avslutad_at) { add("Årsavslut", "h2"); falt("Avslutat", `${datum(m.avslutad_at)} · ${person(m.avslutad_av)}`); const utfall: Record<string, string> = { uppnatt: "Uppnått", delvis: "Delvis uppnått", ej_uppnatt: "Ej uppnått" }; add(m.avslutad_utfall ? utfall[m.avslutad_utfall] ?? m.avslutad_utfall : null); add(m.avslutad_kommentar); }
  });
  return r;
}