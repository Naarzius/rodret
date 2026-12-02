import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Unlock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { usePermissions } from "@/hooks/use-permissions";

export function OppnaMalKomplettering({ malId, version }: { malId: string; version: string }) {
  const perm = usePermissions();
  const qc = useQueryClient();
  const [oppet, setOppet] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  if (!perm.isGranskare) return null;
  async function oppna() {
    if (!text.trim()) return;
    setBusy(true);
    const r = await supabase.from("verksamhetsmal").update({ status: "avvisad", avvisad_kommentar: text.trim(), granskad_at: new Date().toISOString() })
      .eq("id", malId).eq("status", "godkand").eq("updated_at", version).select("id").single();
    setBusy(false);
    if (r.error) { toast.error("Kunde inte öppna målet", { description: r.error.message }); await qc.invalidateQueries(); return; }
    toast.success("Målet är öppet för komplettering");
    setOppet(false);
    await qc.invalidateQueries();
  }
  return oppet ? (
    <div className="space-y-2">
      <Textarea aria-label="Vad behöver kompletteras?" value={text} onChange={(e) => setText(e.target.value)} placeholder="Vad behöver chefen komplettera?" />
      <div className="flex gap-2"><Button size="sm" disabled={busy || !text.trim()} onClick={oppna}>Öppna för komplettering</Button><Button size="sm" variant="ghost" onClick={() => setOppet(false)}>Avbryt</Button></div>
    </div>
  ) : <Button variant="outline" size="sm" onClick={() => setOppet(true)}><Unlock className="mr-2 h-4 w-4" />Öppna för komplettering</Button>;
}