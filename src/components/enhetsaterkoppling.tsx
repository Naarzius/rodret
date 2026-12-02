import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePermissions } from "@/hooks/use-permissions";
import { fetchProfiler } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Send, MessageSquare } from "lucide-react";
import { toast } from "sonner";

export function Enhetsaterkoppling({ enhetId, ar, alltid = false }: { enhetId: string; ar: number; alltid?: boolean }) {
  const perm = usePermissions();
  const qc = useQueryClient();
  const [svar, setSvar] = useState("");
  const [busy, setBusy] = useState(false);
  const meddelanden = useQuery({
    queryKey: ["enhetsaterkoppling", enhetId, ar],
    queryFn: async () => {
      const { data, error } = await supabase.from("enhetsgranskning_meddelande").select("*").eq("enhet_id", enhetId).eq("ar", ar).order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  async function skickaSvar() {
    if (!svar.trim()) return;
    setBusy(true);
    const { error } = await supabase.from("enhetsgranskning_meddelande").insert({ enhet_id: enhetId, ar, typ: "svar", meddelande: svar.trim() });
    setBusy(false);
    if (error) return toast.error("Kunde inte skicka svaret", { description: error.message });
    setSvar("");
    await qc.invalidateQueries({ queryKey: ["enhetsaterkoppling", enhetId, ar] });
    toast.success("Svaret är skickat");
  }
  if (!alltid && !meddelanden.isError && !meddelanden.data?.length) return null;
  return <section className="space-y-4 border-y border-border py-6">
    <h2 className="flex items-center gap-2 text-lg font-bold"><MessageSquare className="h-5 w-5 text-brand-teal" />Samlad återkoppling till enheten · {ar}</h2>
    {meddelanden.isError ? <p role="alert">Återkopplingen kunde inte läsas. <Button variant="outline" onClick={() => meddelanden.refetch()}>Försök igen</Button></p> : !meddelanden.data?.length ? <p className="text-sm text-muted-foreground">Ingen återkoppling har skickats ännu.</p> : <ol className="space-y-4">{meddelanden.data.map((m) => <li key={m.id} className="border-l-2 border-brand-teal pl-4">
      <div className="text-sm font-semibold">{m.typ === "aterkoppling" ? "Återkoppling" : "Svar från enheten"} · {profiler.data?.find((p) => p.id === m.forfattare_id)?.namn ?? "Medarbetare"}</div>
      <div className="mt-1 text-xs text-muted-foreground">{new Date(m.created_at).toLocaleString("sv-SE")}</div>
      <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">{m.meddelande}</p>
    </li>)}</ol>}
    {!!meddelanden.data?.length && perm.kanRedigeraMal(enhetId) && <div className="space-y-2"><Label htmlFor="enhet-svar">Svar till målgranskarna</Label><Textarea id="enhet-svar" value={svar} onChange={(e) => setSvar(e.target.value)} rows={3} /><Button onClick={skickaSvar} disabled={busy || !svar.trim()}><Send className="mr-2 h-4 w-4" />Skicka svar</Button></div>}
  </section>;
}