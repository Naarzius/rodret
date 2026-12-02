import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Leaf } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { HallbarhetsbidragForslag } from "@/components/hallbarhetsbidrag-forslag";
import { HallbarhetAndraTanke } from "@/components/hallbarhet-andra-tanke";

type Mal = {
  id: string;
  har_hallbarhet?: boolean | null;
  hallbarhet_besvarad?: boolean | null;
  hallbarhetsomrade_id?: string | null;
  hallbarhet_bidrag?: string | null;
};

export function HallbarhetsPerspektiv({ mal, kanRedigera }: { mal: Mal; kanRedigera: boolean }) {
  const qc = useQueryClient();
  const omraden = useQuery({
    queryKey: ["hallbarhetsomrade", "lista"],
    queryFn: async () => {
      const { data, error } = await supabase.from("hallbarhetsomrade").select("id, namn").order("namn");
      if (error) throw error;
      return data ?? [];
    },
  });
  const [ja, setJa] = useState<boolean | null>(mal.har_hallbarhet ? true : mal.hallbarhet_besvarad ? false : null);
  const [omrade, setOmrade] = useState(mal.hallbarhetsomrade_id ?? "");
  const [text, setText] = useState(mal.hallbarhet_bidrag ?? "");
  const [sparar, setSparar] = useState(false);
  const [andraTanke, setAndraTanke] = useState(false);
  useEffect(() => {
    setJa(mal.har_hallbarhet ? true : mal.hallbarhet_besvarad ? false : null);
    setOmrade(mal.hallbarhetsomrade_id ?? "");
    setText(mal.hallbarhet_bidrag ?? "");
    setAndraTanke(false);
  }, [mal.id, mal.hallbarhet_besvarad, mal.har_hallbarhet, mal.hallbarhetsomrade_id, mal.hallbarhet_bidrag]);

  const omradesNamn = omraden.data?.find((o) => o.id === mal.hallbarhetsomrade_id)?.namn;
  const andrat = ja !== !!mal.har_hallbarhet || !mal.hallbarhet_besvarad || omrade !== (mal.hallbarhetsomrade_id ?? "") || text !== (mal.hallbarhet_bidrag ?? "");

  async function spara(nyttJa = !!ja) {
    if (nyttJa && !omrade) {
      toast.info("Välj ett hållbarhetsområde", { description: "Välj vilket område målet bidrar till, så sparar vi det." });
      return;
    }
    if (nyttJa && !text.trim()) {
      toast.info("Beskriv gärna på vilket sätt", { description: "Skriv några rader om hur målet har ett hållbarhetsperspektiv, så sparar vi det." });
      return;
    }
    setSparar(true);
    const upd = nyttJa
      ? { har_hallbarhet: true, hallbarhet_besvarad: true, hallbarhetsomrade_id: omrade, hallbarhet_bidrag: text.trim() }
      : { har_hallbarhet: false, hallbarhet_besvarad: true };
    const { error } = await supabase.from("verksamhetsmal").update(upd).eq("id", mal.id);
    setSparar(false);
    if (error) return toast.error("Kunde inte spara", { description: error.message });
    toast.success(nyttJa ? "Hållbarhetsperspektivet är sparat" : "Sparat");
    qc.invalidateQueries();
  }

  if (!kanRedigera) {
    if (!mal.har_hallbarhet) return null;
    return (
      <section className="rounded-lg border border-status-green/40 bg-status-green/5 p-4">
        <h3 className="flex items-center gap-2 font-sans text-sm font-semibold text-status-green">
          <Leaf className="h-4 w-4" /> Hållbarhetsperspektiv{omradesNamn ? ` · ${omradesNamn}` : ""}
        </h3>
        {mal.hallbarhet_bidrag ? (
          <p className="mt-2 whitespace-pre-line font-serif text-sm">{mal.hallbarhet_bidrag}</p>
        ) : (
          <p className="mt-2 font-serif text-sm text-muted-foreground">Ingen beskrivning ännu.</p>
        )}
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-status-green/40 bg-status-green/5 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-sans text-sm font-semibold">
          <Leaf className="h-4 w-4 text-status-green" /> Har målet ett hållbarhetsperspektiv?
        </h3>
        <div className="flex gap-2" role="radiogroup" aria-label="Har målet ett hållbarhetsperspektiv?">
          <Button type="button" size="sm" role="radio" aria-checked={ja === true} variant={ja === true ? "default" : "outline"} onClick={() => { setAndraTanke(false); setJa(true); }}>Ja</Button>
          <Button type="button" size="sm" role="radio" aria-checked={ja === false} variant={ja === false ? "default" : "outline"}
            onClick={() => setAndraTanke(true)}>Nej</Button>
        </div>
      </div>
      {ja === null && <p className="font-sans text-xs text-muted-foreground">Svara Ja eller Nej – frågan behöver besvaras innan målet skickas in.</p>}
      {andraTanke && <HallbarhetAndraTanke malId={mal.id} onNej={() => { setAndraTanke(false); setJa(false); void spara(false); }} onJa={(result) => { setAndraTanke(false); setJa(true); if (result?.omradeId) { setOmrade(result.omradeId); setText(result.forslag); } }} />}
      {ja && !andraTanke && (
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="font-sans text-xs font-semibold">Hållbarhetsområde</span>
            <select className="w-full rounded-md border bg-background px-3 py-2 font-sans text-sm" value={omrade} onChange={(e) => setOmrade(e.target.value)}>
              <option value="">Välj område…</option>
              {(omraden.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.namn}</option>)}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-sans text-xs font-semibold">På vilket sätt? Beskriv hur ni har tänkt.</span>
            <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)}
              placeholder="T.ex. hur målet påverkar miljö, social hållbarhet eller ekonomisk långsiktighet." />
          </label>
          <HallbarhetsbidragForslag malId={mal.id} omradeId={omrade} onVal={setText} />
          <div className="flex justify-end">
            <Button type="button" size="sm" disabled={sparar || !andrat} onClick={() => spara(true)}>Spara</Button>
          </div>
        </div>
      )}
    </section>
  );
}
