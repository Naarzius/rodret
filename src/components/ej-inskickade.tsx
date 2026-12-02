import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import { sv } from "date-fns/locale";
import { BellRing, Clock, ChevronDown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type Rad = { enhet_id: string; namn: string; antal_utkast: number; chefer: string | null; senast_paminnad: string | null };

export function EjInskickade({ ar }: { ar: number }) {
  const qc = useQueryClient();
  const [oppen, setOppen] = useState(false);
  const [skickar, setSkickar] = useState<string | null>(null);
  const q = useQuery({
    queryKey: ["enheter-utan-inskick", ar],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("enheter_utan_inskick", { _ar: ar });
      if (error) throw error;
      return (data ?? []) as Rad[];
    },
  });
  const paminn = async (r: Rad) => {
    setSkickar(r.enhet_id);
    const { data, error } = await supabase.rpc("paminn_enhet_skicka_in", { _enhet_id: r.enhet_id, _ar: ar });
    setSkickar(null);
    if (error) { toast.info(error.message); return; }
    toast.success(`Påminnelse skickad till ${data} ${data === 1 ? "person" : "personer"} på ${r.namn}.`);
    qc.invalidateQueries({ queryKey: ["enheter-utan-inskick", ar] });
  };
  const rader = q.data ?? [];
  const idag = (d: string | null) => !!d && Date.now() - new Date(d).getTime() < 20 * 3600 * 1000;
  return (
    <section aria-label="Enheter som inte har skickat in" className="relative overflow-hidden rounded-xl border border-border bg-card p-6 shadow-sm sm:p-7">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-brand-teal" />
      <button type="button" onClick={() => setOppen((v) => !v)} aria-expanded={oppen} className="flex w-full items-center justify-between gap-4 text-left">
        <span><span className="block text-xs font-semibold uppercase tracking-wider text-brand-teal">Inte inskickat ännu</span>
        <span className="mt-1 block text-xl font-bold">{q.isLoading ? "Hämtar enheter…" : `${rader.length} enheter har inte skickat in sina mål`}</span></span>
        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-teal">{oppen ? "Dölj" : "Visa enheter"}<ChevronDown className={oppen ? "h-4 w-4 rotate-180 transition-transform" : "h-4 w-4 transition-transform"} /></span>
      </button>
      {oppen && <p className="mt-1 text-sm text-muted-foreground">Enheter med utkast som inte skickats in, eller med chef men inga mål alls. Påminnelsen går till enhetschefen (eller vice chef om chef saknas) som notis i Rodret och mejl. Högst en påminnelse per enhet och dag.</p>}
      {oppen && rader.length > 0 && (
        <ul className="mt-5 divide-y divide-border rounded-lg border border-border">
          {rader.map((r) => (
            <li key={r.enhet_id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{r.namn}</p>
                <p className="text-sm text-muted-foreground">
                  {r.antal_utkast > 0 ? `${r.antal_utkast} utkast som inte skickats in` : "Inga mål registrerade"} · Chef: {r.chefer ?? "saknas i Rodret"}
                </p>
                {r.senast_paminnad && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" /> Påmind {formatDistanceToNow(new Date(r.senast_paminnad), { addSuffix: true, locale: sv })}</p>
                )}
              </div>
              <Button size="sm" variant="outline" disabled={!r.chefer || skickar === r.enhet_id || idag(r.senast_paminnad)} onClick={() => paminn(r)}>
                <BellRing className="mr-1.5 h-4 w-4" />
                {idag(r.senast_paminnad) ? "Påmind i dag" : skickar === r.enhet_id ? "Skickar…" : "Skicka påminnelse"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
