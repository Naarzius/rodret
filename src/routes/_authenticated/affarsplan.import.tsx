import { createFileRoute } from "@tanstack/react-router";
import { useAffarsplanAr } from "@/lib/affarsplan-ar";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { fetchMalomraden, fetchAffarsplansmal } from "@/lib/data";
import { laesAffarsplan, transkriberaAffarsplan, type AffarsplanImportResult } from "@/lib/affarsplan-import.functions";
import { laddaUppSystemdokument, fetchDokumentForAr, BUCKET } from "@/lib/systemdokument";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Upload, FileText, Sparkles, Loader2, Save, Trash2, Plus, ShieldCheck, CheckCircle2,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/affarsplan/import")({
  component: ImportPage,
});

type Rad = {
  titel: string;
  beskrivning: string;
  valj: boolean;
  affarsmal: { titel: string; beskrivning: string; valj: boolean }[];
};

const PALETT = ["#0d7377", "#c8102e", "#f0a500", "#4a7c59", "#5b5f97", "#8d6e63"];

function norm(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

function ImportPage() {
  const qc = useQueryClient();
  const kor = useServerFn(laesAffarsplan);
  const transkribera = useServerFn(transkriberaAffarsplan);
  const [ar, setAr] = useAffarsplanAr(new Date().getFullYear() + 1);
  const [steg, setSteg] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [fil, setFil] = useState<File | null>(null);
  const [laddar, setLaddar] = useState(false);
  const [sparar, setSparar] = useState(false);
  const [rader, setRader] = useState<Rad[] | null>(null);
  const [anmarkningar, setAnmarkningar] = useState<string[]>([]);
  const [franDokument, setFranDokument] = useState(false);
  const [hamtarDok, setHamtarDok] = useState(false);

  // Affärsplan som redan laddats upp under Dokument för exakt detta år.
  const sparatDok = useQuery({
    queryKey: ["systemdokument-exakt", "affarsplan", ar],
    queryFn: async () => {
      const d = await fetchDokumentForAr("affarsplan", ar);
      return d && d.ar === ar && (d.mime ?? "application/pdf") === "application/pdf" ? d : null;
    },
  });

  async function hamtaFranDokument() {
    const d = sparatDok.data;
    if (!d) return;
    setHamtarDok(true);
    try {
      const { data, error } = await supabase.storage.from(BUCKET).download(d.fil_path);
      if (error) throw error;
      setFil(new File([data], d.filnamn, { type: "application/pdf" }));
      setFranDokument(true);
    } catch (e) {
      toast.error("Kunde inte hämta filen från Dokument", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setHamtarDok(false);
    }
  }

  const omraden = useQuery({ queryKey: ["malomrade", ar], queryFn: () => fetchMalomraden(ar) });
  const affars = useQuery({ queryKey: ["affars", ar], queryFn: () => fetchAffarsplansmal(ar) });

  const forraOmraden = useQuery({ queryKey: ["malomrade", ar - 1], queryFn: () => fetchMalomraden(ar - 1) });
  const forraAffars = useQuery({ queryKey: ["affars", ar - 1], queryFn: () => fetchAffarsplansmal(ar - 1) });
  const forraMal = new Set((forraAffars.data ?? []).map((a) => norm(a.titel)));
  const harForra = (forraAffars.data ?? []).length > 0;

  const befintligaOmraden = new Set((omraden.data ?? []).map((o) => norm(o.titel)));
  const befintligaMal = new Set((affars.data ?? []).map((a) => norm(a.titel)));

  async function tillBase64(f: File) {
    const buf = new Uint8Array(await f.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i += 8192) {
      bin += String.fromCharCode(...buf.subarray(i, i + 8192));
    }
    return btoa(bin);
  }

  async function analysera() {
    setLaddar(true);
    try {
      let res: AffarsplanImportResult;
      if (fil) {
        res = await kor({
          data: { ar, fileName: fil.name, mimeType: fil.type || "application/pdf", base64: await tillBase64(fil) },
        });
      } else {
        res = await kor({ data: { ar, text } });
      }
      setRader(
        res.malomraden.map((o) => ({
          titel: o.titel,
          beskrivning: o.beskrivning ?? "",
          valj: true,
          affarsmal: (o.affarsmal ?? []).map((a) => ({
            titel: rensaArtal(a.titel),
            beskrivning: a.beskrivning ?? "",
            valj: true,
          })),
        })),
      );
      setAnmarkningar(res.anmarkningar ?? []);
      toast.success("Rodret har skrivit av affärsplanen – granska innan du sparar.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte läsa dokumentet");
    } finally {
      setLaddar(false);
    }
  }

  async function spara() {
    if (!rader) return;
    setSparar(true);
    try {
      const valda = rader.filter((r) => r.valj);
      let nyaOmr = 0;
      let nyaMal = 0;
      const omradeIdPerTitel = new Map<string, string>();
      for (const o of omraden.data ?? []) omradeIdPerTitel.set(norm(o.titel), o.id);

      let sortering = (omraden.data ?? []).length;
      for (const r of valda) {
        let omradeId = omradeIdPerTitel.get(norm(r.titel));
        if (!omradeId) {
          const { data, error } = await supabase
            .from("malomrade")
            .insert({
              titel: r.titel.trim(),
              beskrivning: r.beskrivning.trim() || null,
              ar,
              sortering,
              farg: PALETT[sortering % PALETT.length],
            })
            .select("id")
            .single();
          if (error) throw error;
          omradeId = data.id;
          omradeIdPerTitel.set(norm(r.titel), omradeId);
          nyaOmr++;
          sortering++;
        }

        let malSort = (affars.data ?? []).filter((a) => a.malomrade_id === omradeId).length;
        for (const a of r.affarsmal.filter((x) => x.valj)) {
          if (befintligaMal.has(norm(a.titel))) continue;
          const { error } = await supabase.from("affarsplansmal").insert({
            titel: rensaArtal(a.titel).trim(),
            beskrivning: a.beskrivning.trim() || null,
            ar,
            sortering: malSort,
            malomrade_id: omradeId,
          });
          if (error) throw error;
          malSort++;
          nyaMal++;
        }
      }

      await qc.invalidateQueries({ queryKey: ["malomrade"] });
      await qc.invalidateQueries({ queryKey: ["affars"] });
      toast.success(`Sparat: ${nyaOmr} nya målområden och ${nyaMal} nya affärsmål.`);

      if (fil) {
        if (!franDokument) {
          setSteg("Sparar dokumentet för " + ar + "…");
          try {
            await laddaUppSystemdokument({
              nyckel: "affarsplan",
              titel: `Organisationen:s affärsplan ${ar}`,
              ar,
              fil,
            });
          } catch (e) {
            toast.error("Dokumentet kunde inte sparas", { description: e instanceof Error ? e.message : undefined });
          }
        }
        setSteg("Skriver av hela planen som underlag för AI-stödet… (kan ta en minut)");
        try {
          const { text: helText } = await transkribera({ data: { fileName: fil.name, base64: await tillBase64(fil) } });
          const { data: u } = await supabase.auth.getUser();
          const { error } = await supabase.from("affarsplan_text").upsert({
            ar,
            text: helText,
            version_etikett: `gällande från ${ar}`,
            uppdaterad_av: u.user?.id ?? null,
          });
          if (error) throw error;
          toast.success(`AI-stödet använder nu affärsplanen för ${ar}.`);
        } catch (e) {
          toast.error("AI-stödet kunde inte uppdateras", { description: e instanceof Error ? e.message : undefined });
        }
        setSteg(null);
      }
      setRader(null);
      setAnmarkningar([]);
      setFil(null);
      setText("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setSparar(false);
    }
  }

  const antalValda = rader
    ? rader.filter((r) => r.valj).reduce((n, r) => n + 1 + r.affarsmal.filter((a) => a.valj).length, 0)
    : 0;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-gradient-to-r from-teal-50 to-transparent p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 text-brand-teal" />
          <div className="text-sm">
            <p className="font-semibold">Rodret skriver av – ni beslutar</p>
            <p className="text-muted-foreground">
              Rodret transkriberar målområden och affärsmål <b>ordagrant</b> ur affärsplanen. Inga
              egna tolkningar, sammanfattningar eller omformuleringar. Ingenting sparas förrän ni
              granskat och godkänt förslaget här nedan.
            </p>
          </div>
        </div>
      </div>

      {!rader && (
        <Card className="overflow-hidden rounded-2xl border-border/70">
          <CardHeader className="border-b border-border/60 bg-muted/30 py-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Upload className="h-4 w-4 text-brand-teal" /> Ladda upp affärsplanen
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 pt-6">
            <div className="max-w-[180px]">
              <Label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Planår
              </Label>
              <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
                <SelectTrigger className="bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[2025, 2026, 2027, 2028, 2029].map((y) => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Affärsplan som PDF
              </Label>
              <label
                htmlFor="affarsplan-fil"
                className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/20 px-6 py-8 text-center transition-colors hover:border-brand-teal hover:bg-teal-50/40"
              >
                {fil ? (
                  <>
                    <FileText className="h-7 w-7 text-brand-teal" />
                    <span className="text-sm font-semibold">{fil.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {(fil.size / 1024 / 1024).toFixed(1)} MB · klicka för att byta fil
                    </span>
                  </>
                ) : (
                  <>
                    <Upload className="h-7 w-7 text-muted-foreground" />
                    <span className="text-sm font-semibold">Välj PDF-fil</span>
                    <span className="text-xs text-muted-foreground">
                      Word-dokument: spara som PDF först, eller klistra in texten nedan
                    </span>
                  </>
                )}
              </label>
              <input
                id="affarsplan-fil"
                type="file"
                accept="application/pdf"
                className="sr-only"
                onChange={(e) => {
                  setFil(e.target.files?.[0] ?? null);
                  setFranDokument(false);
                }}
              />
              {fil && (
                <button
                  type="button"
                  onClick={() => {
                    setFil(null);
                    setFranDokument(false);
                  }}
                  className="mt-2 text-xs font-medium text-muted-foreground underline-offset-2 hover:underline"
                >
                  Ta bort filen
                </button>
              )}
              {!fil && sparatDok.data && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3 w-full"
                  disabled={hamtarDok}
                  onClick={hamtaFranDokument}
                >
                  {hamtarDok ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <FileText className="mr-1.5 h-4 w-4" />}
                  Läs in affärsplanen för {ar} från Dokument
                </Button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-border" />
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                eller
              </span>
              <div className="h-px flex-1 bg-border" />
            </div>

            <div>
              <Label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Klistra in texten
              </Label>
              <Textarea
                rows={7}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Klistra in avsnitten med målområden och affärsmål ur affärsplanen…"
                disabled={Boolean(fil)}
                className="resize-y"
              />
            </div>

            <div className="flex justify-end border-t border-border/60 pt-4">
              <Button
                size="lg"
                onClick={analysera}
                disabled={laddar || (!fil && text.trim().length === 0)}
                className="bg-brand-teal hover:bg-brand-teal/90"
              >
                {laddar ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Rodret läser…</>
                ) : (
                  <><Sparkles className="mr-2 h-4 w-4" /> Läs av affärsplanen</>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {rader && (
        <>
          {anmarkningar.length > 0 && (
            <Card className="border-amber-300 bg-amber-50/60">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Rodrets anmärkningar</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {anmarkningar.map((a, i) => <li key={i}>{a}</li>)}
                </ul>
              </CardContent>
            </Card>
          )}

          {harForra && (() => {
            const nyaTitlar = rader.flatMap((r) => r.affarsmal.map((a) => a.titel)).filter((t) => t.trim());
            const nyaSet = new Set(nyaTitlar.map(norm));
            const nya = nyaTitlar.filter((t) => !forraMal.has(norm(t)));
            const borta = (forraAffars.data ?? []).filter((a) => !nyaSet.has(norm(a.titel)));
            const samma = nyaTitlar.length - nya.length;
            return (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Jämfört med affärsplanen för {ar - 1}</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
                  <div>
                    <div className="font-semibold">Oförändrade</div>
                    <div className="text-muted-foreground">{samma} affärsmål har samma formulering</div>
                  </div>
                  <div>
                    <div className="font-semibold">Nya eller omformulerade ({nya.length})</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                      {nya.map((t, i) => <li key={i}>{t}</li>)}
                    </ul>
                  </div>
                  <div>
                    <div className="font-semibold">Finns inte längre ({borta.length})</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-muted-foreground">
                      {borta.map((a) => <li key={a.id}>{a.titel}</li>)}
                    </ul>
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {steg && (
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
              <Loader2 className="h-4 w-4 animate-spin" /> {steg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
            <div className="text-sm">
              <b>{antalValda}</b> poster valda för {ar}. Redigera fritt innan ni sparar.
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setRader(null); setAnmarkningar([]); }}>
                Avbryt
              </Button>
              <Button onClick={spara} disabled={sparar || Boolean(steg) || antalValda === 0} className="bg-brand-teal hover:bg-brand-teal/90">
                {sparar ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Godkänn och spara
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            {rader.map((r, oi) => {
              const finns = befintligaOmraden.has(norm(r.titel));
              const upd = (fn: (rad: Rad) => Rad) =>
                setRader((prev) => (prev ? prev.map((x, i) => (i === oi ? fn(x) : x)) : prev));
              return (
                <Card key={oi} className={r.valj ? "" : "opacity-50"}>
                  <CardHeader className="pb-3">
                    <div className="flex items-start gap-3">
                      <Checkbox
                        checked={r.valj}
                        onCheckedChange={(v) => upd((x) => ({ ...x, valj: Boolean(v) }))}
                        className="mt-2"
                      />
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <Input
                            value={r.titel}
                            onChange={(e) => upd((x) => ({ ...x, titel: e.target.value }))}
                            className="font-semibold"
                          />
                          {finns && (
                            <span className="flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                              <CheckCircle2 className="h-3 w-3" /> Finns redan
                            </span>
                          )}
                        </div>
                        <Textarea
                          rows={2}
                          value={r.beskrivning}
                          onChange={(e) => upd((x) => ({ ...x, beskrivning: e.target.value }))}
                          placeholder="Beskrivning (ordagrann ur planen)"
                        />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 pl-12">
                    {r.affarsmal.map((a, ai) => {
                      const malFinns = befintligaMal.has(norm(a.titel));
                      const updA = (fn: (m: Rad["affarsmal"][number]) => Rad["affarsmal"][number]) =>
                        upd((x) => ({
                          ...x,
                          affarsmal: x.affarsmal.map((m, i) => (i === ai ? fn(m) : m)),
                        }));
                      return (
                        <div key={ai} className="flex items-start gap-3 rounded-lg border border-border p-3">
                          <Checkbox
                            checked={a.valj}
                            onCheckedChange={(v) => updA((m) => ({ ...m, valj: Boolean(v) }))}
                            className="mt-2"
                          />
                          <div className="flex-1 space-y-2">
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                              <Input
                                value={a.titel}
                                onChange={(e) => updA((m) => ({ ...m, titel: e.target.value }))}
                              />
                              {harForra && !malFinns && a.titel.trim() && !forraMal.has(norm(a.titel)) && (
                                <span className="shrink-0 rounded-full bg-brand-red/10 px-2 py-1 text-xs font-semibold text-brand-red">
                                  Nytt jämfört med {ar - 1}
                                </span>
                              )}
                              {malFinns && (
                                <span className="shrink-0 rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                                  Finns redan
                                </span>
                              )}
                            </div>
                            <Textarea
                              rows={2}
                              value={a.beskrivning}
                              onChange={(e) => updA((m) => ({ ...m, beskrivning: e.target.value }))}
                              placeholder="Ingen beskrivning hittades i planen – lämna tomt om affärsmålet inte har någon"
                            />
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() =>
                              upd((x) => ({ ...x, affarsmal: x.affarsmal.filter((_, i) => i !== ai) }))
                            }
                          >
                            <Trash2 className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        </div>
                      );
                    })}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        upd((x) => ({
                          ...x,
                          affarsmal: [...x.affarsmal, { titel: "", beskrivning: "", valj: true }],
                        }))
                      }
                    >
                      <Plus className="mr-1 h-3 w-3" /> Lägg till affärsmål
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// Tar bort sidhuvudets årtal som hamnar i början av affärsmålet, t.ex. "1. 2027 Vi ..." -> "1. Vi ..."
function rensaArtal(t: string): string {
  return t.replace(/^(\s*\d+\.\s*)(?:20\d{2}\s+)+/, "$1").replace(/^\s*(?:20\d{2}\s+)+/, "");
}
