import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfiler, fetchAffarsplansmal, fetchMalomraden, type Verksamhetsmal } from "@/lib/data";
import { PERSPEKTIV, lasBedomningar, sammanstallBedomning, type Bedomningar, type PerspektivId } from "@/lib/enhetsbedomning";
import { taFramEnhetsoversikt } from "@/lib/enhetsoversikt.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Save, Send, RefreshCw, LockKeyhole, Target, Leaf, Gauge, MessageSquare, Sparkles, Pencil, UserRound, ArrowDownToLine, Loader2 } from "lucide-react";

export function useEnhetsbedomning(enhetId: string, ar: number) {
  return useQuery({ queryKey: ["enhetsgranskning", enhetId, ar], queryFn: async () => {
    const { data, error } = await supabase.from("enhetsgranskning").select("*").eq("enhet_id", enhetId).eq("ar", ar).maybeSingle();
    if (error) throw error;
    return data;
  } });
}
const IKONER = { affarsplan: Target, hallbarhet: Leaf, uppfoljning: Gauge };
export function Enhetsbedomning({ enhetId, ar, mal }: { enhetId: string; ar: number; mal: Verksamhetsmal[] }) {
  const qc = useQueryClient();
  const q = useEnhetsbedomning(enhetId, ar);
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const grupp = useQuery({ queryKey: ["granskargrupp"], queryFn: async () => {
    const { data, error } = await supabase.from("affarsplan_grupp").select("user_id");
    if (error) throw error;
    return data ?? [];
  } });
  const kommentarer = useQuery({ queryKey: ["enhetsgranskning-kommentar", enhetId, ar], queryFn: async () => {
    const { data, error } = await supabase.from("enhetsgranskning_kommentar").select("*").eq("enhet_id", enhetId).eq("ar", ar).order("created_at");
    if (error) throw error;
    return data ?? [];
  } });
  const affars = useQuery({ queryKey: ["affars", ar], queryFn: () => fetchAffarsplansmal(ar) });
  const omraden = useQuery({ queryKey: ["malomraden", ar], queryFn: () => fetchMalomraden(ar) });
  const [redigera, setRedigera] = useState(false);
  const [bedomningar, setBedomningar] = useState<Bedomningar>(lasBedomningar(null));
  const [anteckning, setAnteckning] = useState("");
  const [utkast, setUtkast] = useState("");
  const [status, setStatus] = useState("ej_paborjad");
  const [samordnare, setSamordnare] = useState("ingen");
  const [version, setVersion] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [kommentar, setKommentar] = useState(lasBedomningar(null));
  const [kommentarBusy, setKommentarBusy] = useState<PerspektivId | null>(null);
  const [ai, setAi] = useState<Awaited<ReturnType<typeof taFramEnhetsoversikt>> | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiFel, setAiFel] = useState<string | null>(null);
  const skapaAi = useServerFn(taFramEnhetsoversikt);
  const visa = redigera ? bedomningar : lasBedomningar(q.data?.perspektiv);
  const namn = (id: string | null | undefined) => profiler.data?.find((p) => p.id === id)?.namn ?? "Målgranskare";
  function oppna() {
    setBedomningar(lasBedomningar(q.data?.perspektiv)); setAnteckning(q.data?.anteckning ?? ""); setUtkast(q.data?.utkast ?? "");
    setStatus(q.data?.arbetsstatus ?? "ej_paborjad"); setSamordnare(q.data?.samordnare_id ?? "ingen"); setVersion(q.data?.updated_at ?? null); setRedigera(true);
  }
  async function spara() {
    setBusy(true);
    try {
      const { error } = await supabase.rpc("spara_enhetsbedomning", { _enhet: enhetId, _ar: ar, _anteckning: anteckning, _utkast: utkast, _status: status, _perspektiv: bedomningar, ...(samordnare !== "ingen" ? { _samordnare: samordnare } : {}), ...(version ? { _version: version } : {}) });
      if (error) throw error;
      setRedigera(false); await qc.invalidateQueries({ queryKey: ["enhetsgranskning", enhetId, ar] }); toast.success("Den gemensamma bedömningen är sparad");
    } catch (e) { toast.error("Kunde inte spara bedömningen", { description: e instanceof Error ? e.message : String((e as { message?: string }).message ?? e) }); }
    finally { setBusy(false); }
  }
  async function sparaVal(falt: { samordnare?: string; status?: string }) {
    setBusy(true);
    try {
      const d = q.data;
      const id = falt.samordnare ?? d?.samordnare_id ?? "ingen";
      const st = falt.status ?? d?.arbetsstatus ?? "ej_paborjad";
      const { error } = await supabase.rpc("spara_enhetsbedomning", { _enhet: enhetId, _ar: ar, _anteckning: d?.anteckning ?? "", _utkast: d?.utkast ?? "", _status: st, _perspektiv: lasBedomningar(d?.perspektiv), ...(id !== "ingen" ? { _samordnare: id } : {}), ...(d?.updated_at ? { _version: d.updated_at } : {}) });
      if (error) throw error;
      setSamordnare(id); setStatus(st); await qc.invalidateQueries({ queryKey: ["enhetsgranskning", enhetId, ar] }); toast.success(falt.status ? "Granskningsläget är sparat" : "Huvudansvarig är vald");
    } catch (e) { toast.error("Kunde inte spara valet", { description: String((e as { message?: string }).message ?? e) }); }
    finally { setBusy(false); }
  }
  async function kommentera(id: PerspektivId) {
    if (!kommentar[id].trim()) return;
    setKommentarBusy(id);
    try {
      const { error } = await supabase.from("enhetsgranskning_kommentar").insert({ enhet_id: enhetId, ar, perspektiv: id, meddelande: kommentar[id].trim() });
      if (error) throw error;
      setKommentar((v) => ({ ...v, [id]: "" })); await kommentarer.refetch(); toast.success("Din kommentar är tillagd");
    } catch (e) { toast.error("Kunde inte lägga till kommentaren", { description: String((e as { message?: string }).message ?? e) }); }
    finally { setKommentarBusy(null); }
  }
  async function skicka() {
    if (!q.data || !window.confirm("Skicka den samlade återkopplingen till enheten? Interna bedömningar och kommentarer skickas inte med.")) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("skicka_enhetsaterkoppling", { _enhet: enhetId, _ar: ar, _version: q.data.updated_at });
      if (error) throw error;
      await Promise.all([qc.invalidateQueries({ queryKey: ["enhetsgranskning", enhetId, ar] }), qc.invalidateQueries({ queryKey: ["enhetsaterkoppling", enhetId, ar] })]); toast.success("Återkopplingen är skickad till enheten");
    } catch (e) { toast.error("Kunde inte skicka återkopplingen", { description: String((e as { message?: string }).message ?? e) }); }
    finally { setBusy(false); }
  }
  async function taFramAi() {
    setAiBusy(true); setAiFel(null);
    try { setAi(await skapaAi({ data: { enhetId, ar } })); }
    catch (e) { setAiFel(e instanceof Error ? e.message : "AI-överblicken kunde inte tas fram."); }
    finally { setAiBusy(false); }
  }
  if (q.isPending) return <p>Laddar gemensam bedömning…</p>;
  if (q.isError) return <p role="alert">Bedömningen kunde inte läsas. <Button variant="outline" onClick={() => void q.refetch()}>Försök läsa igen</Button></p>;
  return <div className="space-y-8">
    <section className="space-y-6 rounded-xl border border-border border-t-4 border-t-primary bg-card p-6 shadow-sm sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-2xl font-bold">Gemensam bedömning</h2><p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground"><LockKeyhole className="h-4 w-4 shrink-0" />Internt arbetsmaterial · endast målgranskare</p></div></div>
      <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2 rounded-lg bg-muted/50 p-4"><Label htmlFor="samordnare" className="flex items-center gap-2"><UserRound className="h-4 w-4" />Huvudansvarig för granskningen</Label><Select disabled={busy} value={q.data?.samordnare_id ?? "ingen"} onValueChange={(v) => void sparaVal({ samordnare: v })}><SelectTrigger id="samordnare" className="w-full bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ingen">Ingen vald</SelectItem>{(profiler.data ?? []).filter((p) => grupp.data?.some((g) => g.user_id === p.id) || p.id === samordnare).map((p) => <SelectItem key={p.id} value={p.id}>{p.namn ?? "Målgranskare"}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2 rounded-lg bg-muted/50 p-4"><Label htmlFor="arbetsstatus">Granskningsläge</Label><Select disabled={busy} value={q.data?.arbetsstatus ?? "ej_paborjad"} onValueChange={(v) => void sparaVal({ status: v })}><SelectTrigger id="arbetsstatus" className="w-full bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ej_paborjad">Ej påbörjad</SelectItem><SelectItem value="pagar">Pågår</SelectItem><SelectItem value="klar">Genomgång klar</SelectItem></SelectContent></Select></div></div>
    </section>
    <section className="space-y-5 rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8"><div><h3 className="text-lg font-bold">Planens kopplingar</h3><p className="mt-1 text-sm text-muted-foreground">Klicka på ett område för att se vilka mål som är kopplade.</p></div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"><div className="divide-y divide-border rounded-lg border border-border px-4">{affars.isError || omraden.isError ? <p role="alert" className="py-4">Kopplingarna kunde inte läsas.</p> : affars.isPending || omraden.isPending ? <p className="py-4">Laddar kopplingar…</p> : (omraden.data ?? []).map((o) => {
        const kopplade = mal.filter((m) => affars.data?.find((a) => a.id === m.affarsplansmal_id)?.malomrade_id === o.id);
        return <details key={o.id} className="py-3"><summary className="flex cursor-pointer items-center justify-between gap-3 text-sm"><span className="font-semibold">{o.titel}</span><Badge variant="outline" className="shrink-0">{kopplade.length} mål</Badge></summary><ul className="mt-3 space-y-3 pl-3 text-sm">{kopplade.length ? kopplade.map((m) => <li key={m.id}><Link className="font-medium underline underline-offset-4" to="/affarsplan/granskning/$malId" params={{ malId: m.id }}>{m.titel}</Link><p className="mt-1 text-muted-foreground">{affars.data?.find((a) => a.id === m.affarsplansmal_id)?.titel}</p></li>) : <li className="text-muted-foreground">Inga mål har detta som huvudområde.</li>}</ul></details>;
      })}</div><dl className="space-y-4 rounded-lg border-l-4 border-brand-teal bg-muted/50 p-5"><div><dd className="text-3xl font-bold text-brand-teal">{mal.filter((m) => m.har_hallbarhet).length} / {mal.length}</dd><dt className="mt-1 text-sm">mål har hållbarhetsperspektiv</dt></div><div><dd className="text-xl font-bold">{mal.filter((m) => m.har_hallbarhet && !m.hallbarhet_bidrag?.trim()).length}</dd><dt className="text-sm text-muted-foreground">saknar beskrivning av hållbarhetsbidraget</dt></div><div><dd className="text-xl font-bold">{mal.filter((m) => !m.affarsplansmal_id).length}</dd><dt className="text-sm text-muted-foreground">saknar affärsmålskoppling</dt></div></dl></div>
      <p className="text-xs text-muted-foreground">Alla enhetens registrerade mål för {ar}, även utkast. Varje mål räknas en gång efter sitt huvudområde.</p>
    </section>
    <section className="space-y-5 border-y border-border bg-card px-5 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4"><div><h3 className="flex items-center gap-2 text-lg font-bold"><Sparkles className="h-5 w-5 text-brand-teal" />AI-överblick som stöd för er diskussion</h3><p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">Bedömer hur planen är tänkt att bidra – inte vad enheten redan har uppnått. Ni ansvarar för bedömningen och besluten.</p></div><Button variant="outline" className="border-brand-teal text-brand-teal" disabled={aiBusy || !mal.length} onClick={() => void taFramAi()}>{aiBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{aiBusy ? "Tar fram överblick…" : ai ? "Ta fram ny AI-överblick" : "Ta fram enhetsöverblick med AI"}</Button></div>
      {aiFel && <p role="alert" className="border-l-4 border-border bg-muted p-4 text-sm">{aiFel}</p>}
      {ai && <div className="space-y-6"><p className="max-w-4xl whitespace-pre-wrap text-base leading-relaxed">{ai.resultat.sammanfattning}</p><p className="text-xs text-muted-foreground">Framtaget {new Date(ai.skapad).toLocaleString("sv-SE")} · {ai.malIds.length} mål · {ai.dokument.filter((d) => d.harText).length} styrande dokument med originaltext · inte sparat som er bedömning</p>
        <div className="grid gap-6 xl:grid-cols-3">{PERSPEKTIV.map(({ id, titel }) => <div key={id} className="min-w-0 space-y-4 border-t-2 border-brand-teal pt-4"><h4 className="font-bold">{titel}</h4><p className="text-sm leading-relaxed">{ai.resultat[id].sammanfattning}</p>{([{ key: "bidrag", titel: "Tydliga bidrag" }, { key: "att_diskutera", titel: "Att diskutera" }] as const).map((del) => <div key={del.key}><h5 className="mb-2 text-sm font-semibold">{del.titel}</h5><ul className="space-y-4">{ai.resultat[id][del.key].map((f, i) => <li key={i} className="space-y-2 text-sm leading-relaxed"><p>{f.text}</p><details><summary className="cursor-pointer text-xs text-brand-teal">Visa källutdrag</summary><blockquote className="mt-2 border-l-2 border-border pl-3 text-muted-foreground">{f.citat}</blockquote>{f.mal_ids.map((mid) => <Link key={mid} className="mt-2 block text-xs underline" to="/affarsplan/granskning/$malId" params={{ malId: mid }}>{mal.find((m) => m.id === mid)?.titel ?? "Öppna målet"}</Link>)}</details></li>)}</ul></div>)}<div><h5 className="mb-2 text-sm font-semibold">Frågor inför granskningen</h5><ul className="list-disc space-y-2 pl-4 text-sm">{ai.resultat[id].fragor.map((f, i) => <li key={i}>{f}</li>)}</ul></div></div>)}</div>
        {ai.resultat.underlagsbegransningar.length > 0 && <div className="border-t border-border pt-4"><h4 className="mb-2 text-sm font-semibold">Underlagets begränsningar</h4><ul className="list-disc space-y-1 pl-4 text-sm text-muted-foreground">{ai.resultat.underlagsbegransningar.map((v, i) => <li key={i}>{v}</li>)}</ul></div>}
        <details className="text-sm"><summary className="cursor-pointer font-semibold">Styrande dokument i underlaget</summary><ul className="mt-2 space-y-1">{ai.dokument.map((d, i) => <li key={i}>{d.namn}{d.utkast ? " · utkast" : ""}{!d.harText ? " · originaltext saknas" : ""}</li>)}</ul></details>
      </div>}
    </section>
    <div className="grid items-start gap-6 xl:grid-cols-3">{PERSPEKTIV.map(({ id, titel, fraga }, i) => {
      const Ikon = IKONER[id];
      return <article key={id} className="min-w-0 rounded-lg border border-border bg-card"><header className="space-y-3 border-b border-border p-5"><div className="flex items-start gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-sm font-bold">{i + 1}</span><div><Ikon className="mb-2 h-5 w-5 text-brand-teal" /><h3 className="text-lg font-bold">{titel}</h3></div></div><p className="text-sm leading-relaxed text-muted-foreground">{fraga}</p></header>
        <div className="space-y-4 p-5"><Label htmlFor={`bedomning-${id}`} className="font-semibold">Gemensam bedömning</Label>{redigera ? <Textarea id={`bedomning-${id}`} rows={7} className="bg-card text-base leading-relaxed" value={visa[id]} onChange={(e) => setBedomningar((v) => ({ ...v, [id]: e.target.value }))} /> : <p className="min-h-20 whitespace-pre-wrap break-words text-sm leading-relaxed">{visa[id] || "Ingen gemensam bedömning ännu."}</p>}
        <div className="space-y-4 border-t border-border pt-4"><h4 className="flex items-center gap-2 text-sm font-semibold"><MessageSquare className="h-4 w-4" />Granskarnas tankar</h4>{kommentarer.isError ? <p role="alert" className="text-sm">Kommentarerna kunde inte läsas.</p> : kommentarer.isPending ? <p className="text-sm text-muted-foreground">Laddar kommentarer…</p> : <ul className="divide-y divide-border">{kommentarer.data?.filter((k) => k.perspektiv === id).map((k) => <li key={k.id} className="py-3 first:pt-0"><p className="text-xs font-semibold">{namn(k.forfattare_id)} <span className="font-normal text-muted-foreground">· {new Date(k.created_at).toLocaleString("sv-SE")}</span></p><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">{k.meddelande}</p></li>)}</ul>}
          <Label htmlFor={`kommentar-${id}`} className="text-sm">Din kommentar · {titel.toLowerCase()}</Label><Textarea id={`kommentar-${id}`} rows={3} className="bg-card" value={kommentar[id]} onChange={(e) => setKommentar((v) => ({ ...v, [id]: e.target.value }))} /><Button variant="outline" className="w-full" disabled={kommentarBusy !== null || !kommentar[id].trim()} onClick={() => void kommentera(id)}><Send className="h-4 w-4" />Lägg till kommentar</Button>
        </div></div></article>;
    })}</div>
    <section className="space-y-5 border-t border-border pt-6"><h3 className="text-lg font-bold">Övriga interna anteckningar</h3>{redigera ? <Textarea aria-label="Övriga interna anteckningar" rows={4} className="bg-card" value={anteckning} onChange={(e) => setAnteckning(e.target.value)} /> : <p className="max-w-4xl whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">{q.data?.anteckning || "Inga övriga anteckningar."}</p>}</section>
    <section className="space-y-5 border-y border-border bg-card p-5 sm:p-6"><h3 className="text-xl font-bold">Återkoppling till enheten</h3><p className="text-sm text-muted-foreground">Bara texten nedan skickas. Era interna bedömningar, kommentarer och AI-överblicken stannar hos målgranskarna.</p>{redigera ? <><Button variant="outline" disabled={!sammanstallBedomning(visa)} onClick={() => { if (utkast.trim() && !window.confirm("Ersätta återkopplingsutkastet med era tre gemensamma bedömningar?")) return; setUtkast(sammanstallBedomning(visa)); }}><ArrowDownToLine className="h-4 w-4" />Hämta era bedömningar till utkastet</Button><Label htmlFor="aterkopplingsutkast">Utkast till samlad återkoppling</Label><Textarea id="aterkopplingsutkast" rows={7} className="text-base leading-relaxed" value={utkast} onChange={(e) => setUtkast(e.target.value)} /><div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={spara}><Save className="h-4 w-4" />Spara gemensam bedömning</Button><Button variant="ghost" disabled={busy} onClick={() => setRedigera(false)}>Avbryt</Button></div></> : <><p className="max-w-4xl whitespace-pre-wrap break-words leading-relaxed">{q.data?.utkast || "Inget återkopplingsutkast ännu."}</p><div className="flex flex-wrap gap-3"><Button variant="outline" disabled={busy} onClick={oppna}><Pencil className="h-4 w-4" />Skriv bedömning och återkoppling</Button><Button disabled={busy || !q.data?.utkast.trim()} onClick={() => void skicka()}><Send className="h-4 w-4" />Skicka återkoppling till enheten</Button></div></>}</section>
    <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-muted-foreground">{q.data && <p>Senast sparat av {namn(q.data.updated_by)} · {new Date(q.data.updated_at).toLocaleString("sv-SE")}</p>}<Button variant="ghost" size="sm" disabled={busy} onClick={() => { if (redigera && !window.confirm("Läs in senaste versionen och lämna dina osparade ändringar?")) return; setRedigera(false); void q.refetch(); void kommentarer.refetch(); }}><RefreshCw className="h-4 w-4" />Läs in senaste versionen</Button></div>
  </div>;
}