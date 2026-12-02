import { sparaFil } from "@/lib/spara-fil";
import { useValtAr } from "@/lib/verksamhetsar";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { usePermissions } from "@/hooks/use-permissions";
import { fetchOrganisationsenheter } from "@/lib/data";
import {
  fetchIkAggregat,
  kvartalForFrekvens,
  periodLage,
  ATGARD_PRIORITET_LABEL,
  ATGARD_URSPRUNG_LABEL,
  type AtgardPrioritet,
} from "@/lib/internkontroll";
import {
  skapaInternkontrollRapport,
  ikRapportFilnamn,
} from "@/lib/internkontroll-word";
import { sparaIArkivet } from "@/lib/rapport-arkiv";
import {
  hamtaArsavslut,
  sparaAnalys,
  godkannArsavslut,
  angraGodkannande,
  markeraAtgarderOverforda,
} from "@/lib/ik-arsavslut";
import { hamtaOppnaAtgarder, overforAtgarder } from "@/lib/ik-atgard-overforing";
import { hamtaPlanrisker, taMedPlanrisker } from "@/lib/ik-risk-overforing";
import { aiAnalyseraIkAr } from "@/lib/ik-arsavslut.functions";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RichText } from "@/components/rik-text";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArSelectItems } from "@/components/ar-select-items";
import {
  Sparkles,
  FileDown,
  CheckCircle2,
  ArrowRightCircle,
  AlertTriangle,
  Lock,
  Save,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/intern-kontroll/arsavslut")({
  component: Arsavslut,
});

function Steg({
  nr,
  titel,
  beskrivning,
  klar,
  children,
}: {
  nr: number;
  titel: string;
  beskrivning: string;
  klar?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Card className={cn(klar && "border-brand-green/50")}>
      <CardContent className="p-5">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold",
              klar ? "bg-brand-green text-white" : "bg-muted text-muted-foreground",
            )}
          >
            {klar ? <CheckCircle2 className="h-4 w-4" /> : nr}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-sans text-base font-bold">{titel}</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">{beskrivning}</p>
            <div className="mt-4">{children}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function Arsavslut() {
  const perm = usePermissions();
  const qc = useQueryClient();
  const [ar, setAr] = useValtAr();
  const [analysText, setAnalysText] = useState("");
  const [kommentar, setKommentar] = useState("");
  const [valda, setValda] = useState<Set<string>>(new Set());
  const [kor, setKor] = useState<string | null>(null);

  const fårAvsluta = perm.arIkAnsvarig;

  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const enhetNamn = (id: string) =>
    (orgs.data ?? []).find((o) => o.id === id)?.namn ?? "Okänd enhet";

  const aggQ = useQuery({ queryKey: ["ik-aggregat-koncern", ar], queryFn: () => fetchIkAggregat(ar) });
  const avslutQ = useQuery({ queryKey: ["ik-arsavslut", ar], queryFn: () => hamtaArsavslut(ar) });
  const oppnaQ = useQuery({ queryKey: ["ik-oppna-atgarder", ar], queryFn: () => hamtaOppnaAtgarder(ar) });

  const planriskQ = useQuery({ queryKey: ["ik-planrisker", ar], queryFn: () => hamtaPlanrisker(ar) });
  const planrisker = planriskQ.data ?? [];
  const kvarAttTaMed = planrisker.filter((k) => !k.redanMed);
  const avslut = avslutQ.data ?? null;
  const rader = aggQ.data?.rader ?? [];
  const oppna = oppnaQ.data ?? [];

  useEffect(() => {
    setAnalysText(avslut?.analys_text ?? "");
    setKommentar(avslut?.godkand_kommentar ?? "");
  }, [avslut?.ar, avslut?.analys_text, avslut?.godkand_kommentar]);

  useEffect(() => {
    setValda(new Set(oppna.map((o) => o.atgard.id)));
  }, [oppnaQ.dataUpdatedAt]);

  const stat = useMemo(() => {
    let planerade = 0;
    let genomforda = 0;
    let avvikelser = 0;
    const ejGenomforda: { enhet: string; km: string }[] = [];
    for (const r of rader) {
      if (r.km.status !== "aktiv") continue;
      let harNagot = false;
      for (const q of kvartalForFrekvens(r.km.frekvens)) {
        planerade++;
        const l = periodLage(r.utforanden, q);
        if (l === "klar" || l === "avvikelse") {
          genomforda++;
          harNagot = true;
        }
        if (l === "avvikelse") avvikelser++;
      }
      if (!harNagot) ejGenomforda.push({ enhet: enhetNamn(r.plan.enhet_id), km: r.km.namn });
    }
    return {
      planerade,
      genomforda,
      avvikelser,
      grad: planerade ? Math.round((genomforda / planerade) * 100) : 0,
      ejGenomforda,
    };
  }, [rader, orgs.data]);

  const kallaAi = useServerFn(aiAnalyseraIkAr);

  const genereraAnalys = async () => {
    setKor("ai");
    try {
      const res = await kallaAi({ data: { ar } });
      setAnalysText(res.text);
      toast.success("Analysen är framtagen — läs igenom och justera innan du sparar.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte skapa analysen");
    } finally {
      setKor(null);
    }
  };

  const spara = async () => {
    setKor("spara");
    try {
      await sparaAnalys(ar, analysText);
      await qc.invalidateQueries({ queryKey: ["ik-arsavslut", ar] });
      toast.success("Analysen är sparad");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setKor(null);
    }
  };

  const byggRapport = async (arkivera: boolean) => {
    setKor(arkivera ? "arkiv" : "rapport");
    try {
      const blob = await skapaInternkontrollRapport({
        ar,
        typ: "helar",
        omfattning: "Hela organisationen",
        rader,
        enhetNamn,
        analys: avslut?.analys_text ?? analysText,
        godkannande: avslut?.godkand_at
          ? {
              at: avslut.godkand_at,
              av: avslut.godkand_av_namn,
              kommentar: avslut.godkand_kommentar,
            }
          : null,
      });
      const filnamn = ikRapportFilnamn("helar", ar, "Hela_ORG");
      if (arkivera) {
        await sparaIArkivet({
          blob,
          filnamn,
          ar,
          period: "Helar",
          enhetId: null,
          enhetLabel: "Hela organisationen",
          titel: `Helårsrapport internkontroll ${ar}`,
          format: "word",
        });
        toast.success("Rapporten är sparad i arkivet");
      } else {
        await sparaFil(blob, filnamn);
        toast.success("Rapporten är nedladdad");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte skapa rapporten");
    } finally {
      setKor(null);
    }
  };

  const godkann = async () => {
    setKor("godkann");
    try {
      await godkannArsavslut(ar, kommentar);
      await qc.invalidateQueries({ queryKey: ["ik-arsavslut", ar] });
      toast.success(`Internkontrollen ${ar} är godkänd`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte godkänna");
    } finally {
      setKor(null);
    }
  };

  const angra = async () => {
    setKor("angra");
    try {
      await angraGodkannande(ar);
      await qc.invalidateQueries({ queryKey: ["ik-arsavslut", ar] });
      toast.success("Godkännandet är borttaget");
    } finally {
      setKor(null);
    }
  };

  const taMedRisker = async () => {
    setKor("risker");
    try {
      const { antal } = await taMedPlanrisker(ar, kvarAttTaMed.map((k) => k.risk.id));
      await qc.invalidateQueries({ queryKey: ["ik-planrisker", ar] });
      await qc.invalidateQueries({ queryKey: ["ik-beredning"] });
      toast.success(`${antal} risker från planen finns nu med i listan för ${ar + 1}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte ta med riskerna");
    } finally {
      setKor(null);
    }
  };

  const overfor = async () => {
    setKor("overfor");
    try {
      const { antal } = await overforAtgarder(ar, [...valda]);
      await markeraAtgarderOverforda(ar, antal);
      await qc.invalidateQueries({ queryKey: ["ik-arsavslut", ar] });
      await qc.invalidateQueries({ queryKey: ["ik-oppna-atgarder", ar] });
      toast.success(`${antal} åtgärder är överförda till ${ar + 1}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte föra över åtgärderna");
    } finally {
      setKor(null);
    }
  };

  if (!perm.loading && !fårAvsluta) {
    return (
      <div className="rounded-md border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
        <Lock className="mx-auto mb-2 h-5 w-5" />
        Årsavslutet görs av internkontrollansvarig eller administratör.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <ArSelectItems />
          </SelectContent>
        </Select>
        {avslut?.godkand_at && (
          <Badge className="bg-brand-green text-white">
            Godkänd {avslut.godkand_at.slice(0, 10)}
            {avslut.godkand_av_namn ? ` av ${avslut.godkand_av_namn}` : ""}
          </Badge>
        )}
      </div>

      {/* 1. Läget */}
      <Steg
        nr={1}
        titel="Läget i årets internkontroll"
        beskrivning="Kontrollera att allt är genomfört innan du avslutar året."
        klar={stat.planerade > 0 && stat.genomforda === stat.planerade}
      >
        <div className="grid gap-3 sm:grid-cols-4">
          <Ruta titel="Kontrolltillfällen" varde={String(stat.planerade)} />
          <Ruta titel="Genomförda" varde={`${stat.genomforda} (${stat.grad} %)`} />
          <Ruta titel="Avvikelser" varde={String(stat.avvikelser)} rod={stat.avvikelser > 0} />
          <Ruta titel="Öppna åtgärder" varde={String(oppna.length)} rod={oppna.length > 0} />
        </div>
        {stat.ejGenomforda.length > 0 && (
          <div className="mt-3 rounded-md border border-org-yellow/50 bg-yellow-50 p-3 text-sm">
            <p className="flex items-center gap-1.5 font-semibold text-yellow-900">
              <AlertTriangle className="h-4 w-4" />
              {stat.ejGenomforda.length} kontrollmoment saknar dokumenterat genomförande
            </p>
            <ul className="mt-1.5 space-y-0.5 text-yellow-900/90">
              {stat.ejGenomforda.slice(0, 8).map((e, i) => (
                <li key={i}>
                  • {e.enhet}: {e.km}
                </li>
              ))}
              {stat.ejGenomforda.length > 8 && <li>• … och {stat.ejGenomforda.length - 8} till</li>}
            </ul>
          </div>
        )}
      </Steg>

      {/* 2. AI-analys */}
      <Steg
        nr={2}
        titel="Årets samlade analys"
        beskrivning="Rodret läser årets kontroller, avvikelser och åtgärder och skriver ett utkast till analys. Du redigerar innan du sparar."
        klar={!!avslut?.analys_text}
      >
        <div className="flex flex-wrap gap-2">
          <Button onClick={genereraAnalys} disabled={kor !== null || rader.length === 0}>
            <Sparkles className="mr-1.5 h-4 w-4" />
            {kor === "ai" ? "Rodret analyserar…" : "Ta fram analys"}
          </Button>
          <Button variant="outline" onClick={spara} disabled={kor !== null || !analysText.trim()}>
            <Save className="mr-1.5 h-4 w-4" />
            Spara analysen
          </Button>
        </div>
        <RichText
          className="mt-3 min-h-64 font-serif"
          placeholder="Analysen visas här — du kan skriva om den precis som du vill."
          value={analysText}
          onChange={(e) => setAnalysText(e.target.value)}
        />
        {avslut?.analys_skapad_at && (
          <p className="mt-1.5 text-xs text-muted-foreground">
            Sparad {avslut.analys_skapad_at.slice(0, 16).replace("T", " ")}
          </p>
        )}
      </Steg>

      {/* 3. Rapport */}
      <Steg
        nr={3}
        titel="Helårsrapport"
        beskrivning="Rapporten innehåller nyckeltal, analys per riskområde, enheternas kontroller, avvikelser och åtgärder — med årets analys inbakad."
      >
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => byggRapport(false)} disabled={kor !== null || rader.length === 0}>
            <FileDown className="mr-1.5 h-4 w-4" />
            {kor === "rapport" ? "Skapar…" : "Ladda ner (Word)"}
          </Button>
          <Button onClick={() => byggRapport(true)} disabled={kor !== null || rader.length === 0}>
            {kor === "arkiv" ? "Sparar…" : "Spara i arkivet"}
          </Button>
        </div>
      </Steg>

      {/* 4. Godkännande */}
      <Steg
        nr={4}
        titel="Ledningens godkännande"
        beskrivning="Bekräfta att årets internkontroll är genomförd och rapporterad."
        klar={!!avslut?.godkand_at}
      >
        {avslut?.godkand_at ? (
          <div className="space-y-2 text-sm">
            <p>
              Godkänd {avslut.godkand_at.slice(0, 10)}
              {avslut.godkand_av_namn ? ` av ${avslut.godkand_av_namn}` : ""}.
            </p>
            {avslut.godkand_kommentar && (
              <p className="italic text-muted-foreground">”{avslut.godkand_kommentar}”</p>
            )}
            <Button variant="ghost" size="sm" onClick={angra} disabled={kor !== null}>
              Ångra godkännandet
            </Button>
          </div>
        ) : (
          <>
            <RichText
              placeholder="Kommentar från ledningen (frivillig)"
              value={kommentar}
              onChange={(e) => setKommentar(e.target.value)}
            />
            <Button className="mt-3" onClick={godkann} disabled={kor !== null || !avslut?.analys_text}>
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
              Godkänn internkontrollen {ar}
            </Button>
            {!avslut?.analys_text && (
              <p className="mt-1.5 text-xs text-muted-foreground">
                Spara årets analys i steg 2 först.
              </p>
            )}
          </>
        )}
      </Steg>

      {/* Planens risker vidare */}
      <Steg
        nr={5}
        titel={`Ta med årets planrisker till ${ar + 1}`}
        beskrivning={`Alla risker i årets internkontrollplan läggs in i nästa års risklista, märkta "Från förra årets plan". De hamnar hos ledningen för nytt beslut, även om cheferna inte registrerar dem igen.`}
        klar={planrisker.length > 0 && kvarAttTaMed.length === 0}
      >
        {planrisker.length === 0 ? (
          <p className="text-sm text-muted-foreground">Det finns inga risker i årets internkontrollplan att ta med.</p>
        ) : (
          <>
            <ul className="space-y-1.5">
              {planrisker.map((k) => (
                <li key={k.risk.id} className="text-sm">
                  <span className="font-semibold">{k.risk.titel}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {enhetNamn(k.enhetId)}{k.redanMed ? " · finns redan med" : ""}
                  </span>
                </li>
              ))}
            </ul>
            {kvarAttTaMed.length > 0 && (
              <Button className="mt-3" onClick={taMedRisker} disabled={kor !== null}>
                <ArrowRightCircle className="mr-1.5 h-4 w-4" />
                {kor === "risker" ? "Tar med…" : `Ta med ${kvarAttTaMed.length} risker till ${ar + 1}`}
              </Button>
            )}
          </>
        )}
      </Steg>

      {/* 6. Åtgärder vidare */}
      <Steg
        nr={6}
        titel={`Ta med kvarstående åtgärder till ${ar + 1}`}
        beskrivning="Åtgärder som inte hann bli klara kopieras till nästa års plan som planerade åtgärder. Risken skapas i nästa års plan om den saknas."
        klar={!!avslut?.atgarder_overforda_at}
      >
        {avslut?.atgarder_overforda_at ? (
          <p className="text-sm">
            {avslut.atgarder_overforda_antal ?? 0} åtgärder fördes över{" "}
            {avslut.atgarder_overforda_at.slice(0, 10)}.
          </p>
        ) : oppna.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Inga öppna åtgärder kvar — allt är avslutat.
          </p>
        ) : (
          <>
            <ul className="space-y-1.5">
              {oppna.map((o) => (
                <li key={o.atgard.id} className="flex items-start gap-2 text-sm">
                  <Checkbox
                    className="mt-0.5"
                    checked={valda.has(o.atgard.id)}
                    onCheckedChange={(c) =>
                      setValda((prev) => {
                        const n = new Set(prev);
                        if (c) n.add(o.atgard.id);
                        else n.delete(o.atgard.id);
                        return n;
                      })
                    }
                  />
                  <div className="min-w-0">
                    <span className="font-semibold">{o.atgard.namn}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {enhetNamn(o.enhetId)} · {o.riskTitel} ·{" "}
                      {ATGARD_URSPRUNG_LABEL[o.atgard.ursprung]} · prio{" "}
                      {ATGARD_PRIORITET_LABEL[o.atgard.prioritet as AtgardPrioritet]}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <Button className="mt-3" onClick={overfor} disabled={kor !== null || valda.size === 0}>
              <ArrowRightCircle className="mr-1.5 h-4 w-4" />
              {kor === "overfor" ? "För över…" : `För över ${valda.size} åtgärder till ${ar + 1}`}
            </Button>
          </>
        )}
      </Steg>
    </div>
  );
}

function Ruta({ titel, varde, rod }: { titel: string; varde: string; rod?: boolean }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-xs uppercase text-muted-foreground">{titel}</p>
      <p className={cn("font-sans text-xl font-extrabold", rod && "text-brand-red")}>{varde}</p>
    </div>
  );
}
