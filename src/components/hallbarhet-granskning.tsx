import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, ChevronDown, Leaf, Pencil, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { foreslaHallbarhetskoppling } from "@/lib/malhelhet.functions";

type Rad = { mal_id: string; status: string; ai_motivering: string | null; ai_citat: string | null; har_hallbarhet: boolean | null; hallbarhetsomrade_id: string | null };

export function HallbarhetGranskning({ ar, mal, enheter, omraden }: { ar: number; mal: { id: string; titel: string; enhet_id: string; har_hallbarhet: boolean }[]; enheter: { id: string; namn: string }[]; omraden: { id: string; titel: string }[] }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [andrar, setAndrar] = useState<string | null>(null);
  const [val, setVal] = useState<{ ja: boolean; omrade: string }>({ ja: true, omrade: "" });
  const [visaNej, setVisaNej] = useState(false);
  const [oppen, setOppen] = useState(false);
  const q = useQuery({
    queryKey: ["mal_hallbarhet_bedomning"],
    queryFn: async () => {
      const { data, error } = await supabase.from("mal_hallbarhet_bedomning").select("mal_id,status,ai_motivering,ai_citat,har_hallbarhet,hallbarhetsomrade_id");
      if (error) throw error;
      return (data ?? []) as Rad[];
    },
  });
  const malMap = new Map(mal.map((m) => [m.id, m]));
  const enhetNamn = new Map(enheter.map((e) => [e.id, e.namn]));
  const omrNamn = new Map(omraden.map((o) => [o.id, o.titel]));
  const rader = (q.data ?? []).filter((r) => malMap.has(r.mal_id) && !malMap.get(r.mal_id)!.har_hallbarhet);
  const forslag = rader.filter((r) => r.status === "forslag");
  const forslagJa = forslag.filter((r) => r.har_hallbarhet);
  const forslagNej = forslag.filter((r) => !r.har_hallbarhet);
  const godkanda = rader.filter((r) => r.status === "godkand" && r.har_hallbarhet).length;

  const kor = async () => {
    setBusy(true);
    try {
      const r = await foreslaHallbarhetskoppling({ data: { ar } });
      toast.success(r.antal ? `${r.ja} mål kan ha ett hållbarhetsperspektiv` : "Inga nya mål att bedöma", { description: r.antal ? "Gå igenom förslagen nedan och godkänn, ändra eller avvisa." : undefined });
      qc.invalidateQueries({ queryKey: ["mal_hallbarhet_bedomning"] });
    } catch (e) {
      toast.error("Förslagen kunde inte tas fram", { description: e instanceof Error ? e.message : undefined });
    } finally { setBusy(false); }
  };
  const satt = async (id: string, status: "godkand" | "avvisad", upd: { har_hallbarhet?: boolean; hallbarhetsomrade_id?: string | null } = {}) => {
    if (upd.har_hallbarhet && !upd.hallbarhetsomrade_id) return toast.info("Välj ett hållbarhetsområde", { description: "Välj vilket område målet bidrar till, så sparar vi bedömningen." });
    const { error } = await supabase.from("mal_hallbarhet_bedomning").update({ status, ...upd, bedomd_av: user?.id ?? null, bedomd_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("mal_id", id);
    if (error) return toast.error("Kunde inte spara", { description: error.message });
    setAndrar(null);
    qc.invalidateQueries({ queryKey: ["mal_hallbarhet_bedomning"] });
    qc.invalidateQueries({ queryKey: ["malhelhet", ar] });
  };

  const kort = (r: Rad) => {
    const m = malMap.get(r.mal_id)!;
    return (
      <li key={r.mal_id} className="rounded-lg border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{enhetNamn.get(m.enhet_id) ?? ""}</p>
            <p className="font-semibold">{m.titel}</p>
          </div>
          {r.har_hallbarhet && r.hallbarhetsomrade_id && <span className="rounded-full bg-status-green/10 px-2.5 py-0.5 text-xs font-semibold text-status-green">{omrNamn.get(r.hallbarhetsomrade_id)}</span>}
        </div>
        {r.ai_motivering && <p className="mt-2 text-sm">{r.ai_motivering}</p>}
        {r.ai_citat && <blockquote className="mt-2 border-l-2 border-status-green pl-3 text-sm italic text-muted-foreground">”{r.ai_citat}”</blockquote>}
        {andrar === r.mal_id ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md bg-muted/50 p-3">
            <Button size="sm" variant={val.ja ? "default" : "outline"} onClick={() => setVal({ ...val, ja: true })}>Ja</Button>
            <Button size="sm" variant={!val.ja ? "default" : "outline"} onClick={() => setVal({ ...val, ja: false })}>Nej</Button>
            {val.ja && <select className="rounded-md border bg-background px-2 py-1.5 text-sm" value={val.omrade} onChange={(e) => setVal({ ...val, omrade: e.target.value })}>
              <option value="">Välj område…</option>{omraden.map((o) => <option key={o.id} value={o.id}>{o.titel}</option>)}</select>}
            <Button size="sm" onClick={() => satt(r.mal_id, "godkand", { har_hallbarhet: val.ja, hallbarhetsomrade_id: val.ja ? val.omrade || null : null })}>Spara</Button>
            <Button size="sm" variant="ghost" onClick={() => setAndrar(null)}>Avbryt</Button>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => satt(r.mal_id, "godkand")}><Check className="mr-1 h-4 w-4" />Godkänn</Button>
            <Button size="sm" variant="outline" onClick={() => { setVal({ ja: !!r.har_hallbarhet, omrade: r.hallbarhetsomrade_id ?? "" }); setAndrar(r.mal_id); }}><Pencil className="mr-1 h-4 w-4" />Ändra</Button>
            <Button size="sm" variant="ghost" onClick={() => satt(r.mal_id, "avvisad")}><X className="mr-1 h-4 w-4" />Avvisa</Button>
          </div>
        )}
      </li>
    );
  };

  return (
    <section className="relative overflow-hidden rounded-xl border border-border bg-card p-6 shadow-sm">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-status-green" />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="flex items-center gap-2 text-lg font-bold"><Leaf className="h-5 w-5 text-status-green" />Granskarnas hållbarhetsbedömning</h2>
          <p className="mt-1 text-sm text-muted-foreground">Många mål skickades in innan frågan om hållbarhetsperspektiv fanns. Låt AI läsa de mål där enheten inte svarat Ja och föreslå en koppling. Inget räknas förrän en granskare har godkänt. Enhetens eget svar ändras aldrig.</p>
          <p className="mt-2 text-sm"><span className="font-semibold">{godkanda}</span> mål har fått hållbarhetsperspektiv av granskarna · <span className="font-semibold">{forslagJa.length}</span> förslag väntar</p>
        </div>
        <Button onClick={kor} disabled={busy} className="bg-status-green hover:bg-status-green/90"><Sparkles className="mr-2 h-4 w-4" />{busy ? "AI läser målen…" : "Låt AI föreslå hållbarhetskoppling"}</Button>
      </div>
      {busy && <p className="mt-3 text-xs text-muted-foreground">Det kan ta en eller ett par minuter.</p>}
      {forslag.length > 0 && (
        <Button variant="outline" className="mt-4" onClick={() => setOppen(!oppen)} aria-expanded={oppen}>
          <ChevronDown className={`mr-2 h-4 w-4 transition-transform ${oppen ? "rotate-180" : ""}`} />{oppen ? "Fäll ihop förslagen" : `Visa förslagen (${forslagJa.length})`}
        </Button>
      )}
      {oppen && forslagJa.length > 0 && <ul className="mt-5 grid gap-3 lg:grid-cols-2">{forslagJa.map(kort)}</ul>}
      {oppen && forslagNej.length > 0 && (
        <div className="mt-4">
          <Button variant="ghost" size="sm" onClick={() => setVisaNej(!visaNej)}>{visaNej ? "Dölj" : "Visa"} {forslagNej.length} mål där AI inte ser något hållbarhetsperspektiv</Button>
          {visaNej && <ul className="mt-3 grid gap-3 lg:grid-cols-2">{forslagNej.map(kort)}</ul>}
        </div>
      )}
    </section>
  );
}
