import { SANNOLIKHET_SKALA, KONSEKVENS_SKALA } from "@/lib/internkontroll";
import { ArSelectItems } from "@/components/ar-select-items";
import { useValtAr } from "@/lib/verksamhetsar";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useEnhetsvy } from "@/hooks/use-enhetsvy";
import { usePermissions } from "@/hooks/use-permissions";
import { supabase } from "@/integrations/supabase/client";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { RISKOMRADEN, delomradenFor } from "@/lib/riskomraden";
import { cn } from "@/lib/utils";
import { rikTextTillPlain } from "@/lib/rik-text";
import { AnsvarigPicker } from "@/components/ansvarig-picker";
import { RiskMalKoppling } from "@/components/risk-malkoppling";
import { RiskEnhetshantering } from "@/components/risk-enhetshantering";
import {
  fetchOrganisationsenheter,
  fetchProfiler,
  type Profil,
} from "@/lib/data";
import {
  fetchRisk,
  skapaEllerHamtaPlan,
  fetchPlan,
  fetchKontrollmoment,
  fetchAtgarder,
  fetchUtforanden,
  rikstniva,
  RISK_NIVA_LABEL,
  RISK_NIVA_FARG,
  RISK_STATUS_LABEL,
  FREKVENS_LABEL,
  FREKVENS_BESKRIVNING,
  KM_STATUS_LABEL,
  ATGARD_STATUS_LABEL,
  ATGARD_URSPRUNG_LABEL,
  ATGARD_PRIORITET_LABEL,
  ATGARD_PRIORITET_STIL,
  skapaAtgard,
  type Kontrollmoment,
  type KontrollmomentFrekvens,
  type KontrollmomentStatus,
  type RiskStatus,
  type RiskAtgardStatus,
  type AtgardPrioritet,

  IKP_STATUS_LABEL,
} from "@/lib/internkontroll";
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
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  ArrowLeft,
  Plus,
  ShieldCheck,
  ListChecks,
  ClipboardCheck,
  Trash2,
  AlertCircle,
  Pencil,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/intern-kontroll/risk/$riskId")({
  head: () => ({ meta: [
    { title: "Riskdetaljer | Rodret Organisationen" },
    { name: "description", content: "Bedöm och följ upp risker, kontrollmoment och åtgärder i Rodret." },
    { property: "og:title", content: "Riskdetaljer | Rodret Organisationen" },
    { property: "og:description", content: "Bedöm och följ upp risker, kontrollmoment och åtgärder i Rodret." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: RiskDetaljPage,
});

function RiskDetaljPage() {
  const { riskId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const perm = usePermissions();

  const risk = useQuery({ queryKey: ["ik-risk", riskId], queryFn: () => fetchRisk(riskId) });
  const plan = useQuery({
    queryKey: ["ik-plan", risk.data?.plan_id],
    queryFn: () => (risk.data ? fetchPlan(risk.data.plan_id) : Promise.resolve(null)),
    enabled: !!risk.data?.plan_id,
  });
  const matcharEnhetsvy = useEnhetsvy(plan.data?.enhet_id, "/intern-kontroll/riskanalys");
  const kanRedigera = matcharEnhetsvy && (perm.arIkAnsvarig || perm.kanInternkontroll(plan.data?.enhet_id));
  const km = useQuery({ queryKey: ["ik-km", riskId], queryFn: () => fetchKontrollmoment(riskId) });
  const atg = useQuery({ queryKey: ["ik-atg", riskId], queryFn: () => fetchAtgarder(riskId) });
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });


  if (risk.isLoading || (risk.data && !matcharEnhetsvy)) return <div className="text-sm text-muted-foreground">Laddar…</div>;
  if (!risk.data)
    return <div className="text-sm text-muted-foreground">Risken kunde inte hittas.</div>;

  const r = risk.data;
  const niva = rikstniva(r.sannolikhet, r.konsekvens);
  const varde = (r.sannolikhet ?? 0) * (r.konsekvens ?? 0);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["ik-risk", riskId] });
    qc.invalidateQueries({ queryKey: ["ik-km", riskId] });
    qc.invalidateQueries({ queryKey: ["ik-atg", riskId] });
  };

  const uppdateraStatus = async (ny: RiskStatus) => {
    if (!kanRedigera) return;
    const { error } = await supabase.from("risk").update({ status: ny }).eq("id", riskId);
    if (error) return toast.error(error.message);
    toast.success("Status uppdaterad");
    refresh();
  };

  const taBort = async () => {
    if (!kanRedigera) return;
    const { error } = await supabase.from("risk").delete().eq("id", riskId);
    if (error) return toast.error(error.message);
    toast.success("Risken togs bort");
    navigate({ to: "/intern-kontroll/riskanalys" });
  };

  return (
    <div className="space-y-6" data-riskdetalj>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/intern-kontroll/riskanalys"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-brand-red"
        >
          <ArrowLeft className="h-4 w-4" /> Tillbaka till riskanalys
        </Link>
        {kanRedigera && <div className="flex flex-wrap items-center gap-2">
          <Select value={r.status} onValueChange={(v) => uppdateraStatus(v as RiskStatus)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(RISK_STATUS_LABEL) as RiskStatus[]).map((s) => (
                <SelectItem key={s} value={s}>
                  {RISK_STATUS_LABEL[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <EditRiskDialog riskId={riskId} onDone={refresh} />
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Ta bort risken" title="Ta bort risken">
                <Trash2 className="h-4 w-4 text-muted-foreground" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Ta bort risken?</AlertDialogTitle>
                <AlertDialogDescription>
                  Alla kontrollmoment, utföranden och åtgärder som hör till risken tas också bort.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Avbryt</AlertDialogCancel>
                <AlertDialogAction className="bg-brand-red hover:bg-brand-red/90" onClick={taBort}>
                  Ta bort
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>}
      </div>

      {/* Hero */}
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {r.riskomrade && <span>{r.riskomrade}</span>}
                {r.delomrade && (
                  <>
                    <span>·</span>
                    <span>{r.delomrade}</span>
                  </>
                )}
              </div>
              {r.fran_risk_id && <span className="mt-2 inline-block rounded-full bg-org-yellow/30 px-2 py-0.5 text-xs font-semibold">Från förra årets plan</span>}
              <CardTitle className="mt-2 break-words text-2xl">{r.titel}</CardTitle>
              {r.beskrivning && (
                <p className="mt-3 max-w-prose break-words font-anvandartext text-lg leading-relaxed text-foreground">{rikTextTillPlain(r.beskrivning)}</p>
              )}
            </div>
            {niva && (
              <div
                className={cn("flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-md text-primary-foreground", niva === "lag" ? "bg-brand-green" : niva === "medium" ? "bg-org-yellow text-brand-ink" : niva === "hog" ? "bg-brand-red" : "bg-brand-burgundy")}
              >
                <div className="text-3xl font-extrabold leading-none">{varde}</div>
                <div className="mt-1 text-xs font-semibold">
                  {RISK_NIVA_LABEL[niva]}
                </div>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="mx-6 mb-6 grid gap-5 border-t border-border px-0 pt-5 pb-0 md:grid-cols-3">
          <div>
            <div className="text-xs uppercase text-muted-foreground">Sannolikhet</div>
            <div className="text-lg font-bold">{r.sannolikhet ?? "—"}</div>
          </div>
          <div>
            <div className="text-xs uppercase text-muted-foreground">Konsekvens</div>
            <div className="text-lg font-bold">{r.konsekvens ?? "—"}</div>
          </div>
          <div>
            <div className="text-xs uppercase text-muted-foreground">Enhetens riskunderlag</div>
            {plan.data ? (
              <Link
                to="/intern-kontroll/plan/$planId"
                params={{ planId: plan.data.id }}
                className="text-sm text-brand-red hover:underline"
              >
                {r.ikp_status === "i_planen" ? plan.data.titel : "Enhetens riskunderlag"} ({plan.data.ar})
              </Link>
            ) : (
              <div className="text-sm text-muted-foreground">—</div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Kontrollmoment */}
      <div className="divide-y divide-border border-y border-border bg-card px-5 sm:px-8">
        <RiskEnhetshantering risk={r} riskagare={(profiler.data ?? []).find((p) => p.id === r.agare)?.namn || "Ingen riskägare vald"} kanRedigera={kanRedigera} />
        {plan.data && <RiskMalKoppling riskId={riskId} enhetId={plan.data.enhet_id} ar={plan.data.ar} kanRedigera={kanRedigera} />}
      </div>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-brand-red" /> {r.ikp_status === "i_planen" ? "Kontrollmoment för risken i planen" : "Kontrollmoment i enheten"}
          </CardTitle>
          {kanRedigera && <NyKontrollmomentDialog riskId={riskId} onDone={refresh} />}
        </CardHeader>
        <CardContent>
          {(km.data ?? []).length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
              Inga kontrollmoment ännu. Risken kan hanteras i enheten utan att ingå i internkontrollplanen.
            </div>
          ) : (
            <div className="space-y-2">
              {(km.data ?? []).map((k) => (
                <KontrollmomentKort key={k.id} km={k} onDone={refresh} kanRedigera={kanRedigera} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Åtgärder */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <ListChecks className="h-4 w-4 text-brand-red" /> Åtgärder
          </CardTitle>
          {kanRedigera && <NyAtgardDialog
            riskId={riskId}
            kontrollmoment={km.data ?? []}
            profiler={profiler.data ?? []}
            onDone={refresh}
          />}
        </CardHeader>
        <CardContent>
          {(atg.data ?? []).length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
              Inga åtgärder.
            </div>
          ) : (
            <div className="space-y-2">
              {(atg.data ?? []).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center gap-3 rounded-md border border-border bg-card p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{a.namn}</span>
                      <span
                        className={cn(
                          "rounded border px-1.5 py-0.5 text-[10px] font-semibold",
                          a.ursprung === "avvikelse"
                            ? "border-red-200 bg-red-50 text-red-700"
                            : "border-border bg-muted text-muted-foreground",
                        )}
                      >
                        {ATGARD_URSPRUNG_LABEL[a.ursprung] ?? "Riskåtgärd"}
                      </span>
                      <span
                        className={cn(
                          "rounded border px-1.5 py-0.5 text-[10px] font-semibold",
                          ATGARD_PRIORITET_STIL[a.prioritet] ?? ATGARD_PRIORITET_STIL[2],
                        )}
                      >
                        Prio: {ATGARD_PRIORITET_LABEL[a.prioritet] ?? "Normal"}
                      </span>
                    </div>
                    {a.beskrivning && (
                      <div className="mt-0.5 text-xs text-muted-foreground">{rikTextTillPlain(a.beskrivning)}</div>
                    )}
                    <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                      {a.kontrollmoment_id && (
                        <span>
                          Kontroll:{" "}
                          {(km.data ?? []).find((k) => k.id === a.kontrollmoment_id)?.namn ??
                            "—"}
                        </span>
                      )}
                      {a.ansvarig && (
                        <span>
                          Ansvarig:{" "}
                          {(profiler.data ?? []).find((p) => p.id === a.ansvarig)?.namn ?? "—"}
                        </span>
                      )}
                      {a.deadline && <span>Klar senast: {a.deadline}</span>}
                    </div>
                  </div>

                  <Select
                    disabled={!kanRedigera}
                    value={a.status}
                    onValueChange={async (v) => {
                      const ny = v as RiskAtgardStatus;
                      const payload: { status: RiskAtgardStatus; klar_at: string | null } = {
                        status: ny,
                        klar_at: ny === "klar" ? (a.klar_at ?? new Date().toISOString()) : null,
                      };
                      const { error } = await supabase
                        .from("risk_atgard")
                        .update(payload)
                        .eq("id", a.id);
                      if (error) return toast.error(error.message);
                      refresh();
                    }}
                  >
                    <SelectTrigger className="w-[130px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(ATGARD_STATUS_LABEL) as RiskAtgardStatus[]).map((s) => (
                        <SelectItem key={s} value={s}>
                          {ATGARD_STATUS_LABEL[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function KontrollmomentKort({ km, onDone, kanRedigera }: { km: Kontrollmoment; onDone: () => void; kanRedigera: boolean }) {
  const utf = useQuery({ queryKey: ["ik-utf", km.id], queryFn: () => fetchUtforanden(km.id) });
  const [oppen, setOppen] = useState(false);

  return (
    <div className="rounded-md border border-border bg-card">
      <div className="flex items-start gap-3 p-3">
        <button
          type="button"
          onClick={() => setOppen((o) => !o)}
          className="flex min-w-0 flex-1 items-start gap-3 text-left"
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-red" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">{km.namn}</div>
            <div className="mt-0.5 flex flex-wrap gap-1.5 text-xs text-muted-foreground">
              <span className="rounded bg-muted px-1.5 py-0.5">{FREKVENS_LABEL[km.frekvens]}</span>
              <span className="rounded bg-muted px-1.5 py-0.5">{KM_STATUS_LABEL[km.status]}</span>
              {km.nasta_deadline && <span>Nästa: {km.nasta_deadline}</span>}
              <span>
                · {(utf.data ?? []).length} utförande{(utf.data ?? []).length === 1 ? "" : "n"}
              </span>
            </div>
          </div>
        </button>
        <div className="flex shrink-0 items-center gap-1">
          {kanRedigera && <Button asChild variant="outline" size="sm">
            <Link
              to="/intern-kontroll/kontroll/$kmId"
              params={{ kmId: km.id }}
              search={{ redigera: true }}
            >
              <Pencil className="mr-1 h-3.5 w-3.5" /> Redigera
            </Link>
          </Button>}
          <Button asChild variant="ghost" size="sm">
            <Link to="/intern-kontroll/kontroll/$kmId" params={{ kmId: km.id }}>
              Öppna
            </Link>
          </Button>
          {kanRedigera && <LoggaUtforandeDialog kmId={km.id} onDone={onDone} />}
        </div>
      </div>

      {oppen && (
        <div className="border-t border-border p-3">
          {km.beskrivning && (
            <div className="mb-3 font-serif text-sm text-muted-foreground">{rikTextTillPlain(km.beskrivning)}</div>
          )}
          {(utf.data ?? []).length === 0 ? (
            <div className="text-xs text-muted-foreground">Inga utföranden registrerade.</div>
          ) : (
            <div className="space-y-1.5">
              {(utf.data ?? []).map((u) => (
                <div
                  key={u.id}
                  className="flex items-start gap-2 rounded border border-border/70 p-2 text-xs"
                >
                  <ClipboardCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-red" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold">{u.utford_datum}</span>
                      {u.avvikelse && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-orange-800">
                          <AlertCircle className="h-3 w-3" /> Avvikelse
                        </span>
                      )}
                    </div>
                    {u.kommentar && <div className="text-muted-foreground">{rikTextTillPlain(u.kommentar)}</div>}
                    {u.avvikelse && u.avvikelsebeskrivning && (
                      <div className="mt-0.5 rounded bg-orange-50 p-1.5 text-orange-800">
                        {rikTextTillPlain(u.avvikelsebeskrivning)}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function LoggaUtforandeDialog({ kmId, onDone }: { kmId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [datum, setDatum] = useState(new Date().toISOString().slice(0, 10));
  const [kommentar, setKommentar] = useState("");
  const [avvikelse, setAvvikelse] = useState(false);
  const [avvBeskr, setAvvBeskr] = useState("");
  const [sparar, setSparar] = useState(false);
  const qc = useQueryClient();

  const save = async () => {
    setSparar(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await supabase.from("kontrollutforande").insert({
        kontrollmoment_id: kmId,
        utford_datum: datum,
        utford_av: userData.user?.id ?? null,
        kommentar: kommentar.trim() || null,
        avvikelse,
        avvikelsebeskrivning: avvikelse ? avvBeskr.trim() || null : null,
      });
      if (error) throw error;
      toast.success("Utförande loggat");
      setOpen(false);
      setDatum(new Date().toISOString().slice(0, 10));
      setKommentar("");
      setAvvikelse(false);
      setAvvBeskr("");
      qc.invalidateQueries({ queryKey: ["ik-utf", kmId] });
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setSparar(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" onClick={(e) => e.stopPropagation()}>
          <ClipboardCheck className="mr-1 h-3.5 w-3.5" /> Logga
        </Button>
      </DialogTrigger>
      <DialogContent onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Logga kontrollutförande</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Datum</Label>
            <Input type="date" value={datum} onChange={(e) => setDatum(e.target.value)} />
          </div>
          <div>
            <Label>Kommentar</Label>
            <RichText
              rows={3}
              value={kommentar}
              onChange={(e) => setKommentar(e.target.value)}
              placeholder="Vad kontrollerades? Vad var resultatet?"
            />
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={avvikelse}
              onChange={(e) => setAvvikelse(e.target.checked)}
            />
            <span className="text-sm">Avvikelse identifierad</span>
          </label>
          {avvikelse && (
            <div>
              <Label>Avvikelsebeskrivning</Label>
              <RichText rows={2} value={avvBeskr} onChange={(e) => setAvvBeskr(e.target.value)} />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={sparar}>
            Avbryt
          </Button>
          <Button onClick={save} disabled={sparar}>
            Spara
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Visar riskens orsak och konsekvens som stöd när man skapar kontroll eller åtgärd. */
function RiskOrsakRuta({ riskId }: { riskId: string }) {
  const risk = useQuery({ queryKey: ["ik-risk", riskId], queryFn: () => fetchRisk(riskId) });
  const orsak = rikTextTillPlain(risk.data?.orsak).trim();
  const konsekvens = rikTextTillPlain(risk.data?.konsekvens_beskrivning).trim();
  if (!orsak && !konsekvens) return null;
  return (
    <div className="space-y-2 rounded-md border border-border bg-muted/40 p-3 text-sm">
      {orsak && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Orsak – detta ska angripas</p>
          <p className="whitespace-pre-line">{orsak}</p>
        </div>
      )}
      {konsekvens && (
        <div>
          <p className="text-xs font-semibold text-muted-foreground">Konsekvens om det inträffar</p>
          <p className="whitespace-pre-line">{konsekvens}</p>
        </div>
      )}
    </div>
  );
}

function NyKontrollmomentDialog({ riskId, onDone }: { riskId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [namn, setNamn] = useState("");
  const [beskrivning, setBeskrivning] = useState("");
  const [frekvens, setFrekvens] = useState<KontrollmomentFrekvens>("lopande");
  const [status, setStatus] = useState<KontrollmomentStatus>("aktiv");
  const [deadline, setDeadline] = useState("");
  const [sparar, setSparar] = useState(false);
  const riskQ = useQuery({ queryKey: ["ik-risk", riskId], queryFn: () => fetchRisk(riskId) });
  const profilerQ = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const [ansvarig, setAnsvarig] = useState<string | null | undefined>(undefined);
  // Riskägaren är förvald tills användaren väljer någon annan.
  const valdAnsvarig = ansvarig === undefined ? (riskQ.data?.agare ?? null) : ansvarig;
  const ansvarigNamn =
    (profilerQ.data ?? []).find((p) => p.id === valdAnsvarig)?.namn ||
    (profilerQ.data ?? []).find((p) => p.id === valdAnsvarig)?.epost ||
    "";

  const save = async () => {
    if (!namn.trim()) return toast.error("Namn krävs");
    setSparar(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await supabase.from("kontrollmoment").insert({
        risk_id: riskId,
        namn: namn.trim(),
        beskrivning: beskrivning.trim() || null,
        frekvens,
        status,
        nasta_deadline: deadline || null,
        ansvarig: valdAnsvarig,
        skapad_av: userData.user?.id ?? null,
      });
      if (error) throw error;
      toast.success("Kontrollmoment tillagt");
      setOpen(false);
      setNamn("");
      setBeskrivning("");
      setFrekvens("lopande");
      setStatus("aktiv");
      setDeadline("");
      setAnsvarig(undefined);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setSparar(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="mr-1 h-3.5 w-3.5" /> Kontrollmoment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nytt kontrollmoment</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <RiskOrsakRuta riskId={riskId} />
          <div>
            <Label>Namn *</Label>
            <Input value={namn} onChange={(e) => setNamn(e.target.value)} />
          </div>
          <div>
            <Label>Kontrollansvarig</Label>
            <AnsvarigPicker
              value={ansvarigNamn}
              onChange={(n) => { if (!n) setAnsvarig(null); }}
              onChangeId={(id) => setAnsvarig(id)}
              enhetId={null}
              placeholder="Sök och välj kontrollansvarig…"
            />
            <p className="mt-1 text-xs text-muted-foreground">Riskägaren är förvald – byt om någon annan gör kontrollen.</p>
          </div>
          <div>
            <Label>Beskrivning</Label>
            <RichText
              rows={3}
              value={beskrivning}
              onChange={(e) => setBeskrivning(e.target.value)}
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <Label>Frekvens</Label>
              <Select
                value={frekvens}
                onValueChange={(v) => setFrekvens(v as KontrollmomentFrekvens)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(FREKVENS_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      <span className="flex flex-col items-start">
                        <span>{l}</span>
                        <span className="text-xs text-muted-foreground">
                          {FREKVENS_BESKRIVNING[v as KontrollmomentFrekvens]}
                        </span>
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as KontrollmomentStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(KM_STATUS_LABEL).map(([v, l]) => (
                    <SelectItem key={v} value={v}>
                      {l}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Nästa deadline</Label>
            <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={sparar}>
            Avbryt
          </Button>
          <Button onClick={save} disabled={sparar}>
            Spara
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function NyAtgardDialog({
  riskId,
  kontrollmoment,
  profiler,
  onDone,
}: {
  riskId: string;
  kontrollmoment: Kontrollmoment[];
  profiler: Profil[];
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [namn, setNamn] = useState("");
  const [beskrivning, setBeskrivning] = useState("");
  const [deadline, setDeadline] = useState("");
  const [status, setStatus] = useState<RiskAtgardStatus>("planerad");
  const [ansvarig, setAnsvarig] = useState<string>("__ingen");
  const [kmId, setKmId] = useState<string>("__ingen");
  const [prioritet, setPrioritet] = useState<AtgardPrioritet>(2);
  const [sparar, setSparar] = useState(false);

  const save = async () => {
    if (!namn.trim()) return toast.error("Namn krävs");
    setSparar(true);
    try {
      await skapaAtgard({
        risk_id: riskId,
        namn: namn.trim(),
        beskrivning: beskrivning.trim() || null,
        deadline: deadline || null,
        ansvarig: ansvarig === "__ingen" ? null : ansvarig,
        kontrollmoment_id: kmId === "__ingen" ? null : kmId,
        prioritet,
        status,
        ursprung: "riskatgard",
      });
      toast.success("Åtgärd tillagd");
      setOpen(false);
      setNamn("");
      setBeskrivning("");
      setDeadline("");
      setStatus("planerad");
      setAnsvarig("__ingen");
      setKmId("__ingen");
      setPrioritet(2);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setSparar(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="mr-1 h-3.5 w-3.5" /> Åtgärd
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ny åtgärd</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <RiskOrsakRuta riskId={riskId} />
          <div>
            <Label>Namn *</Label>
            <Input value={namn} onChange={(e) => setNamn(e.target.value)} />
          </div>
          <div>
            <Label>Beskrivning</Label>
            <RichText
              rows={3}
              value={beskrivning}
              onChange={(e) => setBeskrivning(e.target.value)}
            />
          </div>
          <div>
            <Label>Kopplat kontrollmoment</Label>
            <Select value={kmId} onValueChange={setKmId}>
              <SelectTrigger>
                <SelectValue placeholder="Ingen – gäller hela risken" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__ingen">Ingen – gäller hela risken</SelectItem>
                {kontrollmoment.map((k) => (
                  <SelectItem key={k.id} value={k.id}>
                    {k.namn}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1 text-xs text-muted-foreground">
              Välj kontrollmoment om åtgärden gäller just den kontrollen, annars lämna tomt.
            </p>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <Label>Ansvarig</Label>
              <Select value={ansvarig} onValueChange={setAnsvarig}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__ingen">Ingen vald</SelectItem>
                  {profiler.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.namn ?? p.epost ?? p.id}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">
                Ansvarig får en notis i verktyget.
              </p>
            </div>
            <div>
              <Label>Prioritet</Label>
              <Select
                value={String(prioritet)}
                onValueChange={(v) => setPrioritet(Number(v) as AtgardPrioritet)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {([1, 2, 3] as AtgardPrioritet[]).map((p) => (
                    <SelectItem key={p} value={String(p)}>
                      {ATGARD_PRIORITET_LABEL[p]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <Label>Klar senast</Label>
              <Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={status} onValueChange={(v) => setStatus(v as RiskAtgardStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(ATGARD_STATUS_LABEL) as RiskAtgardStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {ATGARD_STATUS_LABEL[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={sparar}>
            Avbryt
          </Button>
          <Button onClick={save} disabled={sparar}>
            Spara
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


function EditRiskDialog({ riskId, onDone }: { riskId: string; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const risk = useQuery({
    queryKey: ["ik-risk", riskId],
    queryFn: () => fetchRisk(riskId),
    enabled: open,
  });
  const r = risk.data;

  const orgs = useQuery({
    queryKey: ["organisationsenhet"],
    queryFn: fetchOrganisationsenheter,
    enabled: open,
  });
  const profiler = useQuery<Profil[]>({
    queryKey: ["profiler"],
    queryFn: fetchProfiler,
    enabled: open,
  });

  const [titel, setTitel] = useState("");
  const [beskrivning, setBeskrivning] = useState("");
  const [orsak, setOrsak] = useState("");
  const [konsekvensBeskr, setKonsekvensBeskr] = useState("");
  const [riskomrade, setRiskomrade] = useState("");
  const [egetOmrade, setEgetOmrade] = useState("");
  const [delomrade, setDelomrade] = useState("");
  const [sannolikhet, setSannolikhet] = useState<number | null>(null);
  const [konsekvens, setKonsekvens] = useState<number | null>(null);
  const [status, setStatus] = useState<RiskStatus>("identifierad");
  const [agare, setAgare] = useState<string | null>(null);
  const [ikpStatusText, setIkpStatusText] = useState("");
  const [enhetId, setEnhetId] = useState("");
  const [ar, setAr] = useValtAr();
  const [initialized, setInitialized] = useState(false);
  const [sparar, setSparar] = useState(false);

  const plan = useQuery({
    queryKey: ["ik-plan", r?.plan_id],
    queryFn: () => (r ? fetchPlan(r.plan_id) : Promise.resolve(null)),
    enabled: open && !!r?.plan_id,
  });

  if (open && r && plan.data !== undefined && !initialized) {
    const kandOmrade = RISKOMRADEN.some((o) => o.namn === r.riskomrade);
    setTitel(r.titel);
    setBeskrivning(r.beskrivning ?? "");
    setOrsak(r.orsak ?? "");
    setKonsekvensBeskr(r.konsekvens_beskrivning ?? "");
    setRiskomrade(r.riskomrade ? (kandOmrade ? r.riskomrade : "__eget") : "");
    setEgetOmrade(kandOmrade ? "" : (r.riskomrade ?? ""));
    setDelomrade(r.delomrade ?? "");
    setSannolikhet(r.sannolikhet);
    setKonsekvens(r.konsekvens);
    setStatus(r.status);
    setAgare(r.agare);
    setIkpStatusText(IKP_STATUS_LABEL[r.ikp_status]);
    if (plan.data) {
      setEnhetId(plan.data.enhet_id);
      setAr(plan.data.ar);
    }
    setInitialized(true);
  }

  const slutgiltigtOmrade = riskomrade === "__eget" ? egetOmrade.trim() : riskomrade;
  const forslagDelomraden = delomradenFor(riskomrade);
  const niva = rikstniva(sannolikhet, konsekvens);
  const varde = (sannolikhet ?? 0) * (konsekvens ?? 0);

  const save = async () => {
    if (!titel.trim()) return toast.error("Titel krävs");
    setSparar(true);
    try {
      let planId = r?.plan_id;
      if (enhetId && (plan.data?.enhet_id !== enhetId || plan.data?.ar !== ar)) {
        const nyPlan = await skapaEllerHamtaPlan(enhetId, ar);
        planId = nyPlan.id;
      }
      const { error } = await supabase
        .from("risk")
        .update({
          titel: titel.trim(),
          beskrivning: beskrivning.trim() || null,
          orsak: orsak.trim() || null,
          konsekvens_beskrivning: konsekvensBeskr.trim() || null,
          riskomrade: slutgiltigtOmrade || null,
          delomrade: delomrade.trim() || null,
          sannolikhet,
          konsekvens,
          status,
          agare,
          ...(planId ? { plan_id: planId } : {}),
        })
        .eq("id", riskId);
      if (error) throw error;
      toast.success("Risken uppdaterad");
      setOpen(false);
      setInitialized(false);
      qc.invalidateQueries({ queryKey: ["ik-planer"] });
      qc.invalidateQueries({ queryKey: ["ik-risker"] });
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setSparar(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setInitialized(false);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Pencil className="mr-1.5 h-4 w-4" /> Redigera risk
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Redigera risk</DialogTitle>
        </DialogHeader>

        {!r ? (
          <div className="p-6 text-sm text-muted-foreground">Laddar…</div>
        ) : (
          <div className="space-y-5">
            {/* Placering */}
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Placering
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Enhet</Label>
                  <EnhetTreeSelect
                    enheter={orgs.data ?? []}
                    value={enhetId}
                    onChange={setEnhetId}
                    className="w-full"
                  />
                </div>
                <div>
                  <Label>År</Label>
                  <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <ArSelectItems oppnaAr />
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Riskområde</Label>
                  <Select
                    value={riskomrade || "__none"}
                    onValueChange={(v) => {
                      setRiskomrade(v === "__none" ? "" : v);
                      setDelomrade("");
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Välj riskområde" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">Inget valt</SelectItem>
                      {RISKOMRADEN.map((o) => (
                        <SelectItem key={o.namn} value={o.namn}>
                          {o.namn}
                        </SelectItem>
                      ))}
                      <SelectItem value="__eget">Eget riskområde…</SelectItem>
                    </SelectContent>
                  </Select>
                  {riskomrade === "__eget" && (
                    <Input
                      className="mt-2"
                      value={egetOmrade}
                      onChange={(e) => setEgetOmrade(e.target.value)}
                      placeholder="Eget riskområde"
                    />
                  )}
                </div>
                <div>
                  <Label>Delområde</Label>
                  {forslagDelomraden.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {forslagDelomraden.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDelomrade(d)}
                          className={cn(
                            "rounded-full border px-2.5 py-1 text-xs",
                            d === delomrade
                              ? "border-brand-red bg-brand-red/10 font-semibold text-brand-red"
                              : "border-border text-muted-foreground hover:border-brand-red/40",
                          )}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  )}
                  <Input
                    value={delomrade}
                    onChange={(e) => setDelomrade(e.target.value)}
                    placeholder="Delområde"
                  />
                </div>
              </div>
            </section>

            {/* Risken */}
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Risken
              </h3>
              <div>
                <Label>Titel *</Label>
                <Input value={titel} onChange={(e) => setTitel(e.target.value)} />
              </div>
              <div>
                <Label>Risk- &amp; konsekvensbeskrivning</Label>
                <RichText
                  rows={3}
                  value={beskrivning}
                  onChange={(e) => setBeskrivning(e.target.value)}
                />
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Orsak</Label>
                  <RichText rows={3} value={orsak} onChange={(e) => setOrsak(e.target.value)} />
                </div>
                <div>
                  <Label>Konsekvens</Label>
                  <RichText
                    rows={3}
                    value={konsekvensBeskr}
                    onChange={(e) => setKonsekvensBeskr(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Riskägare</Label>
                  <Select
                    value={agare ?? "__ingen"}
                    onValueChange={(v) => setAgare(v === "__ingen" ? null : v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Välj person" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__ingen">Ingen riskägare vald</SelectItem>
                      {(profiler.data ?? []).map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.namn || p.epost || "Namnlös användare"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Status</Label>
                  <Select value={status} onValueChange={(v) => setStatus(v as RiskStatus)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(RISK_STATUS_LABEL) as RiskStatus[]).map((s) => (
                        <SelectItem key={s} value={s}>
                          {RISK_STATUS_LABEL[s]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </section>

            {/* Värdering */}
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Värdering
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                <div>
                  <Label>Sannolikhet (1–4)</Label>
                  <Select
                    value={sannolikhet ? String(sannolikhet) : "__none"}
                    onValueChange={(v) => setSannolikhet(v === "__none" ? null : Number(v))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Ej bedömd" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">Ej bedömd</SelectItem>
                      {[1, 2, 3, 4].map((n) => (<SelectItem key={n} value={String(n)} title={SANNOLIKHET_SKALA[n].beskrivning}>{n} {SANNOLIKHET_SKALA[n].namn}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Konsekvens (1–4)</Label>
                  <Select
                    value={konsekvens ? String(konsekvens) : "__none"}
                    onValueChange={(v) => setKonsekvens(v === "__none" ? null : Number(v))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Ej bedömd" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none">Ej bedömd</SelectItem>
                      {[1, 2, 3, 4].map((n) => (<SelectItem key={n} value={String(n)} title={KONSEKVENS_SKALA[n].beskrivning}>{n} {KONSEKVENS_SKALA[n].namn}</SelectItem>))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {niva && (
                <div
                  className="flex items-center gap-3 rounded-lg border-l-4 p-3 text-sm"
                  style={{
                    borderLeftColor: RISK_NIVA_FARG[niva],
                    background: `${RISK_NIVA_FARG[niva]}12`,
                  }}
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold text-white"
                    style={{ background: RISK_NIVA_FARG[niva] }}
                  >
                    {varde}
                  </span>
                  <span>
                    <strong>{RISK_NIVA_LABEL[niva]} risk</strong> — {sannolikhet} × {konsekvens} ={" "}
                    {varde}
                  </span>
                </div>
              )}
            </section>

            {/* Koppling */}
            <section className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Koppling &amp; internkontrollplan
              </h3>
              <p className="text-sm text-muted-foreground">Målkopplingar ändras med knappen Ändra koppling på riskens sida. Välj mål för riskens enhet och år.</p>
              <div className="rounded-lg border border-border bg-muted/30 p-3 text-sm">
                <span className="font-semibold">Internkontrollplanen: </span>
                {ikpStatusText}. Internkontrollansvarig avgör vilka risker som tas vidare.
              </div>
            </section>
          </div>
        )}

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={sparar}>
            Avbryt
          </Button>
          <Button onClick={save} disabled={sparar || !r}>
            {sparar ? "Sparar…" : "Spara ändringar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
