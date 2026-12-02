import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchVerksamhetsmalById, fetchMattForMal, fetchAktiviteterForMal } from "@/lib/data";
import { Stycken } from "@/components/stycken";

export function GranskningJamforelse({ malId }: { malId: string }) {
  const q = useQuery({ queryKey: ["granskning-jamforelse",malId], queryFn: async () => {
    const {data,error} = await supabase.from("mal_granskningsunderlag").select("*").eq("mal_id",malId).maybeSingle();
    if(error) throw error; return data;
  } });
  const mal = useQuery({queryKey:["mal",malId],queryFn:()=>fetchVerksamhetsmalById(malId)});
  const matt = useQuery({queryKey:["matt",malId],queryFn:()=>fetchMattForMal(malId)});
  const akt = useQuery({queryKey:["aktivitet",malId],queryFn:()=>fetchAktiviteterForMal(malId)});
  const gammal = q.data?.underlag;
  if(q.isError) return <p role="alert">Jämförelsen kunde inte läsas.</p>;
  if(!gammal || typeof gammal !== "object" || Array.isArray(gammal)) return <p className="text-xs text-muted-foreground">Jämförelseunderlag sparas nästa gång målet skickas tillbaka för ändring.</p>;
  const titel = typeof gammal['titel'] === "string" ? gammal['titel'] : "";
  const beskrivning = typeof gammal['beskrivning'] === "string" ? gammal['beskrivning'] : "";
  const tidigareMatt = Array.isArray(gammal['matt']) ? gammal['matt'] : [];
  const tidigareAkt = Array.isArray(gammal['aktiviteter']) ? gammal['aktiviteter'] : [];
  return <details className="rounded-lg border border-border bg-card p-4"><summary className="cursor-pointer font-semibold">Jämför med förra granskningen</summary><div className="mt-4 space-y-4 text-sm">
    <div className="grid gap-4 md:grid-cols-2"><div><h3 className="mb-2 font-semibold">Vid återlämning · {q.data && new Date(q.data.created_at).toLocaleDateString('sv-SE')}</h3><p className="font-semibold">{titel}</p><Stycken text={beskrivning} /></div><div><h3 className="mb-2 font-semibold">Nuvarande version</h3><p className="font-semibold">{mal.data?.titel}</p><Stycken text={mal.data?.beskrivning ?? ""} /></div></div>
    <p>Koppling till affärsmål: {gammal['affarsplansmal_id'] === mal.data?.affarsplansmal_id ? "oförändrad" : "ändrad"}</p>
    <h3 className="font-semibold">Nyckeltal vid återlämning</h3><ul className="space-y-2">{tidigareMatt.map((v,i) => v && typeof v === "object" && !Array.isArray(v) ? <li key={i}>{String(v['namn'] ?? "")} · {String(v['malvarde'] ?? "—")} {String(v['enhet_text'] ?? "")}</li> : null)}</ul><h3 className="font-semibold">Nyckeltal nu</h3><ul>{(matt.data ?? []).map((v) => <li key={v.id}>{v.namn} · {v.malvarde?.toLocaleString('sv-SE') ?? "—"} {v.enhet_text}</li>)}</ul>
    <h3 className="font-semibold">Aktiviteter vid återlämning</h3><ul className="space-y-2">{tidigareAkt.map((v,i) => v && typeof v === "object" && !Array.isArray(v) ? <li key={i}><strong>{String(v['titel'] ?? "")}</strong><Stycken text={String(v['beskrivning'] ?? "")} /></li> : null)}</ul><h3 className="font-semibold">Aktiviteter nu</h3><ul className="space-y-2">{(akt.data ?? []).map((v) => <li key={v.id}><strong>{v.titel}</strong><Stycken text={v.beskrivning ?? ""} /></li>)}</ul>
  </div></details>;
}