import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Leaf, Pencil, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { foreslaHallbarhetskoppling } from "@/lib/malhelhet.functions";

export type HbRad = { mal_id: string; status: string; ai_motivering: string | null; ai_citat: string | null; har_hallbarhet: boolean | null; hallbarhetsomrade_id: string | null };

export function useHbBedomningar() {
  return useQuery({
    queryKey: ["mal_hallbarhet_bedomning"],
    queryFn: async () => {
      const { data, error } = await supabase.from("mal_hallbarhet_bedomning").select("mal_id,status,ai_motivering,ai_citat,har_hallbarhet,hallbarhetsomrade_id");
      if (error) throw error;
      return (data ?? []) as HbRad[];
    },
  });
}
export function useHbOmraden() {
  return useQuery({ queryKey: ["hallbarhetsomrade", "lista"], queryFn: async () => { const { data, error } = await supabase.from("hallbarhetsomrade").select("id, namn").order("namn"); if (error) throw error; return data ?? []; } });
}

/** Knapp: låt AI föreslå koppling för en enhets mål. */
export function HbForeslaKnapp({ ar, enhetId }: { ar: number; enhetId: string }) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return <Button variant="outline" className="border-status-green text-status-green" disabled={busy} onClick={async () => {
    setBusy(true);
    try {
      const r = await foreslaHallbarhetskoppling({ data: { ar, enhetId } });
      toast.success(r.antal ? `${r.ja} av enhetens mål kan ha ett hållbarhetsperspektiv` : "Inga nya mål att bedöma", { description: r.antal ? "Förslagen syns på varje målkort." : undefined });
      qc.invalidateQueries({ queryKey: ["mal_hallbarhet_bedomning"] });
    } catch (e) { toast.error("Förslagen kunde inte tas fram", { description: e instanceof Error ? e.message : undefined }); }
    finally { setBusy(false); }
  }}><Sparkles className="mr-2 h-4 w-4" />{busy ? "AI läser enhetens mål…" : "Låt AI föreslå hållbarhetskoppling"}</Button>;
}

/** Granskarens bedömning av ett mål där enheten inte svarat Ja. */
export function MalHallbarhetForslag({ malId }: { malId: string }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const q = useHbBedomningar();
  const omr = useHbOmraden();
  const [andrar, setAndrar] = useState(false);
  const [val, setVal] = useState({ ja: true, omrade: "" });
  const r = q.data?.find((x) => x.mal_id === malId);
  if (!r) return null;
  const namn = (id: string | null) => omr.data?.find((o) => o.id === id)?.namn;
  const satt = async (status: "godkand" | "avvisad" | "forslag", upd: { har_hallbarhet?: boolean; hallbarhetsomrade_id?: string | null } = {}) => {
    if (upd.har_hallbarhet && !upd.hallbarhetsomrade_id) return toast.info("Välj ett hållbarhetsområde", { description: "Välj vilket område målet bidrar till, så sparar vi bedömningen." });
    const { error } = await supabase.from("mal_hallbarhet_bedomning").update({ status, ...upd, bedomd_av: status === "forslag" ? null : user?.id ?? null, bedomd_at: status === "forslag" ? null : new Date().toISOString(), updated_at: new Date().toISOString() }).eq("mal_id", malId);
    if (error) return toast.error("Kunde inte spara", { description: error.message });
    setAndrar(false);
    qc.invalidateQueries({ queryKey: ["mal_hallbarhet_bedomning"] });
    qc.invalidateQueries({ queryKey: ["malhelhet"] });
  };
  const beslut = r.status !== "forslag";
  return (
    <div className="space-y-2 rounded-lg border border-status-green/40 bg-status-green/5 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-semibold"><Leaf className="h-4 w-4 text-status-green" />Hållbarhet – granskarnas bedömning</h4>
        <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold">
          {r.status === "forslag" ? "AI-förslag att bedöma" : r.status === "avvisad" ? "Avvisat" : r.har_hallbarhet ? `Godkänt · ${namn(r.hallbarhetsomrade_id) ?? ""}` : "Godkänt: inget hållbarhetsperspektiv"}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">Enheten har inte angett ett hållbarhetsperspektiv. {r.status === "forslag" ? (r.har_hallbarhet ? `AI föreslår: ${namn(r.hallbarhetsomrade_id) ?? "–"}.` : "AI ser inget tydligt hållbarhetsperspektiv.") : ""}</p>
      {r.ai_motivering && <p className="text-sm">{r.ai_motivering}</p>}
      {r.ai_citat && <blockquote className="border-l-2 border-status-green pl-3 text-sm italic text-muted-foreground">”{r.ai_citat}”</blockquote>}
      {andrar ? (
        <div className="flex flex-wrap items-center gap-2 rounded-md bg-card p-3">
          <Button size="sm" variant={val.ja ? "default" : "outline"} onClick={() => setVal({ ...val, ja: true })}>Ja</Button>
          <Button size="sm" variant={!val.ja ? "default" : "outline"} onClick={() => setVal({ ...val, ja: false })}>Nej</Button>
          {val.ja && <select aria-label="Hållbarhetsområde" className="rounded-md border bg-background px-2 py-1.5 text-sm" value={val.omrade} onChange={(e) => setVal({ ...val, omrade: e.target.value })}><option value="">Välj område…</option>{(omr.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.namn}</option>)}</select>}
          <Button size="sm" onClick={() => satt("godkand", { har_hallbarhet: val.ja, hallbarhetsomrade_id: val.ja ? val.omrade || null : null })}>Spara</Button>
          <Button size="sm" variant="ghost" onClick={() => setAndrar(false)}>Avbryt</Button>
        </div>
      ) : beslut ? (
        <Button size="sm" variant="ghost" onClick={() => satt("forslag")}>Ångra beslut</Button>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => satt("godkand")}><Check className="mr-1 h-4 w-4" />Godkänn</Button>
          <Button size="sm" variant="outline" onClick={() => { setVal({ ja: !!r.har_hallbarhet, omrade: r.hallbarhetsomrade_id ?? "" }); setAndrar(true); }}><Pencil className="mr-1 h-4 w-4" />Ändra</Button>
          <Button size="sm" variant="ghost" onClick={() => satt("avvisad")}><X className="mr-1 h-4 w-4" />Avvisa</Button>
        </div>
      )}
    </div>
  );
}
