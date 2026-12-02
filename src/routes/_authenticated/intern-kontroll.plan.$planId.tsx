import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { usePermissions } from "@/hooks/use-permissions";
import { useEnhetsvy } from "@/hooks/use-enhetsvy";
import { supabase } from "@/integrations/supabase/client";
import { fetchOrganisationsenheter } from "@/lib/data";
import {
  fetchPlan,
  fetchRisker,
  fetchKontrollmomentForPlan,
  fetchAtgarderForPlan,
  rikstniva,
  PLAN_STATUS_LABEL,
  RISK_NIVA_FARG,
  RISK_NIVA_LABEL,
  type InternkontrollplanStatus,
  type RiskNiva,
} from "@/lib/internkontroll";
import { Riskmatris } from "@/components/riskmatris";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RichText } from "@/components/rik-text";
import { Label } from "@/components/ui/label";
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
import { ArrowLeft, Trash2, Gavel, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/_authenticated/intern-kontroll/plan/$planId")({
  head: () => ({ meta: [
    { title: "Internkontrollplan | Rodret Organisationen" },
    { name: "description", content: "Planens risker, kontroller och åtgärder i Rodret." },
    { property: "og:title", content: "Internkontrollplan | Rodret Organisationen" },
    { property: "og:description", content: "Planens risker, kontroller och åtgärder i Rodret." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: PlanDetaljPage,
});

function PlanDetaljPage() {
  const { planId } = Route.useParams();
  const perm = usePermissions();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const plan = useQuery({ queryKey: ["ik-plan", planId], queryFn: () => fetchPlan(planId) });
  const matcharEnhetsvy = useEnhetsvy(plan.data?.enhet_id, "/intern-kontroll/planer");
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const risker = useQuery({ queryKey: ["ik-risker", planId], queryFn: () => fetchRisker(planId) });
  const km = useQuery({
    queryKey: ["ik-km-plan", planId],
    queryFn: () => fetchKontrollmomentForPlan(planId),
  });
  const atg = useQuery({
    queryKey: ["ik-atg-plan", planId],
    queryFn: () => fetchAtgarderForPlan(planId),
  });

  if (plan.isLoading || (plan.data && !matcharEnhetsvy)) return <div className="text-sm text-muted-foreground">Laddar…</div>;
  if (!plan.data)
    return <div className="text-sm text-muted-foreground">Planen kunde inte hittas.</div>;

  const p = plan.data;
  const enhet = (orgs.data ?? []).find((o) => o.id === p.enhet_id);
  const risklista = risker.data ?? [];

  const nivaRakning: Record<RiskNiva, number> = { lag: 0, medium: 0, hog: 0, kritisk: 0 };
  for (const r of risklista) {
    const n = rikstniva(r.sannolikhet, r.konsekvens);
    if (n) nivaRakning[n]++;
  }

  const refresh = () => qc.invalidateQueries({ queryKey: ["ik-plan", planId] });

  const uppdateraStatus = async (ny: InternkontrollplanStatus, kommentar?: string) => {
    const payload: {
      status: InternkontrollplanStatus;
      beslutad_at?: string;
      beslutad_av?: string | null;
      beslutskommentar?: string;
    } = { status: ny };
    if (ny === "beslutad") {
      payload.beslutad_at = new Date().toISOString();
      const { data: u } = await supabase.auth.getUser();
      payload.beslutad_av = u.user?.id ?? null;
      if (kommentar) payload.beslutskommentar = kommentar;
    }
    const { error } = await supabase.from("internkontrollplan").update(payload).eq("id", planId);
    if (error) return toast.error(error.message);
    toast.success("Status uppdaterad");
    refresh();
  };

  const taBort = async () => {
    const { error } = await supabase.from("internkontrollplan").delete().eq("id", planId);
    if (error) return toast.error(error.message);
    toast.success("Planen togs bort");
    navigate({ to: "/intern-kontroll/planer" });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/intern-kontroll/planer"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-brand-red"
        >
          <ArrowLeft className="h-4 w-4" /> Tillbaka till planer
        </Link>
        <div className="flex items-center gap-2">
          {p.status === "utkast" && perm.isGranskare && (
            <BeslutaDialog onBesluta={(k) => uppdateraStatus("beslutad", k)} />
          )}
          {p.status === "beslutad" && (
            <Button size="sm" variant="outline" onClick={() => uppdateraStatus("aktiv")}>
              Aktivera plan
            </Button>
          )}
          {p.status === "aktiv" && (
            <Button size="sm" variant="outline" onClick={() => uppdateraStatus("avslutad")}>
              Avsluta plan
            </Button>
          )}
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="sm">
                <Trash2 className="h-4 w-4 text-muted-foreground" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Ta bort planen?</AlertDialogTitle>
                <AlertDialogDescription>
                  Alla risker, kontrollmoment, utföranden och åtgärder som hör till planen tas också
                  bort.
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
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs uppercase text-muted-foreground">{enhet?.namn ?? "—"}</div>
              <CardTitle className="mt-1 text-2xl">{p.titel}</CardTitle>
              <div className="mt-1 text-sm text-muted-foreground">År {p.ar}</div>
            </div>
            <div className="text-right">
              <div className="rounded bg-muted px-3 py-1 text-sm font-semibold">
                {PLAN_STATUS_LABEL[p.status]}
              </div>
              {p.beslutad_at && (
                <div className="mt-1 text-xs text-muted-foreground">
                  Beslutad {new Date(p.beslutad_at).toLocaleDateString("sv-SE")}
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {p.beslutskommentar && (
            <div className="mb-4 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
              <div className="mb-1 flex items-center gap-1 font-semibold">
                <Gavel className="h-3.5 w-3.5" /> Beslutskommentar
              </div>
              {p.beslutskommentar}
            </div>
          )}
          <div className="grid gap-3 md:grid-cols-4">
            <Stat label="Risker" value={risklista.length} />
            <Stat label="Kontrollmoment" value={(km.data ?? []).length} />
            <Stat label="Åtgärder" value={(atg.data ?? []).length} />
            <Stat label="Kritiska risker" value={nivaRakning.kritisk} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Riskmatris</CardTitle>
        </CardHeader>
        <CardContent>
          {risklista.length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Inga risker registrerade på planen.
            </div>
          ) : (
            <Riskmatris risker={risklista} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Alla risker</CardTitle>
        </CardHeader>
        <CardContent>
          {risklista.length === 0 ? (
            <div className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Inga risker.
            </div>
          ) : (
            <div className="space-y-2">
              {risklista.map((r) => {
                const niva = rikstniva(r.sannolikhet, r.konsekvens);
                return (
                  <Link
                    key={r.id}
                    to="/intern-kontroll/risk/$riskId"
                    params={{ riskId: r.id }}
                    className="flex items-center gap-3 rounded-md border border-border bg-card p-3 hover:border-brand-red/40"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{r.titel}</div>
                      {r.riskomrade && (
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {r.riskomrade}
                          {r.delomrade ? ` · ${r.delomrade}` : ""}
                        </div>
                      )}
                    </div>
                    {niva && (
                      <span
                        className="shrink-0 rounded px-2 py-0.5 text-xs font-bold text-white"
                        style={{ background: RISK_NIVA_FARG[niva] }}
                        title={RISK_NIVA_LABEL[niva]}
                      >
                        {(r.sannolikhet ?? 0) * (r.konsekvens ?? 0)}
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-border p-3">
      <div className="text-xs uppercase text-muted-foreground">{label}</div>
      <div className="font-sans text-2xl font-extrabold">{value}</div>
    </div>
  );
}

function BeslutaDialog({ onBesluta }: { onBesluta: (kommentar: string) => void }) {
  const [open, setOpen] = useState(false);
  const [kommentar, setKommentar] = useState("");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Gavel className="mr-1 h-3.5 w-3.5" /> Besluta plan
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Besluta internkontrollplan</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Bekräfta att planen är beslutad (motsvarar steg 5 i årscykeln — Internkontrollplan
            beslutas).
          </p>
          <div>
            <Label>Beslutskommentar (valfritt)</Label>
            <RichText rows={3} value={kommentar} onChange={(e) => setKommentar(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Avbryt
          </Button>
          <Button
            onClick={() => {
              onBesluta(kommentar.trim());
              setOpen(false);
            }}
          >
            Besluta
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
