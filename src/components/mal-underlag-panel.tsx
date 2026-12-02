import { useQuery } from "@tanstack/react-query";
import { Target, Flag, Gauge, ListChecks, Leaf, Lightbulb } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { MalAndringar } from "@/components/mal-andringar";

const STATUS: Record<string, string> = {
  utkast: "Utkast",
  inskickad: "Inskickad för granskning",
  godkand: "Godkänd",
  avvisad: "Behöver kompletteras",
  aktiv: "Pågår",
  avslutad: "Avslutad",
};

function utanTaggar(html: string) {
  return html.replace(/<\/(p|div|li)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim();
}

function fmt(n: number | null) {
  return n == null ? "–" : n.toLocaleString("sv-SE");
}

/** Visar målets innehåll bredvid dialogen, så att granskaren ser vad feedbacken gäller. */
export function MalUnderlagPanel({ malId }: { malId: string }) {
  const q = useQuery({
    queryKey: ["mal-underlag-dialog", malId],
    queryFn: async () => {
      const { data: mal, error } = await supabase
        .from("verksamhetsmal")
        .select("id, titel, beskrivning, status, agare, affarsplansmal_id, har_hallbarhet, hallbarhet_bidrag, hallbarhetsomrade_id, inskickad_at, granskad_at")
        .eq("id", malId)
        .maybeSingle();
      if (error) throw error;
      if (!mal) return null;
      const [ap, ho, akt, matt] = await Promise.all([
        mal.affarsplansmal_id
          ? supabase.from("affarsplansmal").select("titel").eq("id", mal.affarsplansmal_id).maybeSingle()
          : Promise.resolve({ data: null }),
        mal.hallbarhetsomrade_id
          ? supabase.from("hallbarhetsomrade").select("namn").eq("id", mal.hallbarhetsomrade_id).maybeSingle()
          : Promise.resolve({ data: null }),
        supabase.from("aktivitet").select("id, titel, status, deadline").eq("mal_id", malId),
        supabase.from("matt").select("id, namn, enhet_text, malvarde, utgangsvarde, sortering, kommentar").eq("mal_id", malId).order("sortering"),
      ]);
      return {
        mal,
        affarsmal: (ap.data as { titel: string } | null)?.titel ?? null,
        omrade: (ho.data as { namn: string } | null)?.namn ?? null,
        aktiviteter: akt.data ?? [],
        matt: matt.data ?? [],
      };
    },
  });

  if (q.isLoading) return <div className="p-6 text-sm text-muted-foreground">Hämtar målet…</div>;
  const d = q.data;
  if (!d) return <div className="p-6 text-sm text-muted-foreground">Målet kunde inte visas.</div>;
  const { mal } = d;

  return (
    <div className="space-y-5 p-5 md:p-6">
      <MalAndringar malId={malId} inskickadAt={mal.inskickad_at} granskadAt={mal.granskad_at} />
      <div className="rounded-xl bg-primary/[0.06] p-4">
        <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-primary">
          <Lightbulb className="h-3.5 w-3.5" /> Så här ger du feedback
        </div>
        <p className="mt-1.5 text-sm leading-relaxed text-foreground/80">
          Läs igenom målet nedan. Fundera på om det är tydligt, mätbart och kopplat till affärsplanen. Skriv sedan din fråga eller feedback till chefen i rutan till höger.
        </p>
      </div>

      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold">{STATUS[mal.status] ?? mal.status}</span>
          {mal.agare && <span className="text-xs text-muted-foreground">Ansvarig: {mal.agare}</span>}
        </div>
      </div>

      <Avsnitt ikon={Flag} rubrik="Kopplat affärsmål">
        <p className="text-sm">{d.affarsmal ?? <span className="text-muted-foreground">Inget affärsmål valt</span>}</p>
      </Avsnitt>

      <Avsnitt ikon={Target} rubrik="Målformulering">
        {mal.beskrivning ? (
          <p className="whitespace-pre-wrap font-serif text-sm leading-relaxed">{utanTaggar(mal.beskrivning)}</p>
        ) : (
          <p className="text-sm text-muted-foreground">Ingen beskrivning ännu.</p>
        )}
      </Avsnitt>

      <Avsnitt ikon={Gauge} rubrik={`Nyckeltal (${d.matt.length})`}>
        {d.matt.length === 0 ? (
          <p className="text-sm text-muted-foreground">Inga nyckeltal ännu.</p>
        ) : (
          <ul className="space-y-2">
            {d.matt.map((m) => (
              <li key={m.id} className="rounded-lg border border-border p-3">
                <div className="text-sm font-medium">{m.namn}</div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Från {fmt(m.utgangsvarde)} till <span className="font-semibold text-foreground">{fmt(m.malvarde)}</span> {m.enhet_text ?? ""}
                </div>
                {m.kommentar && <p className="mt-1 text-xs italic text-muted-foreground">{m.kommentar}</p>}
              </li>
            ))}
          </ul>
        )}
      </Avsnitt>

      <Avsnitt ikon={ListChecks} rubrik={`Aktiviteter (${d.aktiviteter.length})`}>
        {d.aktiviteter.length === 0 ? (
          <p className="text-sm text-muted-foreground">Inga aktiviteter ännu.</p>
        ) : (
          <ul className="space-y-1.5">
            {d.aktiviteter.map((a) => (
              <li key={a.id} className="flex items-start gap-2 text-sm">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                <span className="flex-1">{a.titel}</span>
                {a.deadline && <span className="shrink-0 text-xs text-muted-foreground">{new Date(a.deadline).toLocaleDateString("sv-SE")}</span>}
              </li>
            ))}
          </ul>
        )}
      </Avsnitt>

      <Avsnitt ikon={Leaf} rubrik="Hållbarhet">
        {mal.har_hallbarhet ? (
          <div className="space-y-1 text-sm">
            <p className="font-medium">{d.omrade ?? "Område ej valt"}</p>
            {mal.hallbarhet_bidrag && <p className="font-serif text-muted-foreground">{mal.hallbarhet_bidrag}</p>}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Inget hållbarhetsperspektiv angivet.</p>
        )}
      </Avsnitt>
    </div>
  );
}

function Avsnitt({ ikon: Ikon, rubrik, children }: { ikon: typeof Target; rubrik: string; children: React.ReactNode }) {
  return (
    <section>
      <h4 className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        <Ikon className="h-3.5 w-3.5" /> {rubrik}
      </h4>
      {children}
    </section>
  );
}
