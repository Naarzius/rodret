import { createFileRoute, Link, Navigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Sparkles, FileDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { useAktivtAr } from "@/lib/verksamhetsar";
import { useAffarsplanAr } from "@/lib/affarsplan-ar";
import { raknaHelhet, OMRADE_HEX, ljusare, type HelhetAi } from "@/lib/malhelhet";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { taFramMalhelhet, foreslaMalhelhetSlutsats } from "@/lib/malhelhet.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MalhelhetPanel } from "@/components/malhelhet-panel";
import { HallbarhetGranskning } from "@/components/hallbarhet-granskning";
import { medGranskarbedomning } from "@/lib/hallbarhetsbedomning";
import { Andelsmatare, Tartdiagram } from "@/components/tartdiagram";

const OMRADESFARG = OMRADE_HEX.map((h) => `#${h}`);
const affarsmalHex = (oi: number, steg: number, antal: number) => ljusare(OMRADE_HEX[oi % OMRADE_HEX.length]!, antal > 1 ? (steg / (antal - 1)) * 0.45 : 0);
const kortTitel = (t: string) => t.replace(/^\s*\d+[.)]\s*/, "");

export const Route = createFileRoute("/_authenticated/affarsplan/granskning/helhetsbild")({
  head: () => ({ meta: [
    { title: "Strategisk överblick | Rodret Organisationen" },
    { name: "description", content: "Se hur alla enheters mål stödjer Organisationen:s affärsmål, målområden och hållbarhet." },
    { property: "og:title", content: "Strategisk överblick | Rodret Organisationen" },
    { property: "og:description", content: "Se hur alla enheters mål stödjer Organisationen:s affärsmål, målområden och hållbarhet." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Helhetsbild,
});

function Ruta({ titel, children }: { titel: string; children: React.ReactNode }) {
  return <section className="relative overflow-hidden rounded-xl border border-border bg-card p-6 shadow-sm"><span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-primary" /><h2 className="mb-4 text-lg font-bold">{titel}</h2>{children}</section>;
}
function Stapel({ titel, antal, max }: { titel: string; antal: number; max: number }) {
  return <li className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1"><span className="text-sm">{titel}</span><span className="text-sm font-bold tabular-nums">{antal}</span><span className="col-span-2 h-2 overflow-hidden rounded-full bg-muted"><span className={antal ? "block h-full bg-brand-teal" : "block h-full"} style={{ width: `${max ? (antal / max) * 100 : 0}%` }} /></span></li>;
}

function Helhetsbild() {
  const perm = usePermissions();
  const { user } = useAuth();
  const qc = useQueryClient();
  const [ar] = useAffarsplanAr(useAktivtAr());
  const [ai, setAi] = useState<HelhetAi | null>(null);
  const [laddar, setLaddar] = useState(false);
  const [slutsats, setSlutsats] = useState("");
  const [foreslar, setForeslar] = useState(false);
  const [oppetHb, setOppetHb] = useState<string | null>(null);
  const foreslaSlutsats = async () => {
    if (slutsats.trim() && !window.confirm("Förslaget ersätter texten i rutan. Det sparas inte förrän du klickar Spara slutsats. Vill du fortsätta?")) return;
    setForeslar(true);
    try { const svar = await foreslaMalhelhetSlutsats({ data: { ar } }); setSlutsats(svar.slutsats); toast.success("Förslaget ligger i rutan. Läs, ändra och spara när ni är nöjda."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Förslaget kunde inte tas fram."); }
    finally { setForeslar(false); }
  };
  const [detaljer, setDetaljer] = useState(true);
  const [filnamn, setFilnamn] = useState("");
  const [exporterar, setExporterar] = useState<string | null>(null);
  const [valtAffarsmal, setValtAffarsmal] = useState<string | null>(null);
  const data = useQuery({
    queryKey: ["malhelhet", ar],
    queryFn: async () => {
      const [e, m, a, o, h, s, b] = await Promise.all([
        supabase.from("organisationsenhet").select("id,namn"),
        supabase.from("verksamhetsmal").select("id,titel,enhet_id,status,affarsplansmal_id,har_hallbarhet,hallbarhetsomrade_id,hallbarhetsomrade2_id").eq("ar", ar),
        supabase.from("affarsplansmal").select("id,titel,malomrade_id").eq("ar", ar).order("sortering"),
        supabase.from("malomrade").select("id,titel").eq("ar", ar).order("sortering"),
        supabase.from("hallbarhetsomrade").select("id,namn").eq("aktiv", true).order("sortering"),
        supabase.from("malhelhet_slutsats").select("text,updated_at").eq("ar", ar).maybeSingle(),
        supabase.from("mal_hallbarhet_bedomning").select("mal_id,status,har_hallbarhet,hallbarhetsomrade_id"),
      ]);
      const fel = [e, m, a, o, h, s, b].find((r) => r.error);
      if (fel?.error) throw fel.error;
      return { enheter: e.data ?? [], egnaMal: m.data ?? [], mal: medGranskarbedomning(m.data ?? [], b.data ?? []), affarsmal: a.data ?? [], omraden: o.data ?? [], hallbarhet: (h.data ?? []).map((x) => ({ id: x.id, titel: x.namn })), slutsats: s.data };
    },
  });
  useEffect(() => { setSlutsats(data.data?.slutsats?.text ?? ""); }, [data.data?.slutsats?.text]);
  if (perm.loading) return <div className="p-8 text-sm text-muted-foreground">Laddar…</div>;
  if (!perm.isGranskare) return <Navigate to="/hem" />;
  const d = data.data;
  const r = d ? raknaHelhet(d.mal, d.affarsmal, d.omraden, d.hallbarhet) : null;
  const pct = (n: number) => (r && r.totalt ? Math.round((n / r.totalt) * 100) : 0);
  const enhetNamn = new Map((d?.enheter ?? []).map((x) => [x.id, x.namn]));
  const affarsmalFarg = (id: string) => {
    const am = r?.perAffarsmal ?? [];
    const a = am.find((x) => x.id === id);
    const oi = Math.max(0, (r?.perOmrade ?? []).findIndex((o) => o.id === a?.malomrade_id));
    const syskon = am.filter((x) => x.malomrade_id === a?.malomrade_id);
    const steg = syskon.findIndex((x) => x.id === id);
    return `#${affarsmalHex(oi, steg, syskon.length)}`;
  };
  const malTitel = new Map((d?.mal ?? []).map((m) => [m.id, m.titel]));

  const korAi = async () => {
    setLaddar(true);
    try { const svar = await taFramMalhelhet({ data: { ar } }); setAi(svar.resultat); if (svar.borttagna) toast.info(`${svar.borttagna} AI-påståenden togs bort eftersom deras källutdrag inte kunde hittas i underlaget.`); }
    catch (e) { toast.error(e instanceof Error ? e.message : "AI-bedömningen kunde inte tas fram."); }
    finally { setLaddar(false); }
  };
  const spara = async () => {
    if (!user) return;
    const { error } = await supabase.from("malhelhet_slutsats").upsert({ ar, text: slutsats, uppdaterad_av: user.id, updated_at: new Date().toISOString() });
    if (error) { toast.error("Slutsatsen kunde inte sparas."); return; }
    toast.success("Slutsatsen är sparad.");
    qc.invalidateQueries({ queryKey: ["malhelhet", ar] });
  };
  const exportera = async (format: "word" | "pdf" | "pptx") => {
    if (!r || !d) return;
    setExporterar(format);
    try {
      const nrAv = (t: string, i: number) => t.match(/^\s*(\d+)/)?.[1] ?? String(i + 1);
      const rap = {
        ar, totalt: r.totalt, kopplade: r.totalt - r.utanAffarsmal, antalHallbarhet: r.antalHallbarhet, andelHallbarhet: r.andelHallbarhet,
        affarsmalMedMal: r.perAffarsmal.length - r.affarsmalUtanMal.length, affarsmalTotalt: r.perAffarsmal.length, utanAffarsmal: r.utanAffarsmal,
        omraden: r.perOmrade.map((o, i) => ({ titel: o.titel, antal: o.antal, pct: pct(o.antal), farg: OMRADE_HEX[i % OMRADE_HEX.length]! })),
        affarsmal: r.perAffarsmal.map((a, i) => {
          const oi = Math.max(0, r.perOmrade.findIndex((o) => o.id === a.malomrade_id)); const sy = r.perAffarsmal.filter((x) => x.malomrade_id === a.malomrade_id);
          const per = new Map<string, string[]>(); d.mal.filter((m) => m.affarsplansmal_id === a.id).forEach((m) => per.set(m.enhet_id, [...(per.get(m.enhet_id) ?? []), m.titel]));
          return { nr: nrAv(a.titel, i), titel: kortTitel(a.titel), omrade: r.perOmrade[oi]?.titel ?? "Utan målområde", antal: a.antal, pct: pct(a.antal), enheter: a.enheter, farg: affarsmalHex(oi, sy.findIndex((x) => x.id === a.id), sy.length),
            perEnhet: [...per.entries()].map(([eid, mal]) => ({ enhet: enhetNamn.get(eid) ?? "Okänd enhet", mal })).sort((x, y) => x.enhet.localeCompare(y.enhet, "sv")), _o: oi };
        }).sort((x, y) => x._o - y._o || Number(x.nr) - Number(y.nr)).map(({ _o, ...rest }) => rest),
        hallbarhet: r.perHallbarhet.map((h) => ({ titel: h.titel, antal: h.antal })),
        slutsats,
      };
      const { exporteraHelhet } = await import("@/lib/malhelhet-export");
      await exporteraHelhet(rap, format, detaljer, filnamn.trim() || `Malens-helhetsbild-${ar}`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Exporten kunde inte skapas."); }
    finally { setExporterar(null); }
  };

  const Fynd = ({ f }: { f: { text: string; citat: string; mal_ids: string[] } }) => (
    <li className="rounded-lg bg-muted/50 p-3 text-sm"><p>{f.text}</p><p className="mt-1 text-xs italic text-muted-foreground">”{f.citat}”</p>{f.mal_ids.length > 0 && <p className="mt-1 text-xs text-muted-foreground">Mål: {f.mal_ids.map((id) => malTitel.get(id) ?? id).join(" · ")}</p>}</li>
  );
  const Del = ({ del }: { del: HelhetAi["hallbarhet"] }) => (
    <div className="rounded-lg border border-border p-4"><h3 className="font-semibold">{del.rubrik}</h3><p className="mt-1 text-sm text-muted-foreground">{del.sammanfattning}</p>
      <div className="mt-3 grid gap-3 md:grid-cols-2"><div><p className="mb-2 text-xs font-semibold uppercase text-brand-teal">Styrkor</p><ul className="space-y-2">{del.styrkor.map((f, i) => <Fynd key={i} f={f} />)}</ul></div><div><p className="mb-2 text-xs font-semibold uppercase text-primary">Luckor</p><ul className="space-y-2">{del.luckor.map((f, i) => <Fynd key={i} f={f} />)}</ul></div></div></div>
  );

  return (
    <div className="space-y-6">
      {!r ? <p className="text-sm text-muted-foreground">Hämtar mål…</p> : <>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { n: r.totalt, t: "Registrerade mål", f: "Alla enheters mål för året, oavsett status." },
            { n: `${pct(r.totalt - r.utanAffarsmal)}%`, t: "Kopplade till ett affärsmål", f: `${r.totalt - r.utanAffarsmal} av ${r.totalt} mål styr tydligt mot affärsplanen.` },
            { n: `${r.andelHallbarhet}%`, t: "Har hållbarhetsperspektiv", f: `${r.antalHallbarhet} av ${r.totalt} mål bidrar uttryckligen till hållbarhet.` },
            { n: `${r.perAffarsmal.length - r.affarsmalUtanMal.length} av ${r.perAffarsmal.length}`, t: "Affärsmål som täcks", f: r.affarsmalUtanMal.length ? `${r.affarsmalUtanMal.length} affärsmål saknar mål helt.` : "Alla affärsmål har minst ett mål." },
          ].map((k) => <div key={k.t} className="rounded-xl border border-border bg-card p-5 shadow-sm"><dd className="text-3xl font-bold tabular-nums">{k.n}</dd><dt className="mt-1 text-sm font-semibold">{k.t}</dt><p className="mt-1 text-xs text-muted-foreground">{k.f}</p></div>)}
        </dl>

        <MalhelhetPanel ar={ar} visaLank={false} />

        <p className="border-l-2 border-brand-teal pl-4 text-sm leading-relaxed text-muted-foreground">Underlag: alla {r.totalt} registrerade mål för {ar}, oavsett granskningsstatus. Varje mål räknas en gång mot sitt huvudsakliga affärsmål. AI bedömer planens inriktning – inte uppnådda resultat.</p>

        <section className="space-y-6">
          <Ruta titel="Målen per målområde">
            {(() => { const st = [...r.perOmrade].sort((x, y) => y.antal - x.antal)[0]; return st && st.antal > 0 ? <p className="mb-2 text-sm"><span className="font-semibold">{pct(st.antal)}%</span> av målen ligger inom <span className="font-semibold">{st.titel}</span>{pct(st.antal) >= 50 ? " – mer än hälften." : "."}</p> : null; })()}
            <div className="grid items-center gap-8 lg:grid-cols-[auto_1fr]"><Tartdiagram mitt={String(r.totalt)} undertext="mål totalt" bitar={[...r.perOmrade.map((o, i) => ({ id: o.id, etikett: o.titel, varde: o.antal, farg: OMRADESFARG[i % OMRADESFARG.length]! })), { id: "ingen", etikett: "Utan affärsmål", varde: r.utanAffarsmal, farg: "var(--border)" }]} />
            <ul className="divide-y divide-border">
              {r.perOmrade.map((o, i) => <li key={o.id} className="py-4"><div className="flex items-baseline gap-3"><span className="h-3.5 w-3.5 shrink-0 rounded-[4px] ring-2 ring-card" style={{ background: OMRADESFARG[i % OMRADESFARG.length], boxShadow: `0 0 0 3px color-mix(in oklab, ${OMRADESFARG[i % OMRADESFARG.length]} 25%, transparent)` }} /><span className="flex-1 text-base font-semibold">{o.titel}</span><span className="text-sm text-muted-foreground">{o.antal} mål</span><span className="w-16 text-right text-2xl font-bold tabular-nums">{pct(o.antal)}%</span></div><div className="ml-6 mt-2 h-3 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full motion-safe:transition-[width] motion-safe:duration-700" style={{ width: `${pct(o.antal)}%`, background: `linear-gradient(90deg, color-mix(in oklab, ${OMRADESFARG[i % OMRADESFARG.length]} 70%, var(--card)), ${OMRADESFARG[i % OMRADESFARG.length]})` }} /></div></li>)}
              {r.utanAffarsmal > 0 && <li className="flex items-center gap-3 text-sm text-muted-foreground"><span className="h-3 w-3 shrink-0 rounded-full bg-border" /><span className="flex-1">Utan affärsmål</span><span className="text-xs">{r.utanAffarsmal} mål</span><span className="w-12 text-right font-bold tabular-nums">{pct(r.utanAffarsmal)}%</span></li>}
            </ul></div>
          </Ruta>
          <Ruta titel="Målen per affärsmål">
            <p className="mb-2 text-sm text-muted-foreground">Siffran på varje bit är affärsmålets nummer – andelen står i listan bredvid. Färgen visar målområdet. Håll muspekaren över en bit för att se namnet, eller klicka för att se enheterna och målen.</p>
            <div className="grid items-start gap-8 lg:grid-cols-[auto_1fr]"><div className="lg:sticky lg:top-6"><Tartdiagram mitt={`${r.perAffarsmal.length - r.affarsmalUtanMal.length}/${r.perAffarsmal.length}`} undertext="affärsmål med mål" valt={valtAffarsmal} onValj={(id) => setValtAffarsmal((v) => (v === id ? null : id))} bitar={r.perAffarsmal.map((a, i) => ({ id: a.id, etikett: kortTitel(a.titel), kort: a.titel.match(/^\s*(\d+)/)?.[1] ?? String(i + 1), varde: a.antal, farg: affarsmalFarg(a.id) }))} /></div>
            <div className="space-y-5">{r.perOmrade.map((om) => ({ om, lista: r.perAffarsmal.filter((x) => x.malomrade_id === om.id) })).filter((g) => g.lista.length).map(({ om, lista }) => (
            <div key={om.id}><p className="mb-1 flex items-baseline justify-between gap-3 border-b border-border pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"><span>{om.titel}</span><span className="pr-2 normal-case tracking-normal">Totalt <span className="font-bold tabular-nums text-foreground">{pct(lista.reduce((s, x) => s + x.antal, 0))}%</span></span></p>
            <ul className="space-y-0.5">
              {lista.map((a, i) => (
                <li key={a.id}>
                  <button type="button" onClick={() => setValtAffarsmal((v) => (v === a.id ? null : a.id))} aria-expanded={valtAffarsmal === a.id} className={`flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-left text-sm transition-colors hover:bg-muted ${valtAffarsmal === a.id ? "bg-muted" : ""}`}>
                    <span className="h-3.5 w-3.5 shrink-0 rounded-[4px]" style={{ background: affarsmalFarg(a.id) }} />
                    <span className="w-6 shrink-0 font-semibold tabular-nums text-muted-foreground">{a.titel.match(/^\s*(\d+)/)?.[1] ?? i + 1}.</span>
                    <span className="min-w-0 flex-1"><span className="line-clamp-2">{kortTitel(a.titel)}</span><span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full motion-safe:transition-[width] motion-safe:duration-700" style={{ width: `${Math.max(...r.perAffarsmal.map((x) => x.antal)) ? (a.antal / Math.max(...r.perAffarsmal.map((x) => x.antal))) * 100 : 0}%`, background: affarsmalFarg(a.id) }} /></span></span>
                    {a.antal === 0 ? <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">Saknar mål</span> : pct(a.antal) < 5 ? <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">Tunt</span> : null}
                    <span className="w-14 text-right text-base font-bold tabular-nums">{pct(a.antal)}%</span>
                  </button>
                  {valtAffarsmal === a.id && (() => { const lista = (d?.mal ?? []).filter((m) => m.affarsplansmal_id === a.id); const perEnhet = new Map<string, { id: string; titel: string }[]>(); lista.forEach((m) => perEnhet.set(m.enhet_id, [...(perEnhet.get(m.enhet_id) ?? []), { id: m.id, titel: m.titel }])); return (
                    <div className="mb-2 ml-11 mt-1 max-h-96 overflow-y-auto rounded-lg border border-border bg-background p-4 text-sm">
                      <p className="font-medium">{a.titel}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{a.antal} mål ({pct(a.antal)}% av alla) från {a.enheter} enheter</p>
                      {lista.length === 0 ? <p className="mt-3 text-sm text-primary">Inget mål är registrerat mot detta affärsmål ännu.</p> :
                        <ul className="mt-3 space-y-2">{[...perEnhet.entries()].sort((x, y) => (enhetNamn.get(x[0]) ?? "").localeCompare(enhetNamn.get(y[0]) ?? "", "sv")).map(([eid, titlar]) => <li key={eid}><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{enhetNamn.get(eid) ?? "Okänd enhet"}</p><ul className="mt-0.5 list-disc pl-5">{titlar.map((t) => <li key={t.id}><Link to="/mal/$malId" params={{ malId: t.id }} className="font-medium text-foreground underline decoration-border underline-offset-2 hover:text-brand-red hover:decoration-brand-red">{t.titel}</Link></li>)}</ul></li>)}</ul>}
                    </div>); })()}
                </li>
              ))}
            </ul></div>))}</div></div>
          
          </Ruta>
        </section>

        {d && <HallbarhetGranskning ar={ar} mal={d.egnaMal} enheter={d.enheter} omraden={d.hallbarhet} />}

        <Ruta titel="Hållbarhet i målen">
          <div className="grid gap-6 md:grid-cols-[260px_1fr]">
            <div className="rounded-xl border border-border bg-muted/40 p-4 text-center"><Andelsmatare procent={r.andelHallbarhet} farg="var(--brand-teal)" etikett="av målen har hållbarhetsperspektiv" /><p className="mt-1 text-sm">av målen har ett hållbarhetsperspektiv</p><p className="mt-1 text-xs text-muted-foreground">{r.antalHallbarhet} av {r.totalt} mål</p><p className="mt-2 text-xs text-muted-foreground">{(d?.mal ?? []).filter((m) => m.hbKalla === "enhet").length} angivna av enheterna · {(d?.mal ?? []).filter((m) => m.hbKalla === "granskare").length} bedömda av granskarna</p>{(() => { const utan = (d?.mal ?? []).filter((m) => m.har_hallbarhet && !m.hallbarhetsomrade_id && !m.hallbarhetsomrade2_id).length; return utan > 0 ? <p className="mt-3 rounded-md bg-card p-2 text-xs">{utan} av dessa mål har inget hållbarhetsområde valt och syns därför inte i fördelningen.</p> : null; })()}</div>
            <div><p className="mb-3 text-sm text-muted-foreground">Fördelning mellan hållbarhetsområdena. Ett mål kan bidra till upp till två områden. Procent = andel av målen med hållbarhetsperspektiv.</p>
              <ul className="space-y-3">{r.perHallbarhet.map((h) => { const p2 = r.antalHallbarhet ? Math.round((h.antal / r.antalHallbarhet) * 100) : 0; return (
                <li key={h.id}>{(() => { const oppen = oppetHb === h.id; const lista = (d?.mal ?? []).filter((m) => m.har_hallbarhet && (m.hallbarhetsomrade_id === h.id || m.hallbarhetsomrade2_id === h.id)); const enhetNamn = new Map((d?.enheter ?? []).map((e) => [e.id, e.namn])); return (<>
                  <button type="button" disabled={h.antal === 0} aria-expanded={oppen} onClick={() => setOppetHb(oppen ? null : h.id)} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-lg p-1.5 text-left enabled:hover:bg-muted/60 enabled:cursor-pointer disabled:cursor-default"><span className="text-sm">{h.titel}{h.antal === 0 ? <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">Inget mål</span> : <span className="ml-2 text-xs text-brand-teal underline-offset-2 hover:underline">{oppen ? "Dölj mål" : "Visa mål"}</span>}</span><span className="text-sm tabular-nums"><span className="font-bold">{p2}%</span><span className="ml-2 text-xs text-muted-foreground">{h.antal} mål</span></span><span className="col-span-2 h-3 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-brand-teal motion-safe:transition-[width] motion-safe:duration-700" style={{ width: `${p2}%` }} /></span></button>
                  {oppen && <ul className="mt-2 mb-1 space-y-1.5 rounded-lg border border-border bg-muted/30 p-3">{lista.map((m) => <li key={m.id} className="text-sm"><Link to="/mal/$malId" params={{ malId: m.id }} className="font-medium hover:underline">{m.titel}</Link><span className="ml-2 text-xs text-muted-foreground">{enhetNamn.get(m.enhet_id) ?? ""}</span></li>)}</ul>}
                </>); })()}</li>); })}</ul>
            </div>
          </div>
        </Ruta>


        <Ruta titel="Granskningsgruppens slutsats">
          <p className="mb-3 text-sm text-muted-foreground">Skriv er egen sammanfattning för verksamheten, ledningen och styrelsen, eller låt Rodret föreslå en som ni sedan redigerar. Det är bara den sparade texten och siffrorna ovan som följer med i exporten.</p>
          <Textarea value={slutsats} onChange={(e) => setSlutsats(e.target.value)} rows={8} className="bg-background" placeholder="Till exempel: Målen stödjer affärsmålen väl inom… Vi ser en lucka kring…" />
          <div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" onClick={foreslaSlutsats} disabled={foreslar}><Sparkles className="mr-2 h-4 w-4" />{foreslar ? "Tar fram förslag…" : "Föreslå slutsats"}</Button><Button onClick={spara}>Spara slutsats</Button></div>
          <p className="mt-2 text-xs text-muted-foreground">Förslaget bygger på de registrerade målen, affärsplanen, affärsmålen och hållbarhetsperspektivet. Det är bara ett utkast – ni ändrar och sparar själva.</p>
        </Ruta>

        <Ruta titel="Exportera till ledningsgrupp och styrelse">
          <p className="mb-4 text-sm text-muted-foreground">Exporten innehåller nyckeltalen, diagrammen över målområden och affärsmål, hållbarheten och er sparade slutsats. AI-texten följer aldrig med.</p>
          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex items-start gap-3 rounded-lg border border-border p-4"><Checkbox checked={detaljer} onCheckedChange={(v) => setDetaljer(v === true)} className="mt-0.5" /><span><span className="block text-sm font-semibold">Ta med enheter och mål per affärsmål</span><span className="text-xs text-muted-foreground">Lägger till en bilaga som visar vilka enheter som har registrerat vilka mål mot varje affärsmål.</span></span></label>
            <div><label className="text-sm font-semibold" htmlFor="helhet-filnamn">Filnamn</label><Input id="helhet-filnamn" value={filnamn} onChange={(e) => setFilnamn(e.target.value)} placeholder={`Malens-helhetsbild-${ar}`} className="mt-1" /></div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {([["word", "Word"], ["pdf", "PDF"], ["pptx", "PowerPoint"]] as const).map(([f, t]) => <Button key={f} variant={f === "pptx" ? "default" : "outline"} disabled={!!exporterar} onClick={() => exportera(f)}><FileDown className="mr-2 h-4 w-4" />{exporterar === f ? "Skapar…" : t}</Button>)}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Spara slutsatsen först om du har ändrat den – exporten använder texten som står i rutan ovan.</p>
        </Ruta>
      </>}
    </div>
  );
}
