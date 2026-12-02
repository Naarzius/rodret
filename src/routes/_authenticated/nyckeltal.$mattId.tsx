import { useValtAr } from "@/lib/verksamhetsar";
import { tolkaTal, giltigtTal, europeisktTal, visaTal, TALHJALP } from "@/lib/sifferformat";
import { TalInput } from "@/components/tal-input";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Gauge, Save } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader, PageContent } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PERIOD_LABEL, AR_ALTERNATIV } from "@/lib/types";
import type { Period } from "@/lib/types";
import { mattPerioder, FREKVENS_LABEL, type MattFrekvens } from "@/lib/matt-perioder";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/nyckeltal/$mattId")({
  component: NyckeltalSida,
  head: () => ({
    meta: [
      { title: "Nyckeltal – Rodret" },
      { name: "description", content: "Rapportera in utfall för ett nyckeltal per period." },
      { property: "og:title", content: "Nyckeltal – Rodret" },
      { property: "og:description", content: "Rapportera in utfall för ett nyckeltal per period." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type Rad = { varde: string; kommentar: string };

function NyckeltalSida() {
  const { mattId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [ar, setAr] = useValtAr();
  const [utkast, setUtkast] = useState<Record<string, Rad>>({});
  const [sparar, setSparar] = useState(false);

  const mattQ = useQuery({
    queryKey: ["matt-detalj", mattId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("matt")
        .select("*, verksamhetsmal:mal_id(id, titel, ar)")
        .eq("id", mattId)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const vardenQ = useQuery({
    queryKey: ["matt-varden", mattId, ar],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mattvarde")
        .select("*")
        .eq("matt_id", mattId)
        .eq("ar", ar);
      if (error) throw error;
      return data ?? [];
    },
  });

  const m = mattQ.data;
  const mal = (m?.verksamhetsmal ?? null) as { id: string; titel: string } | null;
  const perioder = mattPerioder(m?.frekvens);
  const varden = vardenQ.data ?? [];

  const befintlig = (p: Period) => varden.find((v) => v.period === p);
  const rad = (p: Period): Rad =>
    utkast[p] ?? {
      varde: europeisktTal(befintlig(p)?.varde),
      kommentar: befintlig(p)?.kommentar ?? "",
    };
  const satt = (p: Period, delta: Partial<Rad>) =>
    setUtkast((u) => ({ ...u, [p]: { ...rad(p), ...delta } }));

  const antalAndrade = Object.keys(utkast).length;

  const spara = async () => {
    if (antalAndrade === 0) return;
    if (Object.values(utkast).some((r) => !giltigtTal(r.varde))) return toast.info("Kontrollera utfallet", { description: TALHJALP, duration: 10000 });
    setSparar(true);
    try {
      const rows = Object.entries(utkast).map(([period, r]) => ({
        matt_id: mattId,
        period: period as Period,
        ar,
        varde: tolkaTal(r.varde),
        kommentar: r.kommentar || null,
      }));
      const { error } = await supabase
        .from("mattvarde")
        .upsert(rows, { onConflict: "matt_id,period,ar" });
      if (error) throw error;
      toast.success("Sparat");
      setUtkast({});
      qc.invalidateQueries({ queryKey: ["matt-varden", mattId, ar] });
    } catch (e) {
      toast.error("Kunde inte spara", { description: e instanceof Error ? e.message : "" });
    } finally {
      setSparar(false);
    }
  };

  if (mattQ.isLoading) {
    return (
      <PageContent>
        <p className="text-sm text-muted-foreground">Hämtar nyckeltalet…</p>
      </PageContent>
    );
  }

  if (!m) {
    return (
      <PageContent>
        <p className="text-sm text-muted-foreground">Nyckeltalet hittades inte.</p>
      </PageContent>
    );
  }

  return (
    <>
      <PageHeader
        title={m.namn}
        description={mal ? `Nyckeltal för målet "${mal.titel}"` : "Nyckeltal"}
      />
      <PageContent>
        <div className="mx-auto max-w-3xl space-y-5">
          <Button variant="ghost" size="sm" onClick={() => navigate({ to: "/uppfoljningar" })}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Tillbaka till uppföljningen
          </Button>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Gauge className="h-4 w-4 text-brand-red" />
                Om nyckeltalet
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
              <Fakta etikett="Mäts i" varde={m.enhet_text ?? "—"} />
              <Fakta
                etikett="Följs upp"
                varde={FREKVENS_LABEL[(m.frekvens ?? "kvartal") as MattFrekvens] ?? "—"}
              />
              <Fakta etikett="Värde vid start" varde={visaTal(m.utgangsvarde)} />
              <Fakta etikett="Målvärde" varde={visaTal(m.malvarde)} />
              <Fakta etikett="Källa" varde={m.kalla ?? "—"} />
              <Fakta etikett="Ansvarig" varde={m.ansvarig ?? "—"} />
              {mal && (
                <div className="sm:col-span-2">
                  <Link
                    to="/mal/$malId"
                    params={{ malId: mal.id }}
                    className="text-sm font-semibold text-brand-teal hover:underline"
                  >
                    Öppna målet
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
              <CardTitle className="text-base">Rapportera utfall</CardTitle>
              <Select value={String(ar)} onValueChange={(v) => { setAr(Number(v)); setUtkast({}); }}>
                <SelectTrigger className="h-9 w-32 bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AR_ALTERNATIV.map((a) => (
                    <SelectItem key={a} value={String(a)}>
                      {a}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Fyll i värdet för de perioder nyckeltalet följs upp. Skriv gärna en rad om vad
                siffran beror på.
              </p>
              {perioder.map((p) => {
                const r = rad(p);
                const andrad = utkast[p] !== undefined;
                return (
                  <div
                    key={p}
                    className={
                      "space-y-2 rounded-lg border p-3 " +
                      (andrad ? "border-brand-red bg-brand-cream/40" : "border-border bg-muted/25")
                    }
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-32 font-sans text-sm font-semibold">
                        {PERIOD_LABEL[p]}
                      </div>
                      <div className="flex items-center gap-2">
                        <Label className="text-xs text-muted-foreground">Utfall</Label>
                        <TalInput
                          className="h-9 w-32 bg-card"
                          value={r.varde}
                          onChange={(e) => satt(p, { varde: e.target.value })}
                        />
                        {m.enhet_text && (
                          <span className="text-xs text-muted-foreground">{m.enhet_text}</span>
                        )}
                      </div>
                    </div>
                    <Textarea
                      rows={2}
                      className="bg-card"
                      value={r.kommentar}
                      onChange={(e) => satt(p, { kommentar: e.target.value })}
                      placeholder="Kommentar (frivilligt)"
                    />
                  </div>
                );
              })}
              <div className="flex justify-end">
                <Button
                  onClick={spara}
                  disabled={sparar || antalAndrade === 0}
                  className="bg-brand-red hover:bg-brand-red/90"
                >
                  <Save className="mr-1.5 h-4 w-4" />
                  {sparar ? "Sparar…" : "Spara"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </PageContent>
    </>
  );
}

function Fakta({ etikett, varde }: { etikett: string; varde: string }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{etikett}</div>
      <div className="font-serif">{varde}</div>
    </div>
  );
}
