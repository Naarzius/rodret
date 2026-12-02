import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { usePermissions } from "@/hooks/use-permissions";
import { ListChecks } from "lucide-react";
import { useAktivtAr } from "@/lib/verksamhetsar";

type Akt = { id: string; titel: string; status: string; deadline: string | null; mal_id: string };
type Upp = { id: string; text: string; klar: boolean; deadline: string | null; mal_id: string };

/** Det inloggade användaren är ansvarig för: aktiviteter och uppgifter, med avbockning. */
export function MinaUppgifterKort() {
  const perm = usePermissions();
  const uid = perm.userId;
  const AR = useAktivtAr();
  const qc = useQueryClient();
  const [visaKlara, setVisaKlara] = useState(false);
  const data = useQuery({
    queryKey: ["mina-uppgifter", uid, AR],
    enabled: !!uid,
    queryFn: async () => {
      const [akt, upp] = await Promise.all([
        supabase.from("aktivitet").select("id, titel, status, deadline, mal_id").eq("ansvarig_user_id", uid!),
        supabase.from("mal_uppgift").select("id, text, klar, deadline, mal_id").eq("ansvarig_user_id", uid!),
      ]);
      const allaAkt = (akt.data ?? []) as Akt[];
      const allaUpp = (upp.data ?? []) as Upp[];
      const ids = [...new Set([...allaAkt, ...allaUpp].map((x) => x.mal_id))];
      const mal = ids.length
        ? ((await supabase.from("verksamhetsmal").select("id, titel").in("id", ids).eq("ar", AR)).data ?? [])
        : [];
      // Bara det aktiva verksamhetsårets mål.
      const arsMal = new Set(mal.map((m) => m.id));
      const aktiviteter = allaAkt.filter((a) => arsMal.has(a.mal_id));
      const uppgifter = allaUpp.filter((u) => arsMal.has(u.mal_id));
      return { aktiviteter, uppgifter, malNamn: new Map(mal.map((m) => [m.id, m.titel])) };
    },
  });
  const uppdatera = () => qc.invalidateQueries({ queryKey: ["mina-uppgifter"] });
  const bockaAktivitet = async (a: Akt) => {
    const { error } = await supabase.rpc("klarmarkera_min_aktivitet", {
      _aktivitet_id: a.id,
      _klar: a.status !== "klar",
    });
    if (error) toast.error("Kunde inte spara", { description: error.message });
    uppdatera();
  };

  const bockaUppgift = async (u: Upp) => {
    const klar = !u.klar;
    const { error } = await supabase
      .from("mal_uppgift")
      .update({ klar, klar_at: klar ? new Date().toISOString() : null })
      .eq("id", u.id);
    if (error) toast.error("Kunde inte spara", { description: error.message });
    uppdatera();
  };

  const d = data.data;
  const alla = [
    ...(d?.aktiviteter ?? []).map((a) => ({ typ: "akt" as const, a })),
    ...(d?.uppgifter ?? []).map((u) => ({ typ: "upp" as const, u })),
  ];
  const arKlar = (x: (typeof alla)[number]) => (x.typ === "akt" ? x.a.status === "klar" : x.u.klar);
  const oppna = alla.filter((x) => !arKlar(x));
  const klara = alla.filter(arKlar);

  if (!data.isLoading && alla.length === 0) return null;
  const kvar = oppna.length;
  const visade = visaKlara ? [...oppna, ...klara] : oppna;

  return (
    <Card className="mb-8">
      <CardContent className="p-5">
        <h2 className="mb-1 flex items-center gap-2 font-sans text-lg font-bold">
          <ListChecks className="h-5 w-5 text-brand-red" /> Det här är du ansvarig för
        </h2>
        <p className="mb-2 text-xs text-muted-foreground">
          {kvar > 0 ? `${kvar} kvar att göra · bocka av när något är klart` : "Allt är klart, bra jobbat!"}
        </p>
              <ul className="divide-y divide-border">
                {visade.map((x) => {
                  const klar = x.typ === "akt" ? x.a.status === "klar" : x.u.klar;
                  const titel = x.typ === "akt" ? x.a.titel : x.u.text;
                  const malId = x.typ === "akt" ? x.a.mal_id : x.u.mal_id;
                  const deadline = x.typ === "akt" ? x.a.deadline : x.u.deadline;
                  return (
                    <li key={(x.typ === "akt" ? x.a.id : x.u.id) + x.typ} className="flex items-start gap-3 py-3">
                      <Checkbox
                        className="mt-0.5"
                        checked={klar}
                        onCheckedChange={() => (x.typ === "akt" ? bockaAktivitet(x.a) : bockaUppgift(x.u))}
                        aria-label={`Bocka av ${titel}`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className={`font-serif text-sm ${klar ? "text-muted-foreground line-through" : ""}`}>
                          {titel}
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {x.typ === "akt" ? "Aktivitet" : "Uppgift"} · <Link to="/mal/$malId" params={{ malId }} className="hover:underline">{d?.malNamn.get(malId) ?? "Mål"}</Link>
                          {deadline ? ` · klar senast ${deadline}` : ""}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
        {klara.length > 0 && (
          <button
            type="button"
            onClick={() => setVisaKlara((v) => !v)}
            className="mt-2 text-xs text-muted-foreground hover:text-foreground hover:underline"
          >
            {visaKlara ? "Dölj avbockade" : `Visa avbockade (${klara.length})`}
          </button>
        )}
      </CardContent>
    </Card>
  );
}
