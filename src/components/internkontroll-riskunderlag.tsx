import { useQuery } from "@tanstack/react-query";
import { fetchRiskMal } from "@/lib/risk-malkoppling";
import { fetchAtgarder, fetchKontrollmoment, fetchUtforanden, FREKVENS_LABEL, KM_STATUS_LABEL, ATGARD_STATUS_LABEL, ATGARD_PRIORITET_LABEL, ATGARD_URSPRUNG_LABEL, RISK_NIVA_LABEL, RISK_STATUS_LABEL, rikstniva, riskvarde, type Risk, type Kontrollmoment } from "@/lib/internkontroll";
import { rikTextTillPlain } from "@/lib/rik-text";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AlertTriangle, FileText, ListChecks, ShieldCheck } from "lucide-react";

function Uppgift({ label, text }: { label: string; text: string | null | undefined }) {
  const innehall = rikTextTillPlain(text ?? "").trim();
  return <div className="min-w-0"><h4 className="mb-2 text-sm font-semibold text-foreground">{label}</h4><p className={cn("max-w-prose whitespace-pre-line break-words text-sm leading-relaxed", !innehall && "text-muted-foreground italic")}>{innehall || "Ej angivet"}</p></div>;
}

function KontrollUnderlag({ km, namn }: { km: Kontrollmoment; namn: Map<string, string> }) {
  const utforanden = useQuery({ queryKey: ["ik-utf", km.id], queryFn: () => fetchUtforanden(km.id) });
  return <div className="space-y-4 border-y border-border bg-muted/20 px-4 py-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-base font-semibold">{km.namn}</h4><span className="text-xs font-semibold text-muted-foreground">{KM_STATUS_LABEL[km.status]} · {FREKVENS_LABEL[km.frekvens]}</span></div><div className="grid gap-3 sm:grid-cols-2"><Uppgift label="Ansvarig" text={namn.get(km.ansvarig ?? "")} /><Uppgift label="Nästa datum" text={km.nasta_deadline} /></div>
    <div className="grid gap-3 sm:grid-cols-2"><Uppgift label="Beskrivning" text={km.beskrivning} /><Uppgift label="Metod" text={km.metod} /><Uppgift label="Urval" text={km.urvalsbeskrivning} /><Uppgift label="Källa" text={km.kalla} />{km.kommentarsmall && <Uppgift label="Kommentarsmall" text={km.kommentarsmall} />}</div>
    {utforanden.isPending ? <p className="text-xs text-muted-foreground">Hämtar genomförda kontroller…</p> : utforanden.isError ? <div className="text-sm text-destructive">Genomförda kontroller kunde inte hämtas. <Button variant="link" size="sm" onClick={() => void utforanden.refetch()}>Försök igen</Button></div> : <div className="space-y-2">
      {!utforanden.data?.length && <p className="text-xs text-muted-foreground">Inga genomförda kontroller registrerade.</p>}
      {utforanden.data?.map(u => <div key={u.id} className="border-t border-border pt-2 text-sm"><p className="font-semibold">{u.utford_datum} · {u.avvikelse ? "Avvikelse" : "Ingen avvikelse"} · {u.utford_av_namn || namn.get(u.utford_av ?? "") || "Ej angivet"}</p><div className="mt-2 grid gap-2 sm:grid-cols-2"><Uppgift label="Bedömning" text={u.bedomning} /><Uppgift label="Kommentar" text={u.kommentar} />{u.period && <Uppgift label="Period" text={u.period} />}{u.klar != null && <Uppgift label="Genomförande" text={u.klar ? "Klart" : "Ej klart"} />}{u.avvikelse && <Uppgift label="Avvikelsebeskrivning" text={u.avvikelsebeskrivning} />}{u.urval && <Uppgift label="Urval" text={u.urval} />}</div></div>)}
    </div>}
  </div>;
}

export function InternkontrollRiskunderlag({ r, namn }: { r: Risk; namn: Map<string, string> }) {
  const underlag = useQuery({ queryKey: ["ik-bedomningsunderlag", r.id, r.mal_id], queryFn: async () => {
    const [kontroller, atgarder, mal] = await Promise.all([
      fetchKontrollmoment(r.id), fetchAtgarder(r.id),
      fetchRiskMal(r.id),
    ]);
    return { kontroller, atgarder, mal };
  } });
  const niva = rikstniva(r.sannolikhet, r.konsekvens);
  const saknas = [["beskrivning", r.beskrivning], ["orsak", r.orsak], ["konsekvensbeskrivning", r.konsekvens_beskrivning], ["riskägare", r.agare]].filter(([, v]) => !rikTextTillPlain(v ?? "").trim()).map(([label]) => label);
  if (r.sannolikhet == null) saknas.push("sannolikhet");
  if (r.konsekvens == null) saknas.push("konsekvens");
  return <div>
    <div className="grid grid-cols-2 items-stretch border-b border-border bg-muted/30 sm:grid-cols-[1fr_1fr_1.2fr]">
      <div className="space-y-2 border-r border-border px-5 py-5"><p className="text-sm font-semibold text-muted-foreground">Sannolikhet</p><p className="text-2xl font-bold tabular-nums">{r.sannolikhet ?? "—"}<span className="ml-2 text-sm font-normal text-muted-foreground">av 4</span></p></div>
      <div className="space-y-2 px-5 py-5"><p className="text-sm font-semibold text-muted-foreground">Konsekvens</p><p className="text-2xl font-bold tabular-nums">{r.konsekvens ?? "—"}<span className="ml-2 text-sm font-normal text-muted-foreground">av 4</span></p></div>
      <div data-risk-level={niva ?? "saknas"} className={cn("col-span-2 flex items-center justify-between gap-4 px-5 py-5 sm:col-span-1", niva === "lag" ? "bg-brand-green text-primary-foreground" : niva === "medium" ? "bg-org-yellow text-foreground" : niva === "hog" ? "bg-brand-red text-primary-foreground" : niva === "kritisk" ? "bg-brand-burgundy text-primary-foreground" : "bg-muted text-foreground")}><div><p className="text-sm font-semibold">Riskvärde</p><p className="mt-1 text-sm">{niva ? `${RISK_NIVA_LABEL[niva]} risknivå` : "Ej värderad"}</p></div><strong className="text-4xl tabular-nums">{riskvarde(r.sannolikhet, r.konsekvens) ?? "—"}</strong></div>
    </div>
    <div className="space-y-6 px-5 py-6 sm:px-6">
    {saknas.length > 0 && <div role="status" className="flex items-start gap-3 border border-border bg-status-yellow-bg p-4 text-sm"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><p><strong>Ofullständigt underlag</strong><br />{saknas.join(", ")} saknas.</p></div>}
    <section className="space-y-5"><h3 className="flex items-center gap-2 text-base font-bold"><FileText className="h-4 w-4 text-brand-red" />Riskunderlag</h3>
    <Uppgift label="Riskbeskrivning" text={r.beskrivning} />
    <div className="grid gap-6 border-t border-border pt-5 sm:grid-cols-2"><Uppgift label="Orsak" text={r.orsak} /><Uppgift label="Konsekvensbeskrivning" text={r.konsekvens_beskrivning} /></div>
    <div className="border-t border-border pt-5"><Uppgift label="Enhetens motivering till internkontrollplanen" text={r.ikp_motivering} /></div></section>
    <dl className="grid gap-x-6 gap-y-4 border-y border-border bg-muted/30 px-4 py-4 sm:grid-cols-2 lg:grid-cols-4">{[["Riskägare", namn.get(r.agare ?? "") ?? "Ej angivet"], ["Delområde", r.delomrade ?? "Ej angivet"], ["Riskens status", RISK_STATUS_LABEL[r.status]], ["Registrerad", `${new Date(r.created_at).toLocaleDateString("sv-SE")} · ${namn.get(r.skapad_av ?? "") ?? "Okänd"}`]].map(([label, value]) => <div key={label} className="min-w-0"><dt className="mb-1 text-xs font-semibold text-muted-foreground">{label}</dt><dd className="break-words text-sm font-medium">{value}</dd></div>)}</dl>
    {underlag.isPending ? <p className="text-sm text-muted-foreground">Hämtar mål, åtgärder och kontroller…</p> : underlag.isError ? <div role="alert" className="text-sm text-destructive">Riskens kompletterande underlag kunde inte hämtas. <Button variant="link" size="sm" onClick={() => void underlag.refetch()}>Försök igen</Button></div> : <>
      <Uppgift label="Kopplade verksamhetsmål" text={underlag.data.mal.map((k) => k.verksamhetsmal?.titel ?? "Kopplat mål kan inte visas med din behörighet").join("\n") || "Inget mål kopplat"} />
      <Uppgift label="Enhetens hantering" text={r.hantering_enhet} />
      <section className="space-y-4 border-t border-border pt-6"><h3 className="flex items-center gap-2 text-base font-bold"><ListChecks className="h-4 w-4 text-brand-red" />Åtgärder <span className="ml-auto text-sm font-medium text-muted-foreground">{underlag.data.atgarder.length} registrerade</span></h3>{!underlag.data.atgarder.length && <p className="text-sm text-muted-foreground">Inga åtgärder registrerade.</p>}{underlag.data.atgarder.map(a => <div key={a.id} className="space-y-3 border-y border-border bg-muted/20 px-4 py-4"><h4 className="text-sm font-semibold">{a.namn}</h4><p className="text-xs text-muted-foreground">{ATGARD_STATUS_LABEL[a.status]} · Ansvarig: {namn.get(a.ansvarig ?? "") ?? "Ej angivet"} · Klart senast: {a.deadline ?? "Ej angivet"}</p><Uppgift label="Beskrivning" text={a.beskrivning} />{a.klar_kommentar && <Uppgift label="Slutkommentar" text={a.klar_kommentar} />}</div>)}</section>
      <section className="space-y-4 border-t border-border pt-6"><h3 className="flex items-center gap-2 text-base font-bold"><ShieldCheck className="h-4 w-4 text-brand-red" />Kontrollmoment <span className="ml-auto text-sm font-medium text-muted-foreground">{underlag.data.kontroller.length} registrerade</span></h3>{!underlag.data.kontroller.length && <p className="text-sm text-muted-foreground">Inga kontrollmoment registrerade.</p>}{underlag.data.kontroller.map(km => <KontrollUnderlag key={km.id} km={km} namn={namn} />)}</section>
    </>}
    </div>
  </div>;
}