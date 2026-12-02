import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Bell, CheckCircle2, Clock, Eye, Send, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { enhetStatus, kanPaminnas, standardMeddelande, standardRubrik, tillIso } from "@/lib/riskinventering";

export const Route = createFileRoute("/_authenticated/intern-kontroll/riskinventering/")({
  head: () => ({ meta: [
    { title: "Riskinventering | Intern kontroll | Rodret Organisationen" },
    { name: "description", content: "Planera påminnelsen till cheferna och följ vilka enheter som registrerat risker." },
    { property: "og:title", content: "Riskinventering | Intern kontroll | Rodret Organisationen" },
    { property: "og:description", content: "Planera påminnelsen till cheferna och följ vilka enheter som registrerat risker." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Riskinventering,
});

function lokalDatum(iso: string | null) {
  if (!iso) return { datum: "", tid: "08:00" };
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return { datum: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, tid: `${p(d.getHours())}:${p(d.getMinutes())}` };
}

function Riskinventering() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [ar, setAr] = useState(() => new Date().getFullYear() + 1);
  const [datum, setDatum] = useState("");
  const [tid, setTid] = useState("08:00");
  const [sistaDag, setSistaDag] = useState("");
  const [rubrik, setRubrik] = useState("");
  const [text, setText] = useState("");

  const far = useQuery({
    queryKey: ["ri-far-hantera", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.rpc("ri_far_hantera", { _u: user!.id });
      return data === true;
    },
  });

  const inst = useQuery({
    queryKey: ["riskinventering", ar],
    queryFn: async () => {
      const { data, error } = await supabase.from("riskinventering").select("*").eq("ar", ar).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const lage = useQuery({
    queryKey: ["riskinventering-lage", ar],
    enabled: far.data === true,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("riskinventering_lage", { _ar: ar });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    const r = inst.data;
    const l = lokalDatum(r?.skicka_at ?? null);
    setDatum(l.datum);
    setTid(l.tid);
    setSistaDag(r?.sista_dag ?? "");
    setRubrik(r?.rubrik || standardRubrik(ar));
    setText(r?.meddelande || standardMeddelande(ar, r?.sista_dag ?? null));
  }, [inst.data, ar]);

  const spara = useMutation({
    mutationFn: async (aktiv: boolean) => {
      const { error } = await supabase.from("riskinventering").upsert({
        ar, skicka_at: tillIso(datum, tid), sista_dag: sistaDag || null, rubrik, meddelande: text,
        aktiv, uppdaterad_av: user!.id, updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      return aktiv;
    },
    onSuccess: (aktiv) => {
      qc.invalidateQueries({ queryKey: ["riskinventering", ar] });
      toast.success(aktiv ? "Utskicket är påslaget och går ut vid vald tid." : "Utskicket är sparat.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Kunde inte spara"),
  });

  const prov = useMutation({
    mutationFn: async () => {
      await spara.mutateAsync(inst.data?.aktiv ?? false);
      const { error } = await supabase.rpc("riskinventering_provskicka", { _ar: ar });
      if (error) throw error;
    },
    onSuccess: () => toast.success("Provskicket är skickat till dig. Titta bland dina notiser."),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Kunde inte provskicka"),
  });

  const paminn = useMutation({
    mutationFn: async (enhetId: string) => {
      const { data, error } = await supabase.rpc("riskinventering_paminn", { _ar: ar, _enhet: enhetId });
      if (error) throw error;
      return data;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["riskinventering-lage", ar] }); toast.success("Påminnelsen är skickad."); },
    onError: (e) => toast.info(e instanceof Error ? e.message : "Kunde inte påminna"),
  });

  if (far.isLoading) return null;
  if (!far.data) {
    return <Card><CardContent className="p-6 text-sm text-muted-foreground">Den här sidan är till för internkontrollansvarig. <Link to="/intern-kontroll/riskinventering/guide" className="text-primary underline">Öppna guiden för chefer</Link>.</CardContent></Card>;
  }

  const r = inst.data;
  const rader = lage.data ?? [];
  const paborjade = rader.filter((x) => enhetStatus(x.antal_risker) === "paborjad").length;
  const tidpunktPasserad = !!r?.skicka_at && new Date(r.skicka_at) <= new Date();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Riskinventering {ar}</h1>
        <p className="mt-1 max-w-3xl text-muted-foreground">
          Planera påminnelsen till alla enhetschefer om att ta fram risker, och följ vilka enheter som har kommit igång.
        </p>
        <div className="mt-3 flex items-center gap-2">
          {[ar - 1, ar, ar + 1].map((a) => (
            <Button key={a} size="sm" variant={a === ar ? "default" : "outline"} onClick={() => setAr(a)}>{a}</Button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardContent className="space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><Clock className="h-5 w-5 text-primary" />1. Planera utskicket</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <div><Label htmlFor="ri-datum">Skickas datum</Label><Input id="ri-datum" type="date" value={datum} onChange={(e) => setDatum(e.target.value)} /></div>
              <div><Label htmlFor="ri-tid">Klockan</Label><Input id="ri-tid" type="time" step={3600} value={tid} onChange={(e) => setTid(e.target.value)} /></div>
              <div><Label htmlFor="ri-sista">Sista dag för risker</Label><Input id="ri-sista" type="date" value={sistaDag} onChange={(e) => setSistaDag(e.target.value)} /></div>
            </div>
            <p className="text-xs text-muted-foreground">Rodret kontrollerar varje hel timme, så utskicket går ut vid närmaste hela timme efter vald tid.</p>
            <div><Label htmlFor="ri-rubrik">Rubrik</Label><Input id="ri-rubrik" value={rubrik} onChange={(e) => setRubrik(e.target.value)} /></div>
            <div>
              <div className="flex items-center justify-between"><Label htmlFor="ri-text">Vad förväntas av cheferna</Label>
                <Button variant="ghost" size="sm" onClick={() => setText(standardMeddelande(ar, sistaDag || null))}>Använd förslag</Button></div>
              <Textarea id="ri-text" rows={12} value={text} onChange={(e) => setText(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => spara.mutate(r?.aktiv ?? false)} disabled={spara.isPending}>Spara</Button>
              <Button variant="outline" onClick={() => prov.mutate()} disabled={prov.isPending}><Send className="mr-2 h-4 w-4" />Provskicka till mig</Button>
            </div>
            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium">Slå på utskicket till cheferna</p>
                  <p className="text-sm text-muted-foreground">
                    {r?.skickad_at ? `Skickades ${new Date(r.skickad_at).toLocaleString("sv-SE")}.`
                      : r?.aktiv ? (tidpunktPasserad ? "Går ut inom en timme." : "Påslaget – går ut vid vald tid.")
                      : "Avstängt. Inget skickas till cheferna förrän du slår på det."}
                  </p>
                </div>
                <Switch aria-label="Slå på utskicket" checked={r?.aktiv ?? false} disabled={!datum || spara.isPending || !!r?.skickad_at}
                  onCheckedChange={(v) => spara.mutate(v)} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><Eye className="h-5 w-5 text-primary" />2. Så ser det ut för cheferna</h2>
            <div className="rounded-xl border border-border bg-background p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="rounded-full bg-primary/10 p-2 text-primary"><Bell className="h-4 w-4" /></span>
                <div className="min-w-0">
                  <p className="font-semibold">{rubrik}</p>
                  <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{text}</p>
                  <Link to="/intern-kontroll/riskinventering/guide" className="mt-3 inline-block text-sm font-medium text-primary underline">Öppna guiden i Rodret</Link>
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Samma text kommer som notis i Rodret och som mejl med länk till guiden.</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold"><Users className="h-5 w-5 text-primary" />3. Mottagare och uppföljning</h2>
            <p className="text-sm text-muted-foreground">{paborjade} av {rader.length} enheter har registrerat risker</p>
          </div>
          <p className="text-sm text-muted-foreground">Enhetens chef och vice chef får utskicket. Risker som tagits med från förra årets plan räknas inte.</p>
          <div className="divide-y divide-border rounded-xl border border-border">
            {rader.map((x) => {
              const ok = enhetStatus(x.antal_risker) === "paborjad";
              const kan = kanPaminnas(x.senast_paminnd);
              return (
                <div key={x.enhet_id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 sm:flex">
                  <div className="min-w-0 sm:flex-1">
                    <p className="truncate font-medium">{x.enhet_namn}</p>
                    <p className="truncate text-xs text-muted-foreground">{(x.mottagare_namn ?? []).join(", ")}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {ok ? <Badge variant="secondary" className="gap-1"><CheckCircle2 className="h-3 w-3" />{x.antal_risker} risker</Badge>
                      : <Badge variant="outline">Inte påbörjad</Badge>}
                    {!ok && (
                      <Button size="sm" variant="outline" disabled={!r?.aktiv || !kan || paminn.isPending} onClick={() => paminn.mutate(x.enhet_id)}
                        title={!r?.aktiv ? "Slå på utskicket först" : !kan ? "Redan påmind i dag" : undefined}>
                        Påminn igen
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
            {rader.length === 0 && <p className="p-4 text-sm text-muted-foreground">Inga enheter med chef hittades.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
