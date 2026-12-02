import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PageHeader, PageContent } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader,
  AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import {
  Info, Lock, Unlock, CalendarClock, Target, ShieldCheck, ClipboardCheck,
  ArrowRight, CheckCircle2, AlertTriangle, Loader2,
} from "lucide-react";
import { usePermissions } from "@/hooks/use-permissions";
import { fetchOrganisationsenheter, fetchAffarsplansmal } from "@/lib/data";
import {
  useVerksamhetsar, AR_STATUS_LABEL, AR_STATUS_BESKRIVNING, AR_STATUS_STIL,
  type ArStatus,
} from "@/lib/verksamhetsar";
import {
  arsskifteForkontroll, oppnaVerksamhetsar, stangVerksamhetsar,
  kopieraAffarsplanStruktur, hamtaOverforingskandidater, overforVerksamhetsmal,
  hamtaIkKandidater, overforInternkontroll, kopieraDeadlines,
} from "@/lib/arsskifte.functions";

export const Route = createFileRoute("/_authenticated/administration/arsskifte")({
  component: ArsskiftePage,
  head: () => ({
    meta: [
      { title: "Årsskifte – stäng året och öppna nästa | Rodret" },
      {
        name: "description",
        content:
          "Stäng ett verksamhetsår, arkivera det och öppna nästa år med ny affärsplan, överförda mål och internkontroll.",
      },
      { property: "og:title", content: "Årsskifte – stäng året och öppna nästa" },
      {
        property: "og:description",
        content: "Guide för att stänga ett verksamhetsår och öppna nästa i Rodret.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ArsskiftePage() {
  const perm = usePermissions();

  if (perm.loading) {
    return <PageContent><p className="text-muted-foreground">Läser in…</p></PageContent>;
  }
  if (!perm.isAdmin) {
    return (
      <>
        <PageHeader eyebrow="Administration" title="Endast för administratörer" />
        <PageContent>
          <Card className="max-w-xl border-border/70">
            <CardContent className="flex items-start gap-3 p-6">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-red" />
              <p className="font-serif text-sm text-muted-foreground">
                Årsskiftet stänger och öppnar hela verksamhetsår. Bara administratörer kan göra det.
              </p>
            </CardContent>
          </Card>
        </PageContent>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Årsskifte"
        description="Stäng året som varit, öppna nästa år och för över det som ska leva vidare."
      />
      <PageContent>
        <Guiden />
      </PageContent>
    </>
  );
}

/* ------------------------------------------------------------------ */

function Guiden() {
  const qc = useQueryClient();
  const arQ = useVerksamhetsar();
  const arListan = arQ.data ?? [];

  // Utgå från det senaste år som finns i Rodret, inte kalenderåret.
  const senaste = arListan.length ? Math.max(...arListan.map((v) => v.ar)) : new Date().getFullYear();
  const [franAr, setFranAr] = useState<number>(senaste);
  const [tillAr, setTillAr] = useState<number>(senaste + 1);
  const [satt, setSatt] = useState(false);
  if (!satt && arListan.length) {
    setSatt(true);
    setFranAr(senaste);
    setTillAr(senaste + 1);
  }

  const alla = useMemo(() => {
    const set = new Set<number>(arListan.map((v) => v.ar));
    set.add(senaste + 1);
    return [...set].sort((a, b) => a - b);
  }, [arListan, senaste]);

  const uppdatera = () => {
    qc.invalidateQueries({ queryKey: ["verksamhetsar"] });
    qc.invalidateQueries({ queryKey: ["arsskifte"] });
  };

  return (
    <div className="space-y-6">
      <ArsoversiktKort />

      <Card className="border-border/70">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Vilket årsskifte gör du?</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap items-end gap-4">
          <div>
            <Label className="text-xs text-muted-foreground">Året som avslutas</Label>
            <Select value={String(franAr)} onValueChange={(v) => setFranAr(Number(v))}>
              <SelectTrigger className="mt-1 w-[140px] bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>
                {alla.map((y) => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <ArrowRight className="mb-3 h-5 w-5 text-muted-foreground" />
          <div>
            <Label className="text-xs text-muted-foreground">Året som öppnas</Label>
            <Select value={String(tillAr)} onValueChange={(v) => setTillAr(Number(v))}>
              <SelectTrigger className="mt-1 w-[140px] bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>
                {alla.map((y) => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Steg nr={1} ikon={ClipboardCheck} titel={`Kontroll före stängning av ${franAr}`}>
        <Forkontrollen ar={franAr} />
      </Steg>

      <Steg nr={2} ikon={Target} titel={`Öppna ${tillAr} och lägg grunden i affärsplanen`}>
        <OppnaAret tillAr={tillAr} franAr={franAr} onDone={uppdatera} />
      </Steg>

      <Steg nr={3} ikon={ArrowRight} titel="För över verksamhetsmål">
        <MalOverforing franAr={franAr} tillAr={tillAr} onDone={uppdatera} />
      </Steg>

      <Steg nr={4} ikon={ShieldCheck} titel="För över internkontrollen">
        <IkOverforing franAr={franAr} tillAr={tillAr} onDone={uppdatera} />
      </Steg>

      <Steg nr={5} ikon={CalendarClock} titel={`Deadlines för ${tillAr}`}>
        <DeadlineSteg franAr={franAr} tillAr={tillAr} />
      </Steg>

      <Steg nr={6} ikon={Lock} titel={`Stäng ${franAr}`}>
        <StangSteg ar={franAr} onDone={uppdatera} />
      </Steg>
    </div>
  );
}

function Steg({
  nr, ikon: Ikon, titel, children,
}: {
  nr: number;
  ikon: React.ComponentType<{ className?: string }>;
  titel: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="border-border/70">
      <CardHeader className="flex-row items-center gap-3 space-y-0 pb-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-green/20 to-brand-teal/15 text-sm font-bold">
          {nr}
        </div>
        <CardTitle className="flex items-center gap-2 text-base">
          <Ikon className="h-4 w-4 text-muted-foreground" />
          {titel}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */

function ArsoversiktKort() {
  const q = useVerksamhetsar();
  const ar = q.data ?? [];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {ar.map((v) => (
        <div
          key={v.ar}
          className={"rounded-lg border p-4 " + AR_STATUS_STIL[v.status as ArStatus]}
        >
          <div className="flex items-center justify-between">
            <span className="font-sans text-2xl font-bold">{v.ar}</span>
            {v.status === "stangt" ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
          </div>
          <div className="mt-1 text-sm font-medium">{AR_STATUS_LABEL[v.status as ArStatus]}</div>
          <p className="mt-1 text-xs opacity-80">{AR_STATUS_BESKRIVNING[v.status as ArStatus]}</p>
        </div>
      ))}
      {ar.length === 0 && (
        <p className="text-sm text-muted-foreground">Inga år registrerade ännu.</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function Forkontrollen({ ar }: { ar: number }) {
  const fn = useServerFn(arsskifteForkontroll);
  const q = useQuery({
    queryKey: ["arsskifte", "forkontroll", ar],
    queryFn: () => fn({ data: { ar } }),
  });

  if (q.isLoading) {
    return <p className="text-sm text-muted-foreground"><Loader2 className="mr-1 inline h-4 w-4 animate-spin" />Räknar…</p>;
  }
  if (q.error || !q.data) {
    return <p className="text-sm text-brand-red">Kunde inte hämta underlaget.</p>;
  }
  const d = q.data;

  const rader: { text: string; antal: number; varning: boolean }[] = [
    { text: "verksamhetsmål totalt", antal: d.malTotalt, varning: false },
    { text: "mål ligger kvar som utkast", antal: d.malUtkast, varning: d.malUtkast > 0 },
    {
      text: "mål saknar bokslutskommentar",
      antal: d.malUtanBokslutskommentar,
      varning: d.malUtanBokslutskommentar > 0,
    },
    {
      text: "enheter har skickat in bokslutet",
      antal: d.enheterInskickadeBokslut,
      varning: d.enheterInskickadeBokslut < d.enheterMedMal,
    },
    {
      text: "kontrollmoment saknar genomförande",
      antal: d.kontrollmomentUtanGenomforande,
      varning: d.kontrollmomentUtanGenomforande > 0,
    },
    {
      text: "avvikelser saknar åtgärd",
      antal: d.avvikelserUtanAtgard,
      varning: d.avvikelserUtanAtgard > 0,
    },
    { text: "åtgärder är fortfarande öppna", antal: d.oppnaAtgarder, varning: d.oppnaAtgarder > 0 },
  ];

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        Du kan stänga året ändå — men så här ser det ut just nu.
      </p>
      <ul className="divide-y divide-border rounded-md border border-border">
        {rader.map((r) => (
          <li key={r.text} className="flex items-center gap-3 px-4 py-2 text-sm">
            {r.varning ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-brand-red" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-brand-green" />
            )}
            <span className="font-sans font-bold tabular-nums">{r.antal}</span>
            <span className="text-muted-foreground">{r.text}</span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">
        Vill du frysa året som dokument? Skapa årsrapporterna i rapportmodulen och spara ner dem i
        arkivet innan du stänger.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function OppnaAret({
  tillAr, franAr, onDone,
}: { tillAr: number; franAr: number; onDone: () => void }) {
  const oppna = useServerFn(oppnaVerksamhetsar);
  const kopiera = useServerFn(kopieraAffarsplanStruktur);
  const [busy, setBusy] = useState<string | null>(null);
  const arQ = useVerksamhetsar();
  const status = arQ.data?.find((v) => v.ar === tillAr)?.status;

  const kor = async (namn: string, fn: () => Promise<unknown>, klart: string) => {
    setBusy(namn);
    try {
      await fn();
      toast.success(klart);
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Något gick fel");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted-foreground">
          {tillAr} har läget:
        </span>
        <Badge variant="outline">
          {status ? AR_STATUS_LABEL[status as ArStatus] : "inte öppnat"}
        </Badge>
        <Button
          size="sm"
          variant={status ? "outline" : "default"}
          disabled={busy !== null}
          onClick={() =>
            kor("planering", () => oppna({ data: { ar: tillAr, status: "planering" } }), `${tillAr} är öppnat för planering`)
          }
        >
          Öppna för planering
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null}
          onClick={() =>
            kor("aktiv", () => oppna({ data: { ar: tillAr, status: "aktiv" } }), `${tillAr} är nu aktivt år`)
          }
        >
          Sätt som aktivt år
        </Button>
      </div>

      <div className="rounded-md border border-border p-4">
        <h4 className="font-sans text-sm font-bold">Målområden och affärsmål för {tillAr}</h4>
        <p className="mt-1 text-sm text-muted-foreground">
          Välj hur strukturen ska skapas. Kopiering hoppar över det som redan finns, så du kan köra
          den flera gånger utan att få dubbletter.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={busy !== null}
            onClick={() =>
              kor("kopiera", async () => {
                const r = await kopiera({ data: { franAr, tillAr } });
                toast.message(`${r.nyaOmraden} målområden och ${r.nyaAffarsmal} affärsmål skapade.`);
              }, "Strukturen är kopierad")
            }
          >
            Kopiera från {franAr}
          </Button>
          <Button size="sm" variant="outline" asChild>
            <a href="/affarsplan/import">Importera ny affärsplan</a>
          </Button>
          <Button size="sm" variant="ghost" asChild>
            <a href="/affarsplan/malomraden">Justera manuellt</a>
          </Button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function MalOverforing({
  franAr, tillAr, onDone,
}: { franAr: number; tillAr: number; onDone: () => void }) {
  const hamta = useServerFn(hamtaOverforingskandidater);
  const overfor = useServerFn(overforVerksamhetsmal);
  const [valda, setValda] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [amVal, setAmVal] = useState<Record<string, string | null>>({});
  const gamlaAm = useQuery({ queryKey: ["affars", franAr], queryFn: () => fetchAffarsplansmal(franAr) });
  const nyaAm = useQuery({ queryKey: ["affars", tillAr], queryFn: () => fetchAffarsplansmal(tillAr) });
  const normT = (t: string) => t.trim().toLowerCase().replace(/\s+/g, " ");
  const forslag = (gammaltId: string | null): string | null => {
    if (!gammaltId) return null;
    const g = (gamlaAm.data ?? []).find((a) => a.id === gammaltId);
    if (!g) return null;
    return (nyaAm.data ?? []).find((a) => normT(a.titel) === normT(g.titel))?.id ?? null;
  };
  const valtAm = (k: { id: string; affarsplansmal_id: string | null }) =>
    k.id in amVal ? amVal[k.id] : forslag(k.affarsplansmal_id);

  const q = useQuery({
    queryKey: ["arsskifte", "malkandidater", franAr, tillAr],
    queryFn: () => hamta({ data: { franAr, tillAr } }),
  });
  const enheterQ = useQuery({ queryKey: ["orgenheter"], queryFn: fetchOrganisationsenheter });
  const enhetNamn = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of enheterQ.data ?? []) m.set(e.id, e.namn);
    return m;
  }, [enheterQ.data]);

  const kandidater = (q.data ?? []).filter((k) => !k.redanOverfort);
  const redan = (q.data ?? []).filter((k) => k.redanOverfort).length;

  const toggle = (id: string) =>
    setValda((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const perEnhet = useMemo(() => {
    const m = new Map<string, typeof kandidater>();
    for (const k of kandidater) {
      const arr = m.get(k.enhet_id) ?? [];
      arr.push(k);
      m.set(k.enhet_id, arr);
    }
    return [...m.entries()];
  }, [kandidater]);

  if (q.isLoading) {
    return <p className="text-sm text-muted-foreground"><Loader2 className="mr-1 inline h-4 w-4 animate-spin" />Läser in mål…</p>;
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Överförda mål skapas som <b>utkast</b> i {tillAr} och behåller kopplingen till {franAr} års
        mål. Mått följer med, aktiviteter nollställs, uppföljningar och kommentarer följer inte med.
        {redan > 0 && ` ${redan} mål är redan överförda och visas inte.`}
      </p>

      {kandidater.length === 0 ? (
        <p className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Inga mål kvar att föra över från {franAr}.
        </p>
      ) : (
        <>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setValda(new Set(kandidater.map((k) => k.id)))}
            >
              Markera alla ({kandidater.length})
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setValda(new Set())}>
              Avmarkera alla
            </Button>
          </div>

          <div className="max-h-[420px] space-y-4 overflow-y-auto rounded-md border border-border p-4">
            {perEnhet.map(([enhetId, lista]) => (
              <div key={enhetId}>
                <h5 className="mb-1 font-sans text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  {enhetNamn.get(enhetId) ?? "Okänd enhet"}
                </h5>
                <ul className="space-y-1">
                  {lista.map((k) => (
                    <li key={k.id} className="flex items-start gap-2 text-sm">
                      <Checkbox
                        checked={valda.has(k.id)}
                        onCheckedChange={() => toggle(k.id)}
                        className="mt-0.5"
                      />
                      <div className="flex-1 text-left">
                        <span className="cursor-pointer" onClick={() => toggle(k.id)}>{k.titel}</span>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {k.antalMatt} mått · {k.antalAktiviteter} aktiviteter
                          {k.avslutad_at ? " · avslutat" : ""}
                        </span>
                        {valda.has(k.id) && k.affarsplansmal_id && (() => {
                          const gammalt = (gamlaAm.data ?? []).find((a) => a.id === k.affarsplansmal_id);
                          const v = valtAm(k);
                          const autoMatch = !(k.id in amVal) && v;
                          return (
                            <span className="mt-1 block text-xs" onClick={(e) => e.stopPropagation()}>
                              <span className="text-muted-foreground">
                                Affärsmål {franAr}: {gammalt?.titel ?? "okänt"}
                              </span>
                              <span className="mt-1 flex items-center gap-2">
                                <span className="shrink-0 text-muted-foreground">Kopplas i {tillAr} till:</span>
                                <select
                                  className="h-8 max-w-[420px] flex-1 rounded-md border border-input bg-card px-2 text-xs"
                                  value={v ?? ""}
                                  onChange={(e) =>
                                    setAmVal((s) => ({ ...s, [k.id]: e.target.value || null }))
                                  }
                                >
                                  <option value="">Ingen koppling (välj senare)</option>
                                  {(nyaAm.data ?? []).map((a) => (
                                    <option key={a.id} value={a.id}>{a.titel}</option>
                                  ))}
                                </select>
                                {autoMatch ? (
                                  <span className="text-muted-foreground">samma formulering</span>
                                ) : !v ? (
                                  <span className="font-semibold text-brand-red">välj affärsmål</span>
                                ) : null}
                              </span>
                            </span>
                          );
                        })()}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <Button
            disabled={valda.size === 0 || busy}
            onClick={async () => {
              setBusy(true);
              try {
                const r = await overfor({
                  data: {
                    franAr,
                    tillAr,
                    malIds: [...valda],
                    amVal: Object.fromEntries(
                      kandidater.filter((k) => valda.has(k.id)).map((k) => [k.id, valtAm(k)]),
                    ),
                  },
                });
                toast.success(
                  `${r.overforda} mål överförda till ${tillAr} (${r.matt} mått, ${r.aktiviteter} aktiviteter).`,
                );
                setValda(new Set());
                q.refetch();
                onDone();
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Något gick fel");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
            För över {valda.size} mål till {tillAr}
          </Button>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function IkOverforing({
  franAr, tillAr, onDone,
}: { franAr: number; tillAr: number; onDone: () => void }) {
  const hamta = useServerFn(hamtaIkKandidater);
  const overfor = useServerFn(overforInternkontroll);
  const [valda, setValda] = useState<Set<string>>(new Set());
  const [medKm, setMedKm] = useState(true);
  const [medAtg, setMedAtg] = useState(true);
  const [busy, setBusy] = useState(false);

  const q = useQuery({
    queryKey: ["arsskifte", "ikkandidater", franAr, tillAr],
    queryFn: () => hamta({ data: { franAr, tillAr } }),
  });
  const enheterQ = useQuery({ queryKey: ["orgenheter"], queryFn: fetchOrganisationsenheter });
  const enhetNamn = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of enheterQ.data ?? []) m.set(e.id, e.namn);
    return m;
  }, [enheterQ.data]);

  const planer = q.data ?? [];

  if (q.isLoading) {
    return <p className="text-sm text-muted-foreground"><Loader2 className="mr-1 inline h-4 w-4 animate-spin" />Läser in planer…</p>;
  }
  if (planer.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Inga internkontrollplaner för {franAr} att föra över.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Nya planer skapas som utkast för {tillAr}. Avslutade risker och pausade kontrollmoment
        följer inte med. Genomföranden och avvikelsehistorik stannar kvar på {franAr}.
      </p>

      <div className="space-y-1 rounded-md border border-border p-4">
        {planer.map((p) => (
          <div key={p.planId} className="flex items-start gap-2 text-sm">
            <Checkbox
              checked={valda.has(p.planId)}
              onCheckedChange={() =>
                setValda((s) => {
                  const n = new Set(s);
                  if (n.has(p.planId)) n.delete(p.planId);
                  else n.add(p.planId);
                  return n;
                })
              }
              className="mt-0.5"
            />
            <div>
              <span className="font-medium">{enhetNamn.get(p.enhetId) ?? p.plantitel}</span>
              <span className="ml-2 text-xs text-muted-foreground">
                {p.antalRisker} risker · {p.antalKontrollmoment} kontrollmoment
                {p.redanOverford ? " · plan finns redan för " + tillAr : ""}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <Checkbox checked={medKm} onCheckedChange={(v) => setMedKm(v === true)} />
          Ta med kontrollmoment
        </label>
        <label className="flex items-center gap-2">
          <Checkbox checked={medAtg} onCheckedChange={(v) => setMedAtg(v === true)} />
          Ta med öppna åtgärder
        </label>
      </div>

      <Button
        disabled={valda.size === 0 || busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await overfor({
              data: {
                franAr,
                tillAr,
                planIds: [...valda],
                taMedKontrollmoment: medKm,
                taMedOppnaAtgarder: medAtg,
              },
            });
            toast.success(
              `${r.planer} planer, ${r.risker} risker, ${r.kontrollmoment} kontrollmoment och ${r.atgarder} åtgärder överförda.`,
            );
            setValda(new Set());
            q.refetch();
            onDone();
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Något gick fel");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
        För över {valda.size} planer
      </Button>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function DeadlineSteg({ franAr, tillAr }: { franAr: number; tillAr: number }) {
  const kopiera = useServerFn(kopieraDeadlines);
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Utan deadlines vet inte verktyget vilken period som är aktuell. Kopiera {franAr} års
        datum framflyttade ett år, eller lägg upp dem manuellt.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const r = await kopiera({ data: { franAr, tillAr } });
              toast.success(`${r.skapade} deadlines skapade för ${tillAr}.`);
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Något gick fel");
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
          Kopiera deadlines från {franAr}
        </Button>
        <Button size="sm" variant="outline" asChild>
          <a href="/administration/deadlines">Hantera deadlines</a>
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function StangSteg({ ar, onDone }: { ar: number; onDone: () => void }) {
  const stang = useServerFn(stangVerksamhetsar);
  const oppna = useServerFn(oppnaVerksamhetsar);
  const arQ = useVerksamhetsar();
  const status = arQ.data?.find((v) => v.ar === ar)?.status;
  const [busy, setBusy] = useState(false);

  if (status === "stangt") {
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2 rounded-md border border-border bg-muted px-4 py-3 text-sm">
          <Lock className="h-4 w-4" />
          {ar} är stängt. Chefer kan inte längre ändra något som hör till året — men du som
          administratör kan fortfarande rätta.
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await oppna({ data: { ar, status: "aktiv" } });
              toast.success(`${ar} är öppnat igen.`);
              onDone();
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Något gick fel");
            } finally {
              setBusy(false);
            }
          }}
        >
          <Unlock className="mr-1.5 h-4 w-4" />
          Öppna {ar} igen
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        När året är stängt kan chefer inte längre skapa eller ändra mål, aktiviteter, mått,
        uppföljningar, ekonomikommentarer, risker, kontroller eller åtgärder för {ar}. Läsning och
        rapportuttag fungerar som vanligt, och du kan öppna året igen.
      </p>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button className="bg-brand-red hover:bg-brand-red/90" disabled={busy}>
            <Lock className="mr-1.5 h-4 w-4" />
            Stäng {ar}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Stänga verksamhetsåret {ar}?</AlertDialogTitle>
            <AlertDialogDescription>
              Alla chefer förlorar möjligheten att ändra i {ar}. Kontrollera att rapporterna är
              sparade i arkivet först. Du kan öppna året igen om något behöver rättas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Avbryt</AlertDialogCancel>
            <AlertDialogAction
              className="bg-brand-red hover:bg-brand-red/90"
              onClick={async () => {
                setBusy(true);
                try {
                  await stang({ data: { ar } });
                  toast.success(`${ar} är stängt.`);
                  onDone();
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Något gick fel");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Stäng året
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
