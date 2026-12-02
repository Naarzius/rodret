import { rikTextTillPlain } from "@/lib/rik-text";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useVerksamhetsar } from "@/lib/verksamhetsar";
import { PageHeader, PageContent } from "@/components/page-header";
import { usePermissions } from "@/hooks/use-permissions";
import {
  fetchSystemdokument,
  laddaUppSystemdokument,
  arkiveraSystemdokument,
  taBortSystemdokument,
  skapaSignatarUrl,
  DOKUMENT_NYCKLAR,
  type Systemdokument,
} from "@/lib/systemdokument";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { FileText, Upload, Download, Archive, Trash2, Info, Clock, CheckCircle2 } from "lucide-react";

const formatDatum = (iso: string) =>
  new Date(iso).toLocaleDateString("sv-SE", { year: "numeric", month: "short", day: "numeric" });

export const Route = createFileRoute("/_authenticated/administration/dokument")({
  component: DokumentAdmin,
});

type Malbok = {
  nyckel: string;
  titel: string;
  beskrivning: string;
};

const KANDA_DOKUMENT: Malbok[] = [
  {
    nyckel: DOKUMENT_NYCKLAR.affarsplan,
    titel: "Affärsplan",
    beskrivning: "Öppnas från hemsidan när chefer klickar 'Ladda ner affärsplanen'.",
  },
  { nyckel: "agardirektiv", titel: "Ägardirektiv", beskrivning: "Ägarens direktiv för verksamheten." },
  { nyckel: "arshjul", titel: "Årshjul", beskrivning: "Ramverk för planering och uppföljning under året." },
  { nyckel: "policy_internkontroll", titel: "Policy för internkontroll", beskrivning: "Ramverket för internkontrollarbetet." },
  {
    nyckel: "podd_affarsplan_1",
    titel: "Poddavsnitt 1 – Vad vill Organisationen egentligen?",
    beskrivning: "Ljudfil (mp3/m4a) som spelas i Målverkstadens steg Affärsplanen.",
  },
  {
    nyckel: "podd_affarsplan_2",
    titel: "Poddavsnitt 2 – Bra att tänka på när ni sätter era mål",
    beskrivning: "Ljudfil (mp3/m4a) som spelas i Målverkstadens steg Affärsplanen.",
  },
];

function formatBytes(n: number | null): string {
  if (!n) return "";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} kB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function DokumentAdmin() {
  const perm = usePermissions();
  const qc = useQueryClient();
  const dok = useQuery({ queryKey: ["systemdokument"], queryFn: fetchSystemdokument });

  const grupperat = useMemo(() => {
    const m = new Map<string, Systemdokument[]>();
    for (const d of dok.data ?? []) {
      const arr = m.get(d.nyckel) ?? [];
      arr.push(d);
      m.set(d.nyckel, arr);
    }
    return m;
  }, [dok.data]);

  if (perm.loading) {
    return (
      <PageContent>
        <p className="text-muted-foreground">Läser in…</p>
      </PageContent>
    );
  }

  if (!perm.isAdmin) {
    return (
      <>
        <PageHeader eyebrow="Administration" title="Dokument – endast admin" />
        <PageContent>
          <Card className="max-w-xl border-border/70">
            <CardContent className="flex items-start gap-3 p-6">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-red" />
              <p className="font-serif text-sm text-muted-foreground">
                Bara administratörer kan ladda upp och hantera systemdokument.
              </p>
            </CardContent>
          </Card>
        </PageContent>
      </>
    );
  }

  // Slå ihop kända + egendefinierade nycklar
  const kandaNycklar = new Set(KANDA_DOKUMENT.map((k) => k.nyckel));
  const extraNycklar = Array.from(grupperat.keys()).filter((n) => !kandaNycklar.has(n));

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Dokument"
        description="Ladda upp senaste versionerna av affärsplan, ägardirektiv och andra styrande dokument. Rodret hänvisar alltid till den aktiva versionen."
      />
      <PageContent>
        <div className="space-y-4">
          {KANDA_DOKUMENT.map((k) => (
            <DokumentKort
              key={k.nyckel}
              malbok={k}
              versioner={grupperat.get(k.nyckel) ?? []}
              onRefresh={() => qc.invalidateQueries({ queryKey: ["systemdokument"] })}
            />
          ))}
          {extraNycklar.map((n) => {
            const v = grupperat.get(n) ?? [];
            return (
              <DokumentKort
                key={n}
                malbok={{ nyckel: n, titel: v[0]?.titel ?? n, beskrivning: v[0]?.beskrivning ?? "" }}
                versioner={v}
                onRefresh={() => qc.invalidateQueries({ queryKey: ["systemdokument"] })}
              />
            );
          })}
        </div>
      </PageContent>
    </>
  );
}

function DokumentKort({
  malbok,
  versioner,
  onRefresh,
}: {
  malbok: Malbok;
  versioner: Systemdokument[];
  onRefresh: () => void;
}) {
  const aktiv = versioner.find((v) => v.aktiv);
  const [oppen, setOppen] = useState(false);

  // Gruppera per år (nyast först), odaterade sist
  const perAr = new Map<number | null, Systemdokument[]>();
  for (const v of versioner.filter((d) => !d.arkiverad || d.aktiv)) {
    const arr = perAr.get(v.ar) ?? [];
    arr.push(v);
    perAr.set(v.ar, arr);
  }
  const arkiverade = versioner.filter((d) => d.arkiverad && !d.aktiv);
  const grupper = Array.from(perAr.entries())
    .map(([ar, lista]) => ({ ar, lista: [...lista].sort((a, b) => b.version - a.version) }))
    .sort((a, b) => (b.ar ?? -1) - (a.ar ?? -1));

  return (
    <Card className="border-border/70">
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2 font-sans">
            <FileText className="h-5 w-5 text-brand-red" />
            {malbok.titel}
            {!aktiv && versioner.length === 0 && (
              <Badge variant="outline" className="text-muted-foreground">Ingen version</Badge>
            )}
          </CardTitle>
          {malbok.beskrivning && (
            <p className="mt-1 max-w-xl font-serif text-sm text-muted-foreground">{rikTextTillPlain(malbok.beskrivning)}</p>
          )}
        </div>
        <UppladdningsDialog malbok={malbok} oppen={oppen} setOppen={setOppen} onDone={onRefresh} />
      </CardHeader>
      <CardContent className="space-y-4">
        {versioner.length === 0 && (
          <p className="rounded-md border border-dashed border-border/70 bg-muted/30 p-4 text-center font-serif text-sm text-muted-foreground">
            Inget dokument uppladdat än. Klicka "Ladda upp" för att lägga in första versionen.
          </p>
        )}
        {grupper.map(({ ar, lista }) => {
          const [gallande, ...aldre] = lista;
          return (
            <div key={ar ?? "utan"} className="space-y-2">
              <div className="flex items-center gap-2">
                <h4 className="font-sans text-sm font-semibold">{ar ?? "Utan år"}</h4>
                {gallande.aktiv && (
                  <Badge className="bg-brand-green/15 text-brand-green hover:bg-brand-green/15">
                    <CheckCircle2 className="mr-1 h-3 w-3" /> Senast uppladdad
                  </Badge>
                )}
              </div>
              <AktivRad dok={gallande} onChange={onRefresh} />
              {aldre.length > 0 && (
                <details className="rounded-md border border-border/60 bg-muted/20">
                  <summary className="cursor-pointer px-3 py-2 text-xs font-sans font-semibold text-muted-foreground">
                    Äldre versioner för {ar ?? "utan år"} ({aldre.length})
                  </summary>
                  <div className="divide-y divide-border/60">
                    {aldre.map((d) => (
                      <ArkivRad key={d.id} dok={d} onChange={onRefresh} />
                    ))}
                  </div>
                </details>
              )}
            </div>
          );
        })}
        {arkiverade.length > 0 && (
          <details className="rounded-md border border-border/60 bg-muted/20">
            <summary className="cursor-pointer px-3 py-2 text-xs font-sans font-semibold text-muted-foreground">
              Arkiverade ({arkiverade.length})
            </summary>
            <div className="divide-y divide-border/60">
              {arkiverade.map((d) => (
                <ArkivRad key={d.id} dok={d} onChange={onRefresh} />
              ))}
            </div>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

function AktivRad({ dok, onChange }: { dok: Systemdokument; onChange: () => void }) {
  const [byter, setByter] = useState(false);
  const bytFil = async (fil: File) => {
    if (!confirm(`Byt ut "${dok.filnamn}" mot "${fil.name}"? Den gamla filen tas bort.`)) return;
    setByter(true);
    try {
      const ny = await laddaUppSystemdokument({
        nyckel: dok.nyckel,
        titel: dok.titel,
        beskrivning: dok.beskrivning ?? undefined,
        ar: dok.ar,
        fil,
      });
      const { supabase } = await import("@/integrations/supabase/client");
      await supabase
        .from("styrande_dokument")
        .update({ systemdokument_id: ny.id, dokument_text: null })
        .eq("systemdokument_id", dok.id);
      await taBortSystemdokument(dok);
      toast.success("Filen är utbytt");
      onChange();
    } catch (e) {
      console.error(e);
      toast.error("Kunde inte byta filen");
      onChange();
    } finally {
      setByter(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-brand-green/30 bg-brand-green/5 p-3">
      <div className="min-w-0">
        <p className="truncate font-sans text-sm font-semibold">{dok.filnamn}</p>
        <p className="text-xs text-muted-foreground">
          v{dok.version} · Uppladdad {formatDatum(dok.uppladdad_at)} · {formatBytes(dok.storlek)}
          {dok.ar ? ` · År ${dok.ar}` : ""}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <NedladdningsKnapp dok={dok} />
        <Button variant="outline" size="sm" disabled={byter} asChild>
          <label className="cursor-pointer">
            <Upload className="mr-1 h-4 w-4" /> {byter ? "Byter…" : "Byt fil"}
            <input
              type="file"
              className="hidden"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void bytFil(f);
              }}
            />
          </label>
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            if (!confirm("Arkivera aktiv version?")) return;
            try {
              await arkiveraSystemdokument(dok.id);
              toast.success("Arkiverad");
              onChange();
            } catch (e) {
              console.error(e);
              toast.error("Kunde inte arkivera");
            }
          }}
        >
          <Archive className="mr-1 h-4 w-4" /> Arkivera
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="text-brand-red hover:text-brand-red"
          onClick={async () => {
            if (!confirm(`Ta bort "${dok.filnamn}" permanent? Det går inte att ångra.`)) return;
            try {
              await taBortSystemdokument(dok);
              toast.success("Dokumentet är borttaget");
              onChange();
            } catch (e) {
              console.error(e);
              toast.error("Kunde inte ta bort dokumentet");
            }
          }}
        >
          <Trash2 className="mr-1 h-4 w-4" /> Ta bort
        </Button>
      </div>
    </div>
  );
}

function ArkivRad({ dok, onChange }: { dok: Systemdokument; onChange: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2">
      <div className="min-w-0 text-xs">
        <p className="truncate font-sans font-medium">
          <Clock className="mr-1 inline h-3 w-3 text-muted-foreground" />
          v{dok.version} · {dok.filnamn}
        </p>
        <p className="text-muted-foreground">
          Uppladdad {formatDatum(dok.uppladdad_at)} · {formatBytes(dok.storlek)}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <NedladdningsKnapp dok={dok} liten />
        <Button
          variant="ghost"
          size="sm"
          onClick={async () => {
            if (!confirm(`Ta bort v${dok.version} permanent?`)) return;
            try {
              await taBortSystemdokument(dok);
              toast.success("Borttagen");
              onChange();
            } catch (e) {
              console.error(e);
              toast.error("Kunde inte ta bort");
            }
          }}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function NedladdningsKnapp({ dok, liten }: { dok: Systemdokument; liten?: boolean }) {
  const [laddar, setLaddar] = useState(false);
  return (
    <Button
      variant={liten ? "ghost" : "outline"}
      size="sm"
      disabled={laddar}
      onClick={async () => {
        setLaddar(true);
        try {
          const url = await skapaSignatarUrl(dok.fil_path, dok.filnamn);
          window.open(url, "_blank");
        } catch (e) {
          console.error(e);
          toast.error("Kunde inte skapa nedladdningslänk");
        } finally {
          setLaddar(false);
        }
      }}
    >
      <Download className="mr-1 h-4 w-4" /> {liten ? "" : "Ladda ner"}
    </Button>
  );
}

function UppladdningsDialog({
  malbok,
  oppen,
  setOppen,
  onDone,
}: {
  malbok: Malbok;
  oppen: boolean;
  setOppen: (b: boolean) => void;
  onDone: () => void;
}) {
  const [fil, setFil] = useState<File | null>(null);
  const [titel, setTitel] = useState(malbok.titel);
  const arQ = useVerksamhetsar();
  const standardAr = useMemo(() => {
    const planering = (arQ.data ?? []).filter((v) => v.status === "planering").map((v) => v.ar);
    return planering.length > 0 ? Math.max(...planering) : new Date().getFullYear();
  }, [arQ.data]);
  const [ar, setAr] = useState<string>(String(standardAr));
  useEffect(() => {
    if (oppen) setAr(String(standardAr));
  }, [oppen, standardAr]);
  const [beskrivning, setBeskrivning] = useState(malbok.beskrivning);
  const [laddarUpp, setLaddarUpp] = useState(false);

  const submit = async () => {
    if (!fil) return;
    setLaddarUpp(true);
    try {
      await laddaUppSystemdokument({
        nyckel: malbok.nyckel,
        titel: titel.trim() || malbok.titel,
        beskrivning: beskrivning.trim() || undefined,
        ar: ar ? Number(ar) : null,
        fil,
      });
      toast.success("Ny version uppladdad");
      setFil(null);
      setOppen(false);
      onDone();
    } catch (e) {
      console.error(e);
      toast.error("Uppladdningen misslyckades");
    } finally {
      setLaddarUpp(false);
    }
  };

  return (
    <Dialog open={oppen} onOpenChange={setOppen}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-brand-red text-white hover:brightness-110">
          <Upload className="mr-1 h-4 w-4" /> Ladda upp ny version
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ladda upp {malbok.titel.toLowerCase()}</DialogTitle>
          <DialogDescription>
            När du laddar upp arkiveras nuvarande aktiv version automatiskt och den nya blir aktiv.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="fil">Fil (Word, PDF eller PowerPoint)</Label>
            <Input
              id="fil"
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx"
              onChange={(e) => setFil(e.target.files?.[0] ?? null)}
            />
          </div>
          <div>
            <Label htmlFor="titel">Titel</Label>
            <Input id="titel" value={titel} onChange={(e) => setTitel(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="ar">Gäller för år</Label>
            <Input id="ar" type="number" value={ar} onChange={(e) => setAr(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="beskr">Beskrivning</Label>
            <Textarea id="beskr" value={beskrivning} onChange={(e) => setBeskrivning(e.target.value)} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOppen(false)}>Avbryt</Button>
          <Button
            className="bg-brand-red text-white hover:brightness-110"
            disabled={!fil || laddarUpp}
            onClick={submit}
          >
            {laddarUpp ? "Laddar upp…" : "Ladda upp"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
