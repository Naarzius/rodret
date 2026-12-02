import { sparaFil } from "@/lib/spara-fil";
import { useValtAr } from "@/lib/verksamhetsar";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { fetchOrganisationsenheter } from "@/lib/data";
import {
  fetchIkAggregat,
  kvartalForFrekvens,
  periodLage,
  rikstniva,
  RISK_NIVA_FARG,
  RISK_NIVA_LABEL,
  type IkAggregatRad,
} from "@/lib/internkontroll";
import {
  skapaInternkontrollRapport,
  ikRapportFilnamn,
  IK_RAPPORT_LABEL,
  type IkRapportTyp,
} from "@/lib/internkontroll-word";
import { skapaRiskrapport } from "@/lib/riskrapport-word";
import { riskerForRapport, riskrapportFilnamn, RISKRAPPORT_LABEL, type RiskrapportTyp } from "@/lib/riskrapport";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChevronLeft, ChevronRight, FileDown, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/intern-kontroll/koncern")({
  head: () => ({ meta: [
    { title: "Rapporter – Internkontroll | Rodret Organisationen" },
    { name: "description", content: "Samlad uppföljning av Organisationen:s internkontroll med avvikelser och halvårs- eller helårsrapporter." },
    { property: "og:title", content: "Rapporter – Internkontroll | Rodret Organisationen" },
    { property: "og:description", content: "Samlad uppföljning av Organisationen:s internkontroll med avvikelser och halvårs- eller helårsrapporter." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Koncernvy,
});

type Cell = {
  kontroller: number;
  genomforda: number;
  avvikelser: number;
  hogstaRisk: number;
};

function cellFarg(c: Cell | undefined): string {
  if (!c || c.kontroller === 0) return "transparent";
  if (c.avvikelser > 0) return "rgba(207,0,53,0.85)";
  if (c.genomforda === 0) return "rgba(185,185,185,0.5)";
  if (c.genomforda < c.kontroller) return "rgba(244,219,73,0.85)";
  return "rgba(74,120,65,0.85)";
}

function Koncernvy() {
  const perm = usePermissions();
  const { scopedEnhetIds, scopeLabel } = useScope();
  const [ar, setAr] = useValtAr();
  const [typ, setTyp] = useState<IkRapportTyp>("helar");
  const [genererar, setGenererar] = useState(false);


  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const enhetNamn = (id: string) =>
    (orgs.data ?? []).find((o) => o.id === id)?.namn ?? "Okänd enhet";

  const aggQ = useQuery({
    queryKey: ["ik-aggregat-koncern", ar],
    queryFn: () => fetchIkAggregat(ar),
  });
  const rader = (aggQ.data?.rader ?? []).filter((r) => scopedEnhetIds.has(r.plan.enhet_id));

  const kvartal = typ === "halvar" ? [1, 2] : [1, 2, 3, 4];

  const { omraden, enheter, matris, toppRisker } = useMemo(() => {
    const omradeSet = new Set<string>();
    const enhetSet = new Set<string>();
    const m = new Map<string, Cell>();

    for (const r of rader) {
      const omrade = r.risk.riskomrade?.trim() || "Övrigt";
      omradeSet.add(omrade);
      enhetSet.add(r.plan.enhet_id);
      const nyckel = `${omrade}|${r.plan.enhet_id}`;
      const c = m.get(nyckel) ?? { kontroller: 0, genomforda: 0, avvikelser: 0, hogstaRisk: 0 };
      for (const q of kvartalForFrekvens(r.km.frekvens)) {
        if (!kvartal.includes(q)) continue;
        c.kontroller++;
        const l = periodLage(r.utforanden, q);
        if (l === "klar" || l === "avvikelse") c.genomforda++;
        if (l === "avvikelse") c.avvikelser++;
      }
      c.hogstaRisk = Math.max(
        c.hogstaRisk,
        (r.risk.sannolikhet ?? 0) * (r.risk.konsekvens ?? 0),
      );
      m.set(nyckel, c);
    }

    const riskLista = new Map<string, IkAggregatRad>();
    for (const r of rader) if (!riskLista.has(r.risk.id)) riskLista.set(r.risk.id, r);
    const topp = [...riskLista.values()]
      .sort(
        (a, b) =>
          (b.risk.sannolikhet ?? 0) * (b.risk.konsekvens ?? 0) -
          (a.risk.sannolikhet ?? 0) * (a.risk.konsekvens ?? 0),
      )
      .slice(0, 5);

    return {
      omraden: [...omradeSet].sort((a, b) => a.localeCompare(b, "sv")),
      enheter: [...enhetSet].sort((a, b) => enhetNamn(a).localeCompare(enhetNamn(b), "sv")),
      matris: m,
      toppRisker: topp,
    };
  }, [rader, typ, orgs.data]);

  const totalt = useMemo(() => {
    let kontroller = 0;
    let genomforda = 0;
    let avvikelser = 0;
    for (const c of matris.values()) {
      kontroller += c.kontroller;
      genomforda += c.genomforda;
      avvikelser += c.avvikelser;
    }
    return {
      kontroller,
      genomforda,
      avvikelser,
      grad: kontroller ? Math.round((genomforda / kontroller) * 100) : 0,
    };
  }, [matris]);

  const laddaNed = async () => {
    setGenererar(true);
    try {
      const blob = await skapaInternkontrollRapport({
        ar,
        typ,
        omfattning: scopeLabel,
        rader,
        enhetNamn,
      });
      await sparaFil(blob, ikRapportFilnamn(typ, ar, scopeLabel));
      toast.success("Rapporten är nedladdad");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte skapa rapporten");
    } finally {
      setGenererar(false);
    }
  };

  const planEnhet = new Map((aggQ.data?.planer ?? []).map((p) => [p.id, p.enhet_id]));
  const scopadeRisker = (aggQ.data?.risker ?? []).filter((r) => scopedEnhetIds.has(planEnhet.get(r.plan_id) ?? ""));
  const [riskRapport, setRiskRapport] = useState<RiskrapportTyp | null>(null);
  const laddaNedRiskrapport = async (t: RiskrapportTyp) => {
    setRiskRapport(t);
    try {
      const blob = await skapaRiskrapport({
        typ: t, ar, omfattning: scopeLabel, risker: scopadeRisker,
        kontrollmoment: rader.map((r) => r.km),
        enhetNamn: (planId) => enhetNamn(planEnhet.get(planId) ?? ""),
      });
      await sparaFil(blob, riskrapportFilnamn(t, ar, scopeLabel));
      toast.success("Rapporten är nedladdad");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte skapa rapporten");
    } finally {
      setRiskRapport(null);
    }
  };

  if (!perm.loading && !perm.arIkAnsvarig) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="font-sans text-base font-semibold">Den här vyn är begränsad</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Rapporterna hanteras av verksamhetsstrateg/internkontrollansvarig.
            Du hittar din egen enhets läge under "Läget i internkontrollen".
          </p>
        </CardContent>
      </Card>
    );
  }

  return (

    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 rounded-md border border-border bg-card px-1">
          <Button size="icon" variant="ghost" onClick={() => setAr(ar - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="w-12 text-center font-sans text-sm font-bold">{ar}</span>
          <Button size="icon" variant="ghost" onClick={() => setAr(ar + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
        <Select value={typ} onValueChange={(v) => setTyp(v as IkRapportTyp)}>
          <SelectTrigger className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="halvar">Halvår (Q1–Q2)</SelectItem>
            <SelectItem value="helar">Helår (Q1–Q4)</SelectItem>
          </SelectContent>
        </Select>
        <Button onClick={laddaNed} disabled={genererar || rader.length === 0}>
          <FileDown className="mr-1.5 h-4 w-4" />
          {genererar ? "Skapar…" : `${IK_RAPPORT_LABEL[typ]} (Word)`}
        </Button>
      </div>

      <Card>
        <CardContent className="space-y-3 p-4">
          <div>
            <h3 className="font-sans text-sm font-bold">Riskrapporter {ar}</h3>
            <p className="text-xs text-muted-foreground">
              Samlad riskrapport tar med alla registrerade risker, oavsett beslut. Tillsynsplanen till styrelsen tar bara med risker som beslutats ingå i internkontrollplanen.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(["samlad", "tillsynsplan"] as RiskrapportTyp[]).map((t) => (
              <Button key={t} variant="outline" onClick={() => laddaNedRiskrapport(t)} disabled={riskRapport !== null || aggQ.isLoading}>
                <FileDown className="mr-1.5 h-4 w-4" />
                {riskRapport === t ? "Skapar…" : `${RISKRAPPORT_LABEL[t]} (${riskerForRapport(t, scopadeRisker).length} risker)`}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 sm:grid-cols-4">
        <Nyckeltal titel="Kontrolltillfällen" varde={String(totalt.kontroller)} />
        <Nyckeltal titel="Genomförda" varde={`${totalt.genomforda} (${totalt.grad} %)`} />
        <Nyckeltal titel="Avvikelser" varde={String(totalt.avvikelser)} rod={totalt.avvikelser > 0} />
        <Nyckeltal titel="Enheter med plan" varde={String(enheter.length)} />
      </div>

      {/* Matris riskområde × enhet */}
      {aggQ.isLoading ? (
        <p className="text-sm text-muted-foreground">Laddar koncernbilden…</p>
      ) : omraden.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Inga risker registrerade för {ar}.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
                <th className="sticky left-0 z-10 bg-muted/50 px-4 py-2 text-left font-semibold">
                  Riskområde
                </th>
                {enheter.map((e) => (
                  <th key={e} className="px-2 py-2 text-center font-semibold">
                    <span className="block max-w-24 truncate" title={enhetNamn(e)}>
                      {enhetNamn(e)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {omraden.map((o) => (
                <tr key={o} className="border-t border-border">
                  <td className="sticky left-0 z-10 bg-card px-4 py-2 font-semibold">{o}</td>
                  {enheter.map((e) => {
                    const c = matris.get(`${o}|${e}`);
                    return (
                      <td key={e} className="px-1 py-1 text-center">
                        <div
                          title={
                            c
                              ? `${enhetNamn(e)} · ${o}: ${c.genomforda}/${c.kontroller} genomförda, ${c.avvikelser} avvikelser`
                              : "Inga kontroller"
                          }
                          className={cn(
                            "mx-auto flex h-9 w-full min-w-14 items-center justify-center rounded text-xs font-bold",
                            c ? "text-white" : "text-muted-foreground/40",
                          )}
                          style={{ background: cellFarg(c) }}
                        >
                          {c ? `${c.genomforda}/${c.kontroller}` : "–"}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Systemhotande risker */}
      {toppRisker.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <h3 className="flex items-center gap-1.5 font-sans text-sm font-bold">
              <AlertTriangle className="h-4 w-4 text-brand-red" /> Högst värderade risker i koncernen
            </h3>
            <ul className="mt-2 space-y-1.5">
              {toppRisker.map((r) => {
                const niva = rikstniva(r.risk.sannolikhet, r.risk.konsekvens);
                return (
                  <li key={r.risk.id} className="flex items-center gap-2 text-sm">
                    <span
                      className="inline-flex h-6 w-8 items-center justify-center rounded text-xs font-bold text-white"
                      style={{ background: niva ? RISK_NIVA_FARG[niva] : "#B9B9B9" }}
                    >
                      {(r.risk.sannolikhet ?? 0) * (r.risk.konsekvens ?? 0) || "—"}
                    </span>
                    <span className="font-semibold">{r.risk.titel}</span>
                    <span className="text-xs text-muted-foreground">
                      {enhetNamn(r.plan.enhet_id)}
                      {niva ? ` · ${RISK_NIVA_LABEL[niva]}` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Nyckeltal({ titel, varde, rod }: { titel: string; varde: string; rod?: boolean }) {
  return (
    <Card>
      <CardContent className="p-4">
        <p className="text-xs font-semibold uppercase text-muted-foreground">{titel}</p>
        <p className={cn("mt-1 font-sans text-2xl font-extrabold", rod && "text-brand-red")}>
          {varde}
        </p>
      </CardContent>
    </Card>
  );
}
