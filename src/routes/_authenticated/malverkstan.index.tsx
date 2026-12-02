import { rikTextTillPlain } from "@/lib/rik-text";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { PageHeader, PageContent } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { useAuth } from "@/hooks/use-auth";
import { fetchOrganisationsenheter } from "@/lib/data";
import {
  fetchSessioner,
  fetchForslagRakning,
  SESSION_STATUS_LABEL,
  type PlaneringssessionStatus,
} from "@/lib/malverkstan";
import { NySessionDialog } from "@/components/malverkstan/ny-session-dialog";
import { Hammer, CalendarDays, Building2, Lightbulb, CheckCircle2, ArrowRight, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { useDelomraden } from "@/lib/delomraden";
import { taBortMalverkstad } from "@/lib/malverkstad-borttagning";

export const Route = createFileRoute("/_authenticated/malverkstan/")({
  head: () => ({ meta: [
    { title: "Målverkstaden | Rodret Organisationen" },
    { name: "description", content: "Öppna enhetens gemensamma Målverkstad och bidra till verksamhetsplaneringen." },
    { property: "og:title", content: "Målverkstaden | Rodret Organisationen" },
    { property: "og:description", content: "Öppna enhetens gemensamma Målverkstad och bidra till verksamhetsplaneringen." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: MalverkstanLista,
});

const STATUS_KLASS: Record<PlaneringssessionStatus, string> = {
  forbereds: "border-border bg-muted text-muted-foreground",
  pagaende: "border-brand-red/30 bg-brand-red/10 text-brand-red",
  avslutad: "border-border bg-muted text-foreground",
  overford: "border-status-green/30 bg-status-green-bg text-status-green",
};

const FASER = [
  { nr: 1, titel: "Starta", text: "Ni samlar teamet och lyssnar på podden om affärsplanen och hur ett bra mål formuleras." },
  { nr: 2, titel: "Förstå", text: "Ni beskriver nuläge och önskat läge, ser förflyttningen, väljer affärsmål och lyssnar på hyresgästerna." },
  { nr: 3, titel: "Skapa", text: "Ni formulerar enhetens verksamhetsmål och för över dem till Planera verksamheten." },
];

function MalverkstanLista() {
  const perm = usePermissions();
  const delomraden = useDelomraden();
  const { scope, scopedEnhetIds } = useScope();
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [oppen, setOppen] = useState(false);
  const [attTaBort, setAttTaBort] = useState<{ id: string; titel: string; status: string } | null>(null);
  const [tarBort, setTarBort] = useState(false);

  const taBort = async () => {
    if (!attTaBort || tarBort) return;
    setTarBort(true);
    try {
      await taBortMalverkstad(supabase, attTaBort.id);
      toast.success("Målverkstaden är borttagen.");
      qc.invalidateQueries({ queryKey: ["malverkstan-sessioner"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Målverkstaden kunde inte tas bort.");
    } finally {
      setAttTaBort(null);
      setTarBort(false);
    }
  };

  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const sessioner = useQuery({ queryKey: ["malverkstan-sessioner"], queryFn: fetchSessioner });

  const synliga = useMemo(() => {
    const alla = sessioner.data ?? [];
    if (scope.mode === "org") return alla;
    return alla.filter((s) => scopedEnhetIds.has(s.enhet_id));
  }, [sessioner.data, scope, scopedEnhetIds]);

  const rakning = useQuery({
    queryKey: ["malverkstan-rakning", synliga.map((s) => s.id).join(",")],
    queryFn: () => fetchForslagRakning(synliga.map((s) => s.id)),
    enabled: synliga.length > 0,
  });

  const orgNamn = (id: string) => orgs.data?.find((o) => o.id === id)?.namn ?? "Okänd enhet";
  const kanSkapa = (orgs.data ?? []).some((o) => perm.kanSkapaMalPaEnhet(o.id));

  return (
    <>
      <PageHeader
        eyebrow="Planera din verksamhet"
        title="Målverkstaden"
        description="Här arbetar du och ditt team fram enhetens verksamhetsmål utifrån affärsplanen. När ni är klara överförs de beslutade målen till Planera verksamheten."
        actions={
          kanSkapa && (
            <Button size="sm" onClick={() => setOppen(true)}>
              <Hammer className="mr-1.5 h-4 w-4" />
              Ny målverkstad
            </Button>
          )
        }
      />
      <PageContent>
        {sessioner.isLoading ? (
          <p className="font-serif text-muted-foreground">Hämtar målverkstäder…</p>
        ) : synliga.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-border bg-muted/30 p-8">
            <h2 className="font-sans text-xl font-bold">Ingen målverkstad ännu</h2>
            <p className="mt-2 max-w-2xl font-serif text-muted-foreground">
              En målverkstad är ett stöd för verksamhetsplaneringsdagen. Du och ditt team går
              igenom tre block och landar i enhetens mål för året.
            </p>
            <ol className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {FASER.map((f) => (
                <li key={f.nr} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-red text-xs font-bold text-white">
                      {f.nr}
                    </span>
                    <span className="font-sans font-bold">{f.titel}</span>
                  </div>
                  <p className="mt-1.5 font-serif text-sm text-muted-foreground">{rikTextTillPlain(f.text)}</p>
                </li>
              ))}
            </ol>
            {kanSkapa && (
              <Button className="mt-6" onClick={() => setOppen(true)}>
                <Hammer className="mr-1.5 h-4 w-4" />
                Ny målverkstad
              </Button>
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {synliga.map((s) => {
              const r = rakning.data?.[s.id];
              return (
                <Link key={s.id} to="/malverkstan/$sessionId" params={{ sessionId: s.id }} className="group">
                  <Card className="h-full border-border/70 transition-all hover:-translate-y-0.5 hover:border-brand-red/40 hover:shadow-md">
                    <CardContent className="flex h-full flex-col gap-3 p-5">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="font-sans text-lg font-bold leading-tight">{s.titel}</h2>
                        <span
                          className={cn(
                            "shrink-0 rounded-full border px-2 py-0.5 font-sans text-[11px] font-bold",
                            STATUS_KLASS[s.status],
                          )}
                        >
                          {SESSION_STATUS_LABEL[s.status]}
                        </span>
                      </div>
                      <div className="space-y-1 font-serif text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <Building2 className="h-4 w-4" /> {orgNamn(s.enhet_id)}
                        </div>
                        {s.delomrade_id && <div className="font-sans font-semibold text-brand-teal">{delomraden.data?.find((d) => d.id === s.delomrade_id)?.namn}</div>}
                        <div className="flex items-center gap-2">
                          <CalendarDays className="h-4 w-4" />
                          {s.ar}
                          {s.datum ? ` · ${new Date(s.datum).toLocaleDateString("sv-SE")}` : ""}
                        </div>
                      </div>
                      <div className="mt-auto flex items-center gap-4 border-t border-border pt-3 text-sm">
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          <Lightbulb className="h-4 w-4" /> {r?.antal ?? 0} förslag
                        </span>
                        <span className="flex items-center gap-1.5 text-status-green">
                          <CheckCircle2 className="h-4 w-4" /> {r?.beslutade ?? 0} beslutade
                        </span>
                        <span className="ml-auto flex items-center gap-1">
                          {perm.kanRedigeraMalI(s.enhet_id, s.delomrade_id) && <Button
                            variant="ghost"
                            size="icon"
                            type="button"
                            aria-label={`Ta bort ${s.titel}`}
                            title="Ta bort målverkstaden"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              setAttTaBort({ id: s.id, titel: s.titel, status: s.status });
                            }}
                            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>}
                          <ArrowRight className="h-4 w-4 text-brand-red" />
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}

        <AlertDialog open={!!attTaBort} onOpenChange={(o) => !o && !tarBort && setAttTaBort(null)}>
          <AlertDialogContent>
              <>
                <AlertDialogHeader>
                  <AlertDialogTitle>Ta bort målverkstaden?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Vill du ta bort "{attTaBort?.titel}"? Allt som skrivits i den, förslag, inspel och deltagare -
                    försvinner också. Det går inte att ångra.
                    {attTaBort?.status === "overford" && (
                      <span className="mt-3 block font-semibold text-foreground">
                        De överförda målen ligger kvar i Planera verksamheten, med aktiviteter och nyckeltal.
                        Kopplingen till verkstadens ursprungliga förslag försvinner.
                      </span>
                    )}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={tarBort}>Avbryt</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    disabled={tarBort}
                    onClick={(e) => { e.preventDefault(); void taBort(); }}
                  >
                    {tarBort ? "Tar bort…" : "Ta bort"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </>
          </AlertDialogContent>
        </AlertDialog>
      </PageContent>

      {user && kanSkapa && (
        <NySessionDialog
          open={oppen}
          onOpenChange={setOppen}
          userId={user.id}
          onSkapad={(id) => {
            qc.invalidateQueries({ queryKey: ["malverkstan-sessioner"] });
            navigate({ to: "/malverkstan/$sessionId", params: { sessionId: id } });
          }}
        />
      )}
    </>
  );
}
