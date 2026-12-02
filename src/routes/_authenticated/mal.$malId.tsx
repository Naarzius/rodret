import { kanAndraMal } from "@/lib/mal-redigering";
import { MalAndringar } from "@/components/mal-andringar";
import { MalDialogSpalt } from "@/components/mal-dialog-spalt";
import { TillbakaKnapp } from "@/components/tillbaka-knapp";
import { hallbarhetInskickHinder } from "@/lib/hallbarhetsbedomning";
import { rikTextTillPlain } from "@/lib/rik-text";
import { tolkaTal, giltigtTal, europeisktTal, visaTal, TALHJALP } from "@/lib/sifferformat";
import { TalInput } from "@/components/tal-input";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Stycken } from "@/components/stycken";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { PageHeader, PageContent } from "@/components/page-header";
import {
  fetchAffarsplansmal,
  fetchAktiviteterForMal,
  fetchAvdelningar,
  fetchEnheter,
  fetchKommentarerForMal,
  fetchMalAnsvariga,
  fetchMalProcesser,
  fetchMattForMal,
  fetchMattvardenForMal,
  fetchProcesser,
  fetchProfiler,
  fetchUppfoljningarForMal,
  fetchVerksamhetsmalById,
  saveMalAnsvariga,
  MAL_STATUS_LABEL,
  PROCESS_KATEGORI_LABEL,
  AVSLUTAD_UTFALL_LABEL,
  type MalAnsvarigVal,
  type MalStatus,
  type AvslutadUtfall,
  type Verksamhetsmal,
  type Process,
} from "@/lib/data";
import { MalAnsvarigaLista, MalAnsvarigaPicker } from "@/components/mal-ansvariga-picker";
import { Aktivitetsmedverkande, MedverkandeLista } from "@/components/aktivitetsmedverkande";
import { medverkandeIds } from "@/lib/aktivitetsmedverkan";
import { AnsvarigPicker } from "@/components/ansvarig-picker";
import { aktivitetsansvar, aktivitetsforslagUtanAnsvar } from "@/lib/aktivitetsansvar";
import { foreslaAktiviteter, foreslaMatt } from "@/lib/ai-forslag.functions";
import { usePermissions } from "@/hooks/use-permissions";
import { useEnhetsvy } from "@/hooks/use-enhetsvy";
import type { Period, Trafikljus } from "@/lib/types";
import type { AktivitetStatus } from "@/lib/types";
import { AKTIVITET_LABEL, PERIOD_LABEL, PERIOD_SHORT, TRAFIKLJUS_LABEL } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichText } from "@/components/rik-text";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TrafikljusBadge } from "@/components/trafikljus";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  ArrowLeft, Pencil, Plus, Save, Trash2, X, Send, CheckCircle2, XCircle,
  Clock, MessageSquare, Sparkles, Workflow, Info, ChevronDown,
} from "lucide-react";
import { MalHistorik } from "@/components/mal-historik";
import { BilagaSection } from "@/components/bilaga-section";
import { BerorAvenEtikett } from "@/components/beror-aven-omraden";
import { fetchMalomraden as fetchMalomradenBeror } from "@/lib/data";
import { OvergripandeMalCard } from "@/components/overgripande-mal-card";
import { useDelomraden } from "@/lib/delomraden";
import { HallbarhetsPerspektiv } from "@/components/hallbarhetsperspektiv";
import { DelomradeValjare } from "@/components/delomrade-valjare";
import { SkickaInUtkast } from "@/components/skicka-in-utkast";
import { DraTillbakaInskick } from "@/components/dra-tillbaka-inskick";
import { MalRiskKoppling } from "@/components/risk-malkoppling";


export const Route = createFileRoute("/_authenticated/mal/$malId")({
  head: () => ({ meta: [
    { title: "Verksamhetsmål | Rodret Organisationen" },
    { name: "description", content: "Målets ansvar, aktiviteter, nyckeltal och uppföljning i Rodret." },
    { property: "og:title", content: "Verksamhetsmål | Rodret Organisationen" },
    { property: "og:description", content: "Målets ansvar, aktiviteter, nyckeltal och uppföljning i Rodret." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: MalDetail,
});

function MalDetail() {
  const { malId } = Route.useParams();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();
  const perm = usePermissions();
  const delomraden = useDelomraden();


  const mal = useQuery({ queryKey: ["mal", malId], queryFn: () => fetchVerksamhetsmalById(malId) });
  const matcharEnhetsvy = useEnhetsvy(mal.data?.enhet_id, "/mal");
  const enheter = useQuery({ queryKey: ["enhet"], queryFn: fetchEnheter });
  const avdelningar = useQuery({ queryKey: ["avdelning"], queryFn: fetchAvdelningar });
  const affars = useQuery({
    queryKey: ["affars", mal.data?.ar ?? 2026],
    queryFn: () => fetchAffarsplansmal(mal.data?.ar ?? 2026),
    enabled: !!mal.data,
  });
  const omradenBeror = useQuery({
    queryKey: ["malomrade", mal.data?.ar ?? 2026],
    queryFn: () => fetchMalomradenBeror(mal.data?.ar ?? 2026),
    enabled: !!mal.data,
  });
  const matt = useQuery({ queryKey: ["matt", malId], queryFn: () => fetchMattForMal(malId) });
  const aktiviteter = useQuery({
    queryKey: ["aktivitet", malId],
    queryFn: () => fetchAktiviteterForMal(malId),
  });
  const kommentarer = useQuery({
    queryKey: ["kommentarer", malId],
    queryFn: () => fetchKommentarerForMal(malId),
  });
  const processer = useQuery({ queryKey: ["processer"], queryFn: fetchProcesser });
  const malProcesser = useQuery({
    queryKey: ["mal-processer", malId],
    queryFn: () => fetchMalProcesser(malId),
  });

  const ansvariga = useQuery({
    queryKey: ["mal-ansvariga", malId],
    queryFn: () => fetchMalAnsvariga(malId),
  });
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });

  const [editingMal, setEditingMal] = useState(false);
  const [ansvarigaDraft, setAnsvarigaDraft] = useState<MalAnsvarigVal[]>([]);
  const [malDraft, setMalDraft] = useState<{
    titel: string;
    beskrivning: string;
    enhet_id: string;
    delomrade_id: string;
    affarsplansmal_id: string | "ingen";
  } | null>(null);

  const startEditMal = () => {
    if (!mal.data) return;
    setMalDraft({
      titel: mal.data.titel,
      beskrivning: mal.data.beskrivning ?? "",
      enhet_id: mal.data.enhet_id,
      delomrade_id: mal.data.delomrade_id ?? "",
      affarsplansmal_id: mal.data.affarsplansmal_id ?? "ingen",
    });
    setAnsvarigaDraft(
      (ansvariga.data ?? []).map((a) => ({ user_id: a.user_id, huvudansvarig: a.huvudansvarig })),
    );
    setEditingMal(true);
  };

  const saveMal = useMutation({
    mutationFn: async () => {
      if (!malDraft) return;
      const huvud = ansvarigaDraft.find((a) => a.huvudansvarig) ?? ansvarigaDraft[0];
      const huvudProfil = huvud ? profiler.data?.find((p) => p.id === huvud.user_id) : undefined;
      const { error } = await supabase
        .from("verksamhetsmal")
        .update({
          titel: malDraft.titel,
          beskrivning: malDraft.beskrivning || null,
          enhet_id: malDraft.enhet_id,
          delomrade_id: malDraft.delomrade_id || null,
          affarsplansmal_id: malDraft.affarsplansmal_id === "ingen" ? null : malDraft.affarsplansmal_id,
          agare: huvudProfil?.namn || huvudProfil?.epost || null,
        })
        .eq("id", malId);
      if (error) throw error;
      await saveMalAnsvariga(malId, ansvarigaDraft);
    },
    onSuccess: () => {
      toast.success("Målet sparat");
      setEditingMal(false);
      qc.invalidateQueries({ queryKey: ["mal"] });
      qc.invalidateQueries({ queryKey: ["mal-ansvariga", malId] });
    },
    onError: (e: Error) => toast.error("Kunde inte spara", { description: e.message }),
  });

  const deleteMal = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("verksamhetsmal").delete().eq("id", malId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Målet borttaget");
      navigate({ to: "/mal" });
    },
    onError: (e: Error) => toast.error("Kunde inte ta bort", { description: e.message }),
  });

  if (mal.isLoading || (mal.data && !matcharEnhetsvy)) return <div className="p-8 text-muted-foreground">Laddar…</div>;
  if (!mal.data)
    return (
      <div className="p-8">
        <p className="text-muted-foreground">Målet finns inte.</p>
        <Link to="/mal" className="text-sm text-brand-red underline">
          Tillbaka till mållistan
        </Link>
      </div>
    );

  const enhet = enheter.data?.find((e) => e.id === mal.data?.enhet_id);
  const avd = avdelningar.data?.find((a) => a.id === enhet?.avdelning_id);
  const ap = affars.data?.find((a) => a.id === mal.data?.affarsplansmal_id);

  const aktiviteterList = aktiviteter.data ?? [];
  const antalAktiviteter = aktiviteterList.length;
  const antalKlara = aktiviteterList.filter((a) => a.status === "klar").length;
  const progressPct = antalAktiviteter > 0 ? Math.round((antalKlara / antalAktiviteter) * 100) : 0;
  const statusLabel = MAL_STATUS_LABEL[mal.data.status as MalStatus] ?? mal.data.status;
  const isAvslutad = !!mal.data.avslutad_at;
  const visaArbetsflode = !isAvslutad && mal.data.status !== "utkast" && mal.data.status !== "godkand";
  const lasLage = isAvslutad;
  const kanRedigeraDettaMal = kanAndraMal(mal.data.status, isAvslutad, perm.kanRedigeraMalI(mal.data.enhet_id, mal.data.delomrade_id));

  const statusBadgeColor: Record<MalStatus, string> = {
    utkast: "bg-muted text-muted-foreground border-border",
    inskickad: "bg-amber-100 text-amber-900 border-amber-300",
    godkand: "bg-emerald-100 text-emerald-900 border-emerald-300",
    avvisad: "bg-red-100 text-red-900 border-red-300",
  };

  return (
    <>
      <PageHeader
        eyebrow={`${avd?.namn ?? ""} · ${enhet?.namn ?? ""}${mal.data.delomrade_id ? ` · ${delomraden.data?.find((d) => d.id === mal.data?.delomrade_id)?.namn ?? "Delområde"}` : ""}`}
        title={mal.data.titel}
        actions={
          <>
            <TillbakaKnapp />
            {kanRedigeraDettaMal && <Button variant="outline" size="sm" asChild>
              <Link to="/mal/redigera/$malId" params={{ malId }}>
                <Pencil className="mr-1.5 h-4 w-4" /> Redigera målet
              </Link>
            </Button>}

            {kanRedigeraDettaMal && <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" className="text-brand-red hover:text-brand-red">
                  <Trash2 className="mr-1.5 h-4 w-4" /> Ta bort
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Ta bort målet?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Målet, dess mått, aktiviteter och uppföljningar tas bort permanent.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Avbryt</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => deleteMal.mutate()}
                    className="bg-brand-red hover:bg-brand-red/90"
                  >
                    Ta bort
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>}
          </>
        }
      />
      <PageContent>
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
        <MalAndringar malId={malId} inskickadAt={mal.data.inskickad_at} granskadAt={mal.data.granskad_at} />
        {editingMal && malDraft && (
          <Card className="mb-6 border-brand-red/40">
            <CardHeader>
              <CardTitle className="text-lg">Redigera mål</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>Titel</Label>
                <Input
                  value={malDraft.titel}
                  onChange={(e) => setMalDraft({ ...malDraft, titel: e.target.value })}
                />
              </div>
              <div>
                <Label>Beskrivning</Label>
                <RichText
                  value={malDraft.beskrivning}
                  onChange={(e) => setMalDraft({ ...malDraft, beskrivning: e.target.value })}
                />
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <Label>Enhet</Label>
                  <Select
                    disabled={!perm.kanRedigeraMal(mal.data.enhet_id)}
                    value={malDraft.enhet_id}
                    onValueChange={(v) => setMalDraft({ ...malDraft, enhet_id: v })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {enheter.data?.map((e) => (
                        <SelectItem key={e.id} value={e.id}>{e.namn}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {perm.kanRedigeraMal(mal.data.enhet_id) && <DelomradeValjare enhetId={malDraft.enhet_id} value={malDraft.delomrade_id} onChange={(id) => setMalDraft({ ...malDraft, delomrade_id: id })} />}
                <div>
                  <Label>Affärsmål</Label>
                  <Select
                    value={malDraft.affarsplansmal_id}
                    onValueChange={(v) => setMalDraft({ ...malDraft, affarsplansmal_id: v })}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ingen">— Inget —</SelectItem>
                      {affars.data?.map((a) => (
                        <SelectItem key={a.id} value={a.id}>{a.titel}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Ansvariga</Label>
                  <p className="mb-1.5 text-xs text-muted-foreground">
                    En eller flera användare. Kronan markerar huvudansvarig.
                  </p>
                  <MalAnsvarigaPicker value={ansvarigaDraft} onChange={setAnsvarigaDraft} enhetId={malDraft.enhet_id} />
                </div>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => saveMal.mutate()} disabled={saveMal.isPending}>
                  <Save className="mr-1.5 h-4 w-4" /> Spara
                </Button>
                <Button variant="ghost" onClick={() => setEditingMal(false)}>
                  <X className="mr-1.5 h-4 w-4" /> Avbryt
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {mal.data.status === "utkast" && !isAvslutad && (
          <section aria-label="Målets granskningsstatus" className="mb-6 flex flex-wrap items-center justify-between gap-4 border-y border-border py-5">
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="font-sans text-lg font-semibold text-foreground">Sparat som utkast – inte inskickat</h2>
              <p className="font-serif text-sm text-muted-foreground">Målet är ännu inte hos Målgranskarna för granskning.</p>
            </div>
            <SkickaInUtkast mal={[mal.data]} enhetNamn={() => enhet?.namn ?? ""} enskilt />
          </section>
        )}

        {/* ── 0. KVITTO — sammanfattning efter inskickning ───────────── */}
        {mal.data.status === "inskickad" && (
          <Card className="mb-6 border-2 border-emerald-300 bg-emerald-50/60">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <CheckCircle2 className="mt-0.5 h-8 w-8 shrink-0 text-emerald-600" />
                <div className="flex-1 space-y-3">
                  <div>
                    <h2 className="font-sans text-xl font-bold text-emerald-900">
                      Ditt mål är inskickat för granskning
                    </h2>
                    <p className="font-serif text-sm text-emerald-900/80">
                      Här är en sammanfattning av målet du precis registrerade. Målgranskarna
                      granskar det och återkopplar.
                    </p>
                  </div>
                  <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {[
                      { label: "Mål", value: mal.data.titel },
                      { label: "Bidrar till affärsmål", value: ap?.titel ?? "—" },
                      { label: "Nyckeltal", value: `${matt.data?.length ?? 0} st` },
                      { label: "Aktiviteter", value: `${antalAktiviteter} st` },
                    ].map((item) => (
                      <div key={item.label} className="rounded-md border border-emerald-200 bg-white/70 px-3 py-2">
                        <dt className="text-[11px] font-sans font-semibold uppercase tracking-wide text-emerald-700">
                          {item.label}
                        </dt>
                        <dd className="font-serif text-sm text-foreground">{item.value}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="font-serif text-sm text-emerald-900/80">
                    Målet ligger i granskningskön. Du kan komplettera det direkt; ändringarna sparas utan att du behöver skicka in igen.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <DraTillbakaInskick mal={mal.data} />
                    <Button variant="outline" size="sm" asChild>
                      <Link to="/mal">Tillbaka till Planera verksamhet</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ── 1. MÅLKORTET — beskrivning, aktiviteter, nyckeltal ───── */}

        <div className="mb-2 flex items-baseline gap-3">
          <h2 className="font-sans text-lg font-bold uppercase tracking-wide text-brand-red">
            Sammanställning
          </h2>
          <span className="font-serif text-sm text-muted-foreground">
            {lasLage ? "Målet är avslutat" : "Det registrerade målet"}
          </span>
        </div>

        <Card className="mb-6 border-2 border-brand-red/30 bg-card shadow-sm">

          <CardContent className="p-6 space-y-6">
            {/* Metadata överst */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Badge className={`border ${isAvslutad ? "bg-emerald-100 text-emerald-900 border-emerald-300" : statusBadgeColor[mal.data.status as MalStatus]}`}>
                    {isAvslutad ? "Avslutat" : statusLabel}
                  </Badge>
                  {(mal.data.inskickad_at || mal.data.granskad_at) && (
                    <span className="font-serif text-xs text-muted-foreground">
                      {mal.data.inskickad_at && `Inskickat ${new Date(mal.data.inskickad_at).toLocaleDateString("sv-SE")}`}
                      {mal.data.inskickad_at && mal.data.granskad_at && " · "}
                      {mal.data.granskad_at && `Granskat ${new Date(mal.data.granskad_at).toLocaleDateString("sv-SE")}`}
                    </span>
                  )}
                  {(mal.data as { har_hallbarhet?: boolean }).har_hallbarhet && (
                    <span className="font-sans text-xs font-semibold text-status-green">Hållbarhet</span>
                  )}
                </div>
                <Link
                  to="/uppfoljningar"
                  className="inline-flex items-center gap-1.5 text-xs font-sans font-semibold text-brand-teal underline-offset-4 hover:underline"
                >
                  <Info className="h-3.5 w-3.5" />
                  Uppföljning görs i "Följ upp din verksamhet"
                </Link>
              </div>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
                {[
                  {
                    k: (ansvariga.data?.length ?? 0) > 1 ? "Ansvariga" : "Ansvarig",
                    v:
                      (ansvariga.data?.length ?? 0) > 0 ? (
                        <MalAnsvarigaLista ansvariga={ansvariga.data ?? []} />
                      ) : (
                        (mal.data.agare ?? "—")
                      ),
                  },
                  { k: "Enhet", v: enhet?.namn ?? "—" },
                  { k: "Avdelning", v: avd?.namn ?? "—" },
                  { k: "År", v: String(mal.data.ar) },
                ].map((it) => (
                  <div key={it.k}>
                    <dt className="text-[11px] font-sans font-semibold uppercase tracking-wide text-muted-foreground">{it.k}</dt>
                    <dd className="font-serif text-sm text-foreground">{it.v}</dd>
                  </div>
                ))}
              </dl>
              <HallbarhetsPerspektiv mal={mal.data as never} kanRedigera={!!kanRedigeraDettaMal} />
            </div>


            <div className="border-t border-border" />

            {/* Beskrivning av mål */}
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/70 px-3 py-2">
                <h3 className="font-sans text-base font-bold uppercase tracking-wide text-brand-red">Beskrivning av mål</h3>
                {!lasLage && kanRedigeraDettaMal && (
                <Button variant="ghost" size="sm" onClick={startEditMal}>
                  <Pencil className="h-4 w-4 text-muted-foreground" />
                </Button>
                )}
              </div>
              {mal.data.beskrivning ? (
                <p className="font-serif text-base leading-relaxed text-foreground whitespace-pre-line">
                  {rikTextTillPlain(mal.data.beskrivning)}
                </p>
              ) : (
                <p className="font-serif text-sm italic text-muted-foreground">
                  Ingen beskrivning ännu.
                </p>
              )}
              {ap && (
                <div className="rounded-lg border-l-4 border-brand-burgundy/60 bg-muted/40 p-3">
                  <div className="text-xs font-sans font-semibold uppercase tracking-wide text-brand-burgundy">
                    Bidrar till affärsmål
                  </div>
                  <div className="mt-1 font-sans text-sm font-semibold">{ap.titel}</div>
                  <div className="mt-0.5"><BerorAvenEtikett omraden={omradenBeror.data ?? []} ids={mal.data.beror_malomrade_ids} /></div>
                  {(ap.affarsplan_text ?? ap.beskrivning) && (
                    <Stycken className="mt-1.5 font-serif text-sm leading-relaxed text-muted-foreground" text={ap.affarsplan_text ?? ap.beskrivning} />
                  )}
                  {ap.indikatorer && (
                    <p className="mt-2 font-sans text-xs text-muted-foreground">
                      <span className="font-semibold">Indikatorer:</span> {ap.indikatorer}
                    </p>
                  )}
                </div>
              )}

              {antalAktiviteter > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-sans text-sm font-semibold text-foreground">
                      Aktiviteter: {antalKlara} av {antalAktiviteter} klara
                    </span>
                    <span className="text-sm text-muted-foreground">{progressPct}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-brand-red transition-all"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}
            </section>

            {/* ── Separator ─── */}
            <div className="border-t border-border" />

            <AktivitetSection
              malId={malId}
              enhetId={mal.data.enhet_id}
              aktiviteter={aktiviteter.data ?? []}
              malTitel={mal.data.titel}
              malBeskrivning={mal.data.beskrivning ?? ""}
              apTitel={ap?.titel ?? ""}
              readOnly={lasLage || !kanRedigeraDettaMal}
              onChange={() => qc.invalidateQueries({ queryKey: ["aktivitet", malId] })}
            />

            {/* ── Separator ─── */}
            <div className="border-t border-border" />

            <MattSection
              malId={malId}
              matt={matt.data ?? []}
              malTitel={mal.data.titel}
              malBeskrivning={mal.data.beskrivning ?? ""}
              apTitel={ap?.titel ?? ""}
              readOnly={lasLage || !kanRedigeraDettaMal}
              onChange={() => qc.invalidateQueries({ queryKey: ["matt", malId] })}
            />


            {/* Klarmarkering sker i Följ upp verksamheten — här visas bara status. */}
            {mal.data.avslutad_at && (
              <>
                <div className="border-t border-border" />
                <AvslutaMalCard
                  mal={mal.data}
                  canEdit={false}
                  currentUserId={user?.id ?? null}
                  onChange={() => {
                    qc.invalidateQueries({ queryKey: ["mal", malId] });
                    qc.invalidateQueries({ queryKey: ["mal-lista"] });
                  }}
                />
              </>
            )}
          </CardContent>
        </Card>

        {/* ── Övergripande mål / fördelning till underenheter ── */}
        <MalRiskKoppling malId={malId} enhetId={mal.data.enhet_id} ar={mal.data.ar} />
        <OvergripandeMalCard
          mal={mal.data}
          canEdit={kanRedigeraDettaMal}
        />

        {/* ── 2. Arbetsflöde (endast när något ska göras) ── */}
        {visaArbetsflode && !(mal.data.status === "inskickad" && !(perm.isGranskare && mal.data.skapad_av !== user?.id)) && (
          <ArbetsflodeCard
            mal={mal.data}
            isAdmin={perm.isGranskare}
            currentUserId={user?.id ?? null}
            onChange={() => {
              qc.invalidateQueries({ queryKey: ["mal", malId] });
              qc.invalidateQueries({ queryKey: ["kommentarer", malId] });
              qc.invalidateQueries({ queryKey: ["mal-lista"] });
            }}
          />
        )}

        {/* ── 3. Mer om målet — hopfällbara sektioner ───────────── */}
        <div className="mt-6 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {/* Kopplade processer är borttaget tills vidare. */}

          <FoldSection
            title="Bilagor"
            icon={<Info className="h-4 w-4 text-brand-red" />}
          >
            <BilagaSection malId={malId} />
          </FoldSection>

          <FoldSection title="Historik" icon={<Clock className="h-4 w-4 text-brand-red" />}>
            <MalHistorik malId={malId} />
          </FoldSection>
        </div>

        </div>
        <MalDialogSpalt malId={malId} motpart={perm.isGranskare ? "chefen" : "målgranskarna"} />
        </div>
      </PageContent>

    </>
  );
}

function MetaBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="text-xs font-sans font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div className="mt-1 font-sans text-base font-semibold text-foreground">{value}</div>
    </div>
  );
}

/* ── Mått ─────────────────────────────────────────────────────────────── */

type MattRow = {
  id: string;
  namn: string;
  enhet_text: string | null;
  malvarde: number | null;
};

function MattSection({
  malId,
  matt,
  readOnly = false,
  malTitel,
  malBeskrivning,
  apTitel,
  onChange,
}: {
  malId: string;
  matt: MattRow[];
  malTitel: string;
  malBeskrivning: string;
  apTitel: string;
  readOnly?: boolean;
  onChange: () => void;
}) {
  const forslaFn = useServerFn(foreslaMatt);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiForslag, setAiForslag] = useState<
    { namn: string; enhet: string; malvarde: string; motivering: string }[]
  >([]);

  const koraAi = async () => {
    setAiBusy(true);
    try {
      const res = await forslaFn({
        data: { titel: malTitel, beskrivning: malBeskrivning, affarsplansmal: apTitel, malId },
      });
      setAiForslag(res.matt);
    } catch (e) {
      toast.error("AI kunde inte svara", {
        description: e instanceof Error ? e.message : "Försök igen",
      });
    } finally {
      setAiBusy(false);
    }
  };

  const laggTillForslag = async (m: {
    namn: string;
    enhet: string;
    malvarde: string;
  }) => {
    if (!giltigtTal(m.malvarde)) return toast.info("Kontrollera målvärdet", { description: TALHJALP, duration: 10000 });
    const num = tolkaTal(m.malvarde);
    const { error } = await supabase.from("matt").insert({
      mal_id: malId,
      namn: m.namn,
      enhet_text: m.enhet || null,
      malvarde: num,
    });
    if (error) return toast.error("Kunde inte spara", { description: error.message });
    toast.success("Mätetal tillagt");
    onChange();
  };

  const [adding, setAdding] = useState(false);
  const [nyttNamn, setNyttNamn] = useState("");
  const [nyEnhet, setNyEnhet] = useState("");
  const [nyMalvarde, setNyMalvarde] = useState("");

  const addMatt = async () => {
    if (!nyttNamn.trim()) return;
    if (!giltigtTal(nyMalvarde)) return toast.info("Kontrollera målvärdet", { description: TALHJALP, duration: 10000 });
    const { error } = await supabase.from("matt").insert({
      mal_id: malId,
      namn: nyttNamn.trim(),
      enhet_text: nyEnhet.trim() || null,
      malvarde: tolkaTal(nyMalvarde),
    });
    if (error) return toast.error("Kunde inte spara mått", { description: error.message });
    toast.success("Mått tillagt");
    setNyttNamn(""); setNyEnhet(""); setNyMalvarde(""); setAdding(false);
    onChange();
  };

  const removeMatt = async (id: string) => {
    const { error } = await supabase.from("matt").delete().eq("id", id);
    if (error) return toast.error("Kunde inte ta bort");
    toast.success("Mått borttaget");
    onChange();
  };

  const [editId, setEditId] = useState<string | null>(null);
  const [editNamn, setEditNamn] = useState("");
  const [editEnhet, setEditEnhet] = useState("");
  const [editMalvarde, setEditMalvarde] = useState("");

  const startEdit = (m: MattRow) => {
    setEditId(m.id);
    setEditNamn(m.namn);
    setEditEnhet(m.enhet_text ?? "");
    setEditMalvarde(europeisktTal(m.malvarde));
  };

  const saveEdit = async () => {
    if (!editId || !editNamn.trim()) return;
    if (!giltigtTal(editMalvarde)) return toast.info("Kontrollera målvärdet", { description: TALHJALP, duration: 10000 });
    const { error } = await supabase
      .from("matt")
      .update({
        namn: editNamn.trim(),
        enhet_text: editEnhet.trim() || null,
        malvarde: tolkaTal(editMalvarde),
      })
      .eq("id", editId);
    if (error) return toast.error("Kunde inte spara", { description: error.message });
    toast.success("Nyckeltal uppdaterat");
    setEditId(null);
    onChange();
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-row items-start justify-between gap-3 rounded-md border border-border bg-muted/70 px-3 py-2">
        <div>
          <h3 className="font-sans text-base font-bold uppercase tracking-wide text-brand-red">Nyckeltal</h3>
          <p className="mt-1 font-serif text-xs text-muted-foreground">
            Registrera vilka nyckeltal som ska mäta målet. Mätvärden fyller du i under uppföljning.
          </p>
        </div>
        <div className={"flex flex-nowrap shrink-0 items-center gap-2 " + (readOnly ? "hidden" : "")}>
          {matt.length === 0 && (
            <Button size="sm" variant="outline" onClick={koraAi} disabled={aiBusy}>
              <Sparkles className="mr-1 h-4 w-4 text-brand-red" />
              {aiBusy ? "AI…" : "AI-förslag"}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setAdding((s) => !s)}>
            <Plus className="mr-1 h-4 w-4" /> Nytt nyckeltal
          </Button>
        </div>
      </div>

        {aiForslag.length > 0 && (
          <div className="space-y-2 rounded-md border border-brand-red/30 bg-brand-cream/40 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-sans font-semibold uppercase tracking-wide text-brand-burgundy">
                <Sparkles className="h-3.5 w-3.5" /> AI-förslag på mätetal
              </div>
              <button
                onClick={() => setAiForslag([])}
                className="text-xs text-muted-foreground hover:text-foreground"
              >Rensa</button>
            </div>
            {aiForslag.map((m, i) => (
              <div key={i} className="rounded border border-border bg-white p-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <div className="text-sm">
                      <span className="font-sans font-semibold">{m.namn}</span>
                      <Badge variant="secondary" className="ml-2 text-[10px]">{m.enhet}</Badge>
                      <span className="ml-2 text-xs text-muted-foreground">mål: {m.malvarde}</span>
                    </div>
                    <p className="mt-1 font-serif text-xs text-muted-foreground">{rikTextTillPlain(m.motivering)}</p>
                  </div>
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-xs"
                    onClick={() => laggTillForslag(m)}>
                    Lägg till
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {adding && (
          <div className="rounded-md border border-dashed border-border p-3">
            <div className="grid gap-2 md:grid-cols-3">
              <Input placeholder="Namn (t.ex. NKI)" value={nyttNamn} onChange={(e) => setNyttNamn(e.target.value)} />
              <Input placeholder="Enhet (%, st…)" value={nyEnhet} onChange={(e) => setNyEnhet(e.target.value)} />
              <TalInput placeholder="Målvärde" value={nyMalvarde} onChange={(e) => setNyMalvarde(e.target.value)} />
            </div>
            <div className="mt-2 flex gap-2">
              <Button size="sm" onClick={addMatt}>Lägg till</Button>
              <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Avbryt</Button>
            </div>
          </div>
        )}
        {matt.length === 0 && !adding && (
          <p className="py-6 text-center text-sm text-muted-foreground">Inga nyckeltal ännu.</p>
        )}
        {matt.map((m) => (
          <div key={m.id} className="rounded-md border border-border bg-card p-3">
            {editId === m.id ? (
              <div className="space-y-2">
                <div className="grid gap-2 md:grid-cols-3">
                  <Input placeholder="Namn" value={editNamn} onChange={(e) => setEditNamn(e.target.value)} />
                  <Input placeholder="Enhet" value={editEnhet} onChange={(e) => setEditEnhet(e.target.value)} />
                  <TalInput placeholder="Målvärde" value={editMalvarde} onChange={(e) => setEditMalvarde(e.target.value)} />
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={saveEdit}><Save className="mr-1 h-4 w-4" />Spara</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditId(null)}>Avbryt</Button>
                </div>
              </div>
            ) : (
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-sans font-semibold">{m.namn}</div>
                  <div className="text-xs text-muted-foreground">
                    Enhet: {m.enhet_text ?? "—"} · Målvärde: {visaTal(m.malvarde)}
                  </div>
                </div>
                <div className={"flex gap-1 " + (readOnly ? "hidden" : "")}>
                  <Button variant="ghost" size="sm" onClick={() => startEdit(m)}>
                    <Pencil className="h-4 w-4 text-muted-foreground" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => removeMatt(m.id)}>
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        ))}
    </section>
  );
}


/* ── Aktiviteter ─────────────────────────────────────────────────────── */

function AktivitetSection({
  malId,
  aktiviteter,
  readOnly = false,
  malTitel,
  malBeskrivning,
  apTitel,
  onChange,
  enhetId,
}: {
  malId: string;
  enhetId?: string | null;
  aktiviteter: {
    id: string;
    titel: string;
    beskrivning: string | null;
    status: "ej_pabörjad" | "pagaende" | "klar" | "pausad";
    deadline: string | null;
    ansvarig: string | null;
    ansvarig_user_id?: string | null;
    medverkande_user_ids?: string[];
    hela_teamet?: boolean;
  }[];
  malTitel: string;
  malBeskrivning: string;
  apTitel: string;
  readOnly?: boolean;
  onChange: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [titel, setTitel] = useState("");
  const [beskrivning, setBeskrivning] = useState("");
  const [ansvarig, setAnsvarig] = useState("");
  const [ansvarigId, setAnsvarigId] = useState<string | null>(null);
  const [medverkande, setMedverkande] = useState<string[]>([]);
  const [helaTeamet, setHelaTeamet] = useState(false);
  const [deadline, setDeadline] = useState("");


  const forslaFn = useServerFn(foreslaAktiviteter);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiForslag, setAiForslag] = useState<
    { titel: string; beskrivning: string }[]
  >([]);

  const koraAi = async () => {
    setAiBusy(true);
    try {
      const res = await forslaFn({
        data: { titel: malTitel, beskrivning: malBeskrivning, affarsplansmal: apTitel, malId },
      });
      setAiForslag(res.aktiviteter.map(aktivitetsforslagUtanAnsvar));
    } catch (e) {
      toast.error("AI kunde inte svara", {
        description: e instanceof Error ? e.message : "Försök igen",
      });
    } finally {
      setAiBusy(false);
    }
  };

  const laggTillForslag = async (a: {
    titel: string;
    beskrivning: string;
  }) => {
    const { error } = await supabase.from("aktivitet").insert({
      mal_id: malId,
      titel: a.titel,
      beskrivning: a.beskrivning || null,
      ...aktivitetsansvar(aktivitetsforslagUtanAnsvar(a)),
    });
    if (error) return toast.error("Kunde inte spara", { description: error.message });
    toast.success("Aktivitet tillagd");
    onChange();
  };

  const add = async () => {
    if (!titel.trim()) return;
    const { error } = await supabase.from("aktivitet").insert({
      mal_id: malId,
      titel: titel.trim(),
      beskrivning: beskrivning.trim() || null,
      ansvarig: ansvarig || null,
      ansvarig_user_id: ansvarigId,
      medverkande_user_ids: medverkandeIds(medverkande, ansvarigId),
      hela_teamet: helaTeamet,
      deadline: deadline || null,
    });
    if (error) return toast.error("Kunde inte spara", { description: error.message });
    toast.success("Aktivitet tillagd");
    setTitel(""); setBeskrivning(""); setAnsvarig(""); setAnsvarigId(null); setDeadline(""); setAdding(false);
    setMedverkande([]); setHelaTeamet(false);
    onChange();
  };


  const remove = async (id: string) => {
    const { error } = await supabase.from("aktivitet").delete().eq("id", id);
    if (error) return toast.error("Kunde inte ta bort");
    onChange();
  };

  const [editId, setEditId] = useState<string | null>(null);
  const [editTitel, setEditTitel] = useState("");
  const [editBeskrivning, setEditBeskrivning] = useState("");
  const [editAnsvarig, setEditAnsvarig] = useState("");
  const [editAnsvarigId, setEditAnsvarigId] = useState<string | null>(null);
  const [editMedverkande, setEditMedverkande] = useState<string[]>([]);
  const [editHelaTeamet, setEditHelaTeamet] = useState(false);
  const [editDeadline, setEditDeadline] = useState("");
  const [editStatus, setEditStatus] = useState<AktivitetStatus>("ej_pabörjad");

  const startEdit = (a: (typeof aktiviteter)[number]) => {
    setEditId(a.id);
    setEditTitel(a.titel);
    setEditBeskrivning(a.beskrivning ?? "");
    setEditAnsvarig(a.ansvarig ?? "");
    setEditAnsvarigId(a.ansvarig_user_id ?? null);
    setEditMedverkande(a.medverkande_user_ids ?? []);
    setEditHelaTeamet(a.hela_teamet ?? false);
    setEditDeadline(a.deadline ?? "");
    setEditStatus(a.status);
  };

  const saveEdit = async () => {
    if (!editId || !editTitel.trim()) return;
    const { error } = await supabase
      .from("aktivitet")
      .update({
        titel: editTitel.trim(),
        beskrivning: editBeskrivning.trim() || null,
        ansvarig: editAnsvarig.trim() || null,
        ansvarig_user_id: editAnsvarigId,
        medverkande_user_ids: editHelaTeamet ? [] : medverkandeIds(editMedverkande, editAnsvarigId),
        hela_teamet: editHelaTeamet,
        deadline: editDeadline || null,
        status: editStatus,
      })
      .eq("id", editId);
    if (error) return toast.error("Kunde inte spara", { description: error.message });
    toast.success("Aktivitet uppdaterad");
    setEditId(null);
    onChange();
  };




  return (
    <section className="space-y-3">
      <div className="flex items-start justify-between gap-3 rounded-md border border-border bg-muted/70 px-3 py-2">
        <div>
          <h3 className="font-sans text-base font-bold uppercase tracking-wide text-brand-red">Aktiviteter</h3>
          <p className="mt-1 font-serif text-xs text-muted-foreground">
            Registrera konkreta arbetsuppgifter. Bocka av dem under uppföljning.
          </p>
        </div>
        <div className={"flex flex-nowrap shrink-0 gap-2 " + (readOnly ? "hidden" : "")}>
          {aktiviteter.length === 0 && (
            <Button size="sm" variant="outline" onClick={koraAi} disabled={aiBusy}>
              <Sparkles className="mr-1 h-4 w-4 text-brand-red" />
              {aiBusy ? "AI…" : "AI-förslag"}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setAdding((s) => !s)}>
            <Plus className="mr-1 h-4 w-4" /> Ny aktivitet
          </Button>
        </div>
      </div>

        {aiForslag.length > 0 && (
          <div className="space-y-2 rounded-md border border-brand-red/30 bg-brand-cream/40 p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-sans font-semibold uppercase tracking-wide text-brand-burgundy">
                <Sparkles className="h-3.5 w-3.5" /> AI-förslag på aktiviteter
              </div>
              <button onClick={() => setAiForslag([])}
                className="text-xs text-muted-foreground hover:text-foreground">Rensa</button>
            </div>
            {aiForslag.map((a, i) => (
              <div key={i} className="rounded border border-border bg-white p-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <div className="font-sans text-sm font-semibold">{a.titel}</div>
                    <p className="mt-0.5 font-serif text-xs text-muted-foreground whitespace-pre-line">{rikTextTillPlain(a.beskrivning)}</p>
                  </div>
                  <Button size="sm" variant="ghost" className="h-7 px-2 text-xs"
                    onClick={() => laggTillForslag(a)}>
                    Lägg till
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {adding && (
          <div className="rounded-md border border-dashed border-border p-3">
            <div className="grid gap-2">
              <Input placeholder="Titel" value={titel} onChange={(e) => setTitel(e.target.value)} />
              <RichText rows={3} placeholder="Beskriv vad som ska göras i aktiviteten — steg, omfattning, förväntat resultat"
                value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)} />
              <div className="grid grid-cols-2 gap-2">

                <AnsvarigPicker value={ansvarig} onChange={setAnsvarig} onChangeId={setAnsvarigId} enhetId={enhetId} placeholder="Välj huvudansvarig…" />
                <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
              </div>
              <Aktivitetsmedverkande value={medverkande} huvudansvarig={ansvarigId} onChange={setMedverkande} helaTeamet={helaTeamet} onHelaTeametChange={setHelaTeamet} />
              <div className="flex gap-2">
                <Button size="sm" onClick={add}>Lägg till</Button>
                <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Avbryt</Button>
              </div>
            </div>
          </div>
        )}
        {aktiviteter.length === 0 && !adding && (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Inga aktiviteter ännu. Lägg till konkreta arbetsuppgifter.
          </p>
        )}
        {aktiviteter.map((a, nr) => {
          const klar = a.status === "klar";
          if (editId === a.id) {
            return (
              <div key={a.id} className="rounded-md border border-dashed border-brand-red/40 bg-card p-3">
                <div className="grid gap-2">
                  <Input placeholder="Titel" value={editTitel} onChange={(e) => setEditTitel(e.target.value)} />
                  <RichText rows={3} placeholder="Beskriv vad som ska göras i aktiviteten"
                    value={editBeskrivning} onChange={(e) => setEditBeskrivning(e.target.value)} />
                  <div className="grid grid-cols-2 gap-2">

                    <AnsvarigPicker value={editAnsvarig} onChange={setEditAnsvarig} onChangeId={setEditAnsvarigId} enhetId={enhetId} placeholder="Välj huvudansvarig…" />
                    <Input type="date" value={editDeadline} onChange={(e) => setEditDeadline(e.target.value)} />
                  </div>
                  <Aktivitetsmedverkande value={editMedverkande} huvudansvarig={editAnsvarigId} onChange={setEditMedverkande} helaTeamet={editHelaTeamet} onHelaTeametChange={setEditHelaTeamet} />
                  <Select value={editStatus} onValueChange={(v) => setEditStatus(v as AktivitetStatus)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(Object.keys(AKTIVITET_LABEL) as AktivitetStatus[]).map((s) => (
                        <SelectItem key={s} value={s}>{AKTIVITET_LABEL[s]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={saveEdit}><Save className="mr-1 h-4 w-4" />Spara</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditId(null)}>Avbryt</Button>
                  </div>
                </div>
              </div>
            );
          }
          return (
            <div
              key={a.id}
              className={
                "flex items-start gap-3 rounded-md border p-3 " +
                (klar ? "border-brand-green/40 bg-brand-green/5" : "border-border bg-card")
              }
            >
              <span aria-label={`Aktivitet ${nr + 1}`} className={"mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-sans text-sm font-semibold " + (klar ? "bg-brand-green/15 text-brand-green" : "bg-brand-red/10 text-brand-red")}>{nr + 1}</span>
              <div className="min-w-0 flex-1">
                <div className={"font-sans font-semibold " + (klar ? "text-brand-green line-through" : "")}>
                  {a.titel}
                </div>
                {a.beskrivning && (
                  <p className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground whitespace-pre-line">{rikTextTillPlain(a.beskrivning)}</p>
                )}
                <div className="mt-1 text-xs text-muted-foreground">

                  {a.ansvarig ? `Huvudansvarig: ${a.ansvarig}` : "Ingen huvudansvarig vald"}
                  {a.deadline && ` · Deadline ${a.deadline}`}
                  <span className="ml-2 rounded-full bg-black/5 px-1.5 py-0.5 text-[10px]">
                    {AKTIVITET_LABEL[a.status]}
                  </span>
                </div>
                <MedverkandeLista ids={a.medverkande_user_ids} />
              </div>
              <div className={"flex gap-1 " + (readOnly ? "hidden" : "")}>
                <Button variant="ghost" size="sm" onClick={() => startEdit(a)}>
                  <Pencil className="h-4 w-4 text-muted-foreground" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => remove(a.id)}>
                  <Trash2 className="h-4 w-4 text-muted-foreground" />
                </Button>
              </div>
            </div>
          );
        })}
    </section>
  );
}


/* ── Uppföljningar (flyttad till modulen Följ upp din verksamhet) ─────── */


// UppfoljningSection borttagen — all uppföljning görs i modulen "Följ upp din verksamhet".


/* ── Arbetsflöde: status + granskning ───────────────────────────────── */

function ArbetsflodeCard({
  mal, isAdmin, currentUserId, onChange,
}: {
  mal: {
    id: string;
    status: MalStatus;
    skapad_av: string | null;
    inskickad_at: string | null;
    granskad_at: string | null;
    avvisad_kommentar: string | null;
    titel: string;
    updated_at: string;
    hallbarhet_besvarad?: boolean;
    har_hallbarhet?: boolean;
    hallbarhetsomrade_id?: string | null;
    hallbarhetsomrade2_id?: string | null;
  };
  isAdmin: boolean;
  currentUserId: string | null;
  onChange: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [reject, setReject] = useState<string | null>(null);
  const isOwner = mal.skapad_av === currentUserId;

  const skickaIn = async () => {
    const hinder = hallbarhetInskickHinder(mal);
    if (hinder) return toast.info("Svara på hållbarhetsfrågan först", { description: `${hinder} Frågan finns längre ned på sidan.`, duration: 10000 });
    setBusy(true);
    const { error } = await supabase
      .from("verksamhetsmal")
      .update({ status: "inskickad", inskickad_at: new Date().toISOString(), avvisad_kommentar: null })
      .eq("id", mal.id);
    if (!error && currentUserId) {
      await supabase.from("mal_kommentar").insert({
        mal_id: mal.id, forfattare_id: currentUserId, typ: "inskickad",
        meddelande: "Målet inskickat för granskning.",
      });
    }
    setBusy(false);
    if (error) return toast.error("Kunde inte skicka in", { description: error.message });
    toast.success("Inskickat till målgranskarna");
    onChange();
  };

  const godkann = async () => {
    setBusy(true);
    const { error } = await supabase
      .from("verksamhetsmal")
      .update({ status: "godkand", granskad_at: new Date().toISOString(), granskad_av: currentUserId })
      .eq("id", mal.id).eq("updated_at", mal.updated_at).select("id").single();
    if (!error && currentUserId) {
      await supabase.from("mal_kommentar").insert({
        mal_id: mal.id, forfattare_id: currentUserId, typ: "godkand",
        meddelande: "Målet godkändes och publiceras skarpt.",
      });
    }
    setBusy(false);
    if (error) return toast.error("Kunde inte godkänna", { description: error.message });
    toast.success("Målet är godkänt");
    onChange();
  };

  const avvisa = async () => {
    if (!reject?.trim()) return toast.error("Motivera avvisningen");
    setBusy(true);
    const { error } = await supabase
      .from("verksamhetsmal")
      .update({
        status: "avvisad", granskad_at: new Date().toISOString(),
        granskad_av: currentUserId, avvisad_kommentar: reject.trim(),
      })
      .eq("id", mal.id);
    if (!error && currentUserId) {
      await supabase.from("mal_kommentar").insert({
        mal_id: mal.id, forfattare_id: currentUserId, typ: "avvisad",
        meddelande: reject.trim(),
      });
    }
    setBusy(false);
    if (error) return toast.error("Kunde inte avvisa", { description: error.message });
    toast.success("Målet returnerat till chef");
    setReject(null);
    onChange();
  };

  const badgeColor: Record<MalStatus, string> = {
    utkast: "bg-muted text-muted-foreground",
    inskickad: "bg-amber-100 text-amber-900 border-amber-300",
    godkand: "bg-emerald-100 text-emerald-900 border-emerald-300",
    avvisad: "bg-red-100 text-red-900 border-red-300",
  };

  return (
    <Card className="mb-6 border-border/70">
      <CardContent className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Badge className={`border ${badgeColor[mal.status]}`}>
              <Clock className="mr-1 h-3 w-3" />
              {MAL_STATUS_LABEL[mal.status]}
            </Badge>
            {mal.inskickad_at && (
              <span className="text-xs text-muted-foreground">
                Inskickat {new Date(mal.inskickad_at).toLocaleDateString("sv-SE")}
              </span>
            )}
            {mal.granskad_at && (
              <span className="text-xs text-muted-foreground">
                · Granskat {new Date(mal.granskad_at).toLocaleDateString("sv-SE")}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {(mal.status === "utkast" || mal.status === "avvisad") && (isOwner || isAdmin) && (
              <Button size="sm" onClick={skickaIn} disabled={busy}>
                <Send className="mr-1.5 h-4 w-4" /> Skicka in för granskning
              </Button>
            )}
            {mal.status === "inskickad" && isAdmin && !isOwner && (
              <>
                <Button size="sm" onClick={godkann} disabled={busy} className="bg-emerald-600 hover:bg-emerald-700">
                  <CheckCircle2 className="mr-1.5 h-4 w-4" /> Godkänn
                </Button>
                <Button size="sm" variant="outline" onClick={() => setReject("")}>
                  <XCircle className="mr-1.5 h-4 w-4 text-brand-red" /> Avvisa
                </Button>
              </>
            )}
            {mal.status === "inskickad" && isAdmin && isOwner && (
              <span className="text-xs italic text-muted-foreground">
                Väntar på granskning av målgranskarna (du kan inte godkänna ditt eget mål).
              </span>
            )}
          </div>
        </div>
        {mal.status === "avvisad" && mal.avvisad_kommentar && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 p-3">
            <div className="text-xs font-sans font-semibold uppercase tracking-wide text-red-900">
              Målgranskarnas motivering
            </div>
            <p className="mt-1 font-serif text-sm text-red-900">{mal.avvisad_kommentar}</p>
          </div>
        )}
        {reject !== null && (
          <div className="mt-3 space-y-2 rounded-md border border-dashed border-brand-red/40 p-3">
            <Label>Motivering till avvisning (skickas till chefen)</Label>
            <RichText rows={3} value={reject} onChange={(e) => setReject(e.target.value)}
              placeholder="Beskriv vad som behöver förtydligas eller omformuleras…" />
            <div className="flex gap-2">
              <Button size="sm" onClick={avvisa} disabled={busy}>Skicka tillbaka</Button>
              <Button size="sm" variant="ghost" onClick={() => setReject(null)}>Avbryt</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Avsluta målet (helt separat från T1/T2/T3-klarmarkering) ─────── */

function AvslutaMalCard({
  mal, canEdit, currentUserId, onChange,
}: {
  mal: Verksamhetsmal;
  canEdit: boolean;
  currentUserId: string | null;
  onChange: () => void;
}) {
  const isAvslutat = !!mal.avslutad_at;
  const [open, setOpen] = useState(false);
  const [utfall, setUtfall] = useState<AvslutadUtfall>("uppnatt");
  const [slutkommentar, setSlutkommentar] = useState("");
  const [busy, setBusy] = useState(false);

  const avsluta = async () => {
    if (!canEdit || !currentUserId) return;
    setBusy(true);
    const { error } = await supabase
      .from("verksamhetsmal")
      .update({
        avslutad_at: new Date().toISOString(),
        avslutad_av: currentUserId,
        avslutad_utfall: utfall,
        avslutad_kommentar: slutkommentar.trim() || null,
      })
      .eq("id", mal.id);
    setBusy(false);
    if (error) return toast.error("Kunde inte avsluta målet", { description: error.message });
    toast.success("Målet är avslutat");
    setOpen(false);
    setSlutkommentar("");
    onChange();
  };

  const angraAvslutning = async () => {
    if (!canEdit) return;
    setBusy(true);
    const { error } = await supabase
      .from("verksamhetsmal")
      .update({
        avslutad_at: null,
        avslutad_av: null,
        avslutad_utfall: null,
        avslutad_kommentar: null,
      })
      .eq("id", mal.id);
    setBusy(false);
    if (error) return toast.error("Kunde inte ångra", { description: error.message });
    toast.success("Målet är öppet igen");
    onChange();
  };

  if (isAvslutat) {
    return (
      <div className="rounded-lg border border-brand-green/50 bg-brand-green/[0.05] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-6 w-6 text-brand-green" />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-sans text-base font-bold text-brand-green">
                  Målet är klarmarkerat
                </span>
                {mal.avslutad_utfall && (
                  <Badge className="border border-brand-green/40 bg-white text-brand-green">
                    {AVSLUTAD_UTFALL_LABEL[mal.avslutad_utfall]}
                  </Badge>
                )}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">
                Klarmarkerat {new Date(mal.avslutad_at!).toLocaleDateString("sv-SE")}
              </div>
              {mal.avslutad_kommentar && (
                <p className="mt-2 font-serif text-sm text-brand-ink/80">
                  {mal.avslutad_kommentar}
                </p>
              )}
            </div>
          </div>
          {canEdit && (
            <Button size="sm" variant="outline" onClick={angraAvslutning} disabled={busy}>
              Ångra klarmarkering
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-md border border-border bg-muted/70 px-3 py-2">
        <h3 className="font-sans text-base font-bold uppercase tracking-wide text-brand-red">Är målet uppnått?</h3>
      </div>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3 rounded-lg border border-dashed border-brand-green/40 p-4">
        <div>
          <p className="max-w-2xl font-serif text-sm text-muted-foreground">
            När målet är slutfört (t.ex. i slutet av året) — <b>klarmarkera det här</b>.
            Det här är <b>inte</b> samma sak som att klarmarkera din T1/T2/T3-kommentar
            i uppföljningarna.
          </p>
        </div>
        {canEdit && !open && (
          <Button
            size="sm"
            onClick={() => setOpen(true)}
            className="bg-brand-green hover:bg-brand-green/90"
          >
            <CheckCircle2 className="mr-1.5 h-4 w-4" />
            Klarmarkera målet
          </Button>
        )}

        {open && canEdit && (
          <div className="mt-2 w-full space-y-3 rounded-md border border-brand-green/30 bg-white p-3">
            <div>
              <Label>Hur gick det?</Label>
              <Select value={utfall} onValueChange={(v) => setUtfall(v as AvslutadUtfall)}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="uppnatt">Uppnått</SelectItem>
                  <SelectItem value="delvis">Delvis uppnått</SelectItem>
                  <SelectItem value="ej_uppnatt">Ej uppnått</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Slutkommentar (valfri)</Label>
              <RichText
                rows={3}
                value={slutkommentar}
                onChange={(e) => setSlutkommentar(e.target.value)}
                placeholder="Kort sammanfattning av resultatet…"
                className="mt-1"
              />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={avsluta} disabled={busy} className="bg-brand-green hover:bg-brand-green/90">
                <CheckCircle2 className="mr-1.5 h-4 w-4" />
                Bekräfta — klarmarkera målet
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
                Avbryt
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Layouthjälpare: hopfällbara sektioner ───────────────────────────── */

function FoldSection({
  title, count, icon, defaultOpen = false, children,
}: {
  title: string;
  count?: number;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((s) => !s)}
        className="flex w-full items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-muted/50"
      >
        {icon}
        <span className="font-sans text-sm font-semibold text-foreground">{title}</span>
        {typeof count === "number" && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {count}
          </span>
        )}
        <ChevronDown
          className={`ml-auto h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

function SectionShell({ bare, children }: { bare?: boolean; children: React.ReactNode }) {
  if (bare) return <>{children}</>;
  return <Card className="mb-6 border-border/70">{children}</Card>;
}

function SectionHeader({
  bare, icon, title, action,
}: {
  bare?: boolean;
  icon: React.ReactNode;
  title: string;
  action?: React.ReactNode;
}) {
  if (bare) {
    return action ? <div className="mb-2 flex justify-end">{action}</div> : null;
  }
  return (
    <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
      <div className="flex items-center gap-2">
        {icon}
        <CardTitle className="text-lg">{title}</CardTitle>
      </div>
      {action}
    </CardHeader>
  );
}

function SectionBody({ bare, children }: { bare?: boolean; children: React.ReactNode }) {
  if (bare) return <div className="space-y-3">{children}</div>;
  return <CardContent className="space-y-3">{children}</CardContent>;
}

/* ── Processer ───────────────────────────────────────────────────────── */

function ProcessKopplingar({
  malId, canEdit, alla, kopplade, onChange, bare,
}: {
  malId: string;
  canEdit: boolean;
  alla: Process[];
  kopplade: Set<string>;
  onChange: () => void;
  bare?: boolean;
}) {
  const [expanded, setExpanded] = useState(kopplade.size === 0);
  const toggle = async (id: string) => {
    if (!canEdit) return;
    if (kopplade.has(id)) {
      const { error } = await supabase.from("mal_process").delete()
        .eq("mal_id", malId).eq("process_id", id);
      if (error) return toast.error("Kunde inte ta bort");
    } else {
      const { error } = await supabase.from("mal_process")
        .insert({ mal_id: malId, process_id: id });
      if (error) return toast.error("Kunde inte lägga till");
    }
    onChange();
  };

  const grupp: Record<Process["kategori"], Process[]> = { ledning: [], affars: [], stod: [], ovrig: [] };
  for (const p of alla) grupp[p.kategori].push(p);

  const kopplade_lista = alla.filter((p) => kopplade.has(p.id));

  return (
    <SectionShell bare={bare}>
      <SectionHeader
        bare={bare}
        icon={<Workflow className="h-4 w-4 text-brand-red" />}
        title="Kopplade processer"
        action={
          canEdit ? (
            <Button size="sm" variant="ghost" onClick={() => setExpanded((s) => !s)}>
              {expanded ? "Dölj" : "Redigera"}
            </Button>
          ) : null
        }
      />
      <SectionBody bare={bare}>

        {kopplade_lista.length === 0 && !expanded && (
          <p className="font-serif text-sm text-muted-foreground">
            Inga processer kopplade. Koppla målet till en eller flera av Organisationen:s processer för att
            få tvärsnittsrapportering per process.
          </p>
        )}
        {kopplade_lista.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {kopplade_lista.map((p) => (
              <Badge key={p.id} variant="secondary" className="gap-1">
                {p.namn}
              </Badge>
            ))}
          </div>
        )}
        {expanded && canEdit && (
          <div className="space-y-3">
            {(["ledning","affars","stod","ovrig"] as const).map((kat) => {
              const list = grupp[kat];
              if (list.length === 0) return null;
              return (
                <div key={kat}>
                  <div className="mb-1 text-xs font-sans font-semibold uppercase tracking-wide text-muted-foreground">
                    {PROCESS_KATEGORI_LABEL[kat]}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {list.map((p) => {
                      const on = kopplade.has(p.id);
                      return (
                        <button key={p.id} type="button" onClick={() => toggle(p.id)}
                          className={
                            "rounded-full border px-2.5 py-1 text-xs font-sans transition-colors " +
                            (on
                              ? "border-brand-red bg-brand-red text-white"
                              : "border-border bg-white hover:border-brand-red/40")
                          }>
                          {p.namn}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SectionBody>
    </SectionShell>

  );
}

/* ── Kommentarstråd ──────────────────────────────────────────────────── */

function KommentarThread({
  malId, kommentarer, currentUser, onChange, bare,
}: {
  bare?: boolean;
  malId: string;
  kommentarer: {
    id: string;
    forfattare_id: string;
    forfattare_namn: string | null;
    typ: string;
    meddelande: string;
    created_at: string;
  }[];
  currentUser: { id: string; email?: string | null; user_metadata?: { namn?: string } } | null;
  onChange: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!currentUser || !text.trim()) return;
    setBusy(true);
    const namn =
      currentUser.user_metadata?.namn ||
      currentUser.email?.split("@")[0] ||
      null;
    const { error } = await supabase.from("mal_kommentar").insert({
      mal_id: malId,
      forfattare_id: currentUser.id,
      forfattare_namn: namn,
      typ: "kommentar",
      meddelande: text.trim(),
    });
    setBusy(false);
    if (error) return toast.error("Kunde inte skicka", { description: error.message });
    setText("");
    onChange();
  };

  const typBadge = (typ: string) => {
    if (typ === "inskickad") return <Badge variant="outline" className="text-[10px]"><Send className="mr-1 h-2.5 w-2.5" />Inskickat</Badge>;
    if (typ === "godkand") return <Badge className="bg-emerald-600 text-white text-[10px]"><CheckCircle2 className="mr-1 h-2.5 w-2.5" />Godkänt</Badge>;
    if (typ === "avvisad") return <Badge className="bg-brand-red text-white text-[10px]"><XCircle className="mr-1 h-2.5 w-2.5" />Avvisat</Badge>;
    return null;
  };

  return (
    <SectionShell bare={bare}>
      {!bare && (
        <CardHeader className="flex-row items-center gap-2 space-y-0 pb-3">
          <MessageSquare className="h-4 w-4 text-brand-red" />
          <CardTitle className="text-lg">Dialog med målgranskarna</CardTitle>
          <span className="ml-auto text-xs text-muted-foreground">
            {kommentarer.length} inlägg
          </span>
        </CardHeader>
      )}
      <SectionBody bare={bare}>
        {kommentarer.length === 0 && (
          <p className="font-serif text-sm text-muted-foreground">
            Ingen dialog ännu. Använd fältet nedan för att ställa en fråga eller ge feedback.
          </p>
        )}
        {kommentarer.map((k) => (
          <div key={k.id} className="rounded-md border border-border bg-card p-3">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="font-sans text-sm font-semibold">
                {k.forfattare_namn ?? "Okänd användare"}
              </span>
              {typBadge(k.typ)}
              <span className="ml-auto text-xs text-muted-foreground">
                {new Date(k.created_at).toLocaleString("sv-SE", { dateStyle: "short", timeStyle: "short" })}
              </span>
            </div>
            <p className="font-serif text-sm whitespace-pre-wrap">{k.meddelande}</p>
          </div>
        ))}
        <div className="border-t border-border pt-3">
          <RichText rows={2} value={text} onChange={(e) => setText(e.target.value)}
            placeholder="Skriv ett meddelande, en fråga eller be om omformulering…" />
          <div className="mt-2 flex justify-end">
            <Button size="sm" onClick={send} disabled={busy || !text.trim()}>
              <Send className="mr-1.5 h-4 w-4" />Skicka
            </Button>
          </div>
        </div>
      </SectionBody>
    </SectionShell>
  );
}

