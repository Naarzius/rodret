import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Leaf } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useScope } from "@/lib/scope-context";
import { PageHeader, PageContent } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { rikTextTillPlain } from "@/lib/rik-text";

export const Route = createFileRoute("/_authenticated/hallbarhet/mal")({
  head: () => ({
    meta: [
      { title: "Mål med hållbarhetsperspektiv – Rodret" },
      { name: "description", content: "Se vilka mål som har ett hållbarhetsperspektiv och hur enheterna beskriver det." },
      { property: "og:title", content: "Mål med hållbarhetsperspektiv – Rodret" },
      { property: "og:description", content: "Enheternas beskrivningar av hållbarhet i sina mål." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Sida,
});

function Sida() {
  const { scopedEnhetIds } = useScope();
  const [ar, setAr] = useState<string>("alla");
  const [omrade, setOmrade] = useState<string>("alla");
  const q = useQuery({
    queryKey: ["hallbarhet-mal"],
    queryFn: async () => {
      const [m, o, e] = await Promise.all([
        supabase.from("verksamhetsmal").select("id, titel, ar, enhet_id, hallbarhetsomrade_id, hallbarhet_bidrag, hallbarhetsomrade2_id, hallbarhet_bidrag2").eq("har_hallbarhet", true),
        supabase.from("hallbarhetsomrade").select("id, namn").order("namn"),
        supabase.from("organisationsenhet").select("id, namn"),
      ]);
      if (m.error) throw m.error;
      return { mal: m.data ?? [], omraden: o.data ?? [], enheter: e.data ?? [] };
    },
  });
  const d = q.data;
  const omrNamn = (id: string | null) => d?.omraden.find((x) => x.id === id)?.namn;
  const enhNamn = (id: string | null) => d?.enheter.find((x) => x.id === id)?.namn ?? "—";
  const alla = (d?.mal ?? []).filter((m) => scopedEnhetIds.size === 0 || scopedEnhetIds.has(m.enhet_id as string));
  const arLista = [...new Set(alla.map((m) => m.ar))].sort((a, b) => b - a);
  const lista = alla
    .filter((m) => ar === "alla" || String(m.ar) === ar)
    .filter((m) => omrade === "alla" || m.hallbarhetsomrade_id === omrade || m.hallbarhetsomrade2_id === omrade)
    .sort((a, b) => enhNamn(a.enhet_id).localeCompare(enhNamn(b.enhet_id), "sv"));
  const utanText = lista.filter((m) => !rikTextTillPlain(m.hallbarhet_bidrag ?? "").trim() && !rikTextTillPlain(m.hallbarhet_bidrag2 ?? "").trim()).length;

  return (
    <>
      <PageHeader title="Mål med hållbarhetsperspektiv" />
      <PageContent>
        <p className="mb-4 max-w-2xl font-serif text-sm text-muted-foreground">
          Här samlas de mål där enheterna har svarat att målet har ett hållbarhetsperspektiv, och hur de beskriver det.
        </p>
        <div className="mb-4 flex flex-wrap items-center gap-3 font-sans text-sm">
          <select className="rounded-md border bg-background px-3 py-2" value={ar} onChange={(e) => setAr(e.target.value)} aria-label="År">
            <option value="alla">Alla år</option>
            {arLista.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select className="rounded-md border bg-background px-3 py-2" value={omrade} onChange={(e) => setOmrade(e.target.value)} aria-label="Hållbarhetsområde">
            <option value="alla">Alla hållbarhetsområden</option>
            {(d?.omraden ?? []).map((o) => <option key={o.id} value={o.id}>{o.namn}</option>)}
          </select>
          <span className="text-muted-foreground">{lista.length} mål{utanText ? ` · ${utanText} saknar beskrivning` : ""}</span>
        </div>
        {q.isLoading ? <p className="font-serif text-sm">Hämtar…</p> : lista.length === 0 ? (
          <p className="font-serif text-sm text-muted-foreground">Inga mål med hållbarhetsperspektiv i den här vyn ännu.</p>
        ) : (
          <div className="space-y-3">
            {lista.map((m) => {
              const t1 = rikTextTillPlain(m.hallbarhet_bidrag ?? "").trim();
              const t2 = rikTextTillPlain(m.hallbarhet_bidrag2 ?? "").trim();
              return (
                <Card key={m.id}>
                  <CardContent className="p-4 space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <Link to="/mal/$malId" params={{ malId: m.id }} className="font-sans font-semibold hover:underline">{m.titel}</Link>
                      <span className="font-sans text-xs text-muted-foreground">{enhNamn(m.enhet_id)} · {m.ar}</span>
                    </div>
                    {[[m.hallbarhetsomrade_id, t1], [m.hallbarhetsomrade2_id, t2]].filter(([id, t]) => id || t).map(([id, t], i) => (
                      <div key={i} className="font-serif text-sm">
                        {omrNamn(id) && <span className="mr-2 inline-flex items-center gap-1 font-sans text-xs font-semibold text-status-green"><Leaf className="h-3 w-3" />{omrNamn(id)}</span>}
                        {t ? <span className="whitespace-pre-line">{t}</span> : <span className="text-muted-foreground">Ingen beskrivning</span>}
                      </div>
                    ))}
                    {!m.hallbarhetsomrade_id && !m.hallbarhetsomrade2_id && !t1 && !t2 && (
                      <p className="font-serif text-sm text-muted-foreground">Ingen beskrivning ännu.</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </PageContent>
    </>
  );
}
