import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatDistanceToNow, format } from "date-fns";
import { sv } from "date-fns/locale";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Send, CheckCircle2, XCircle, RefreshCw, GitBranch } from "lucide-react";
import { cn } from "@/lib/utils";

type Event = {
  at: string;
  ikon: React.ReactNode;
  ton: "info" | "ok" | "warn" | "bad" | "muted";
  titel: string;
  detalj?: string;
};

const tonStyle: Record<Event["ton"], string> = {
  info: "bg-blue-100 text-blue-700 border-blue-300",
  ok: "bg-emerald-100 text-emerald-700 border-emerald-300",
  warn: "bg-amber-100 text-amber-700 border-amber-300",
  bad: "bg-red-100 text-red-700 border-red-300",
  muted: "bg-muted text-muted-foreground border-border",
};

export function GranskningTidslinje({
  malId,
  inskickadAt,
  granskadAt,
  status,
  avvisadKommentar,
}: {
  malId: string;
  inskickadAt: string | null;
  granskadAt: string | null;
  status: string;
  avvisadKommentar: string | null;
}) {
  const komm = useQuery({
    queryKey: ["granskning-tidslinje", malId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mal_kommentar")
        .select("id, created_at, meddelande, forfattare_namn, typ")
        .eq("mal_id", malId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const events: Event[] = [];

  if (inskickadAt) {
    events.push({
      at: inskickadAt,
      ikon: <Send className="h-3.5 w-3.5" />,
      ton: "info",
      titel: "Inskickat för granskning",
    });
  }

  for (const k of komm.data ?? []) {
    if (k.typ === "godkand") {
      events.push({
        at: k.created_at,
        ikon: <CheckCircle2 className="h-3.5 w-3.5" />,
        ton: "ok",
        titel: `Godkänt av ${k.forfattare_namn ?? "granskare"}`,
        detalj: k.meddelande,
      });
    } else if (k.typ === "avvisad") {
      events.push({
        at: k.created_at,
        ikon: <XCircle className="h-3.5 w-3.5" />,
        ton: "bad",
        titel: `Avvisat av ${k.forfattare_namn ?? "granskare"}`,
        detalj: k.meddelande,
      });
    } else if (k.meddelande?.startsWith("Begäran om komplettering")) {
      events.push({
        at: k.created_at,
        ikon: <RefreshCw className="h-3.5 w-3.5" />,
        ton: "warn",
        titel: `Komplettering begärd av ${k.forfattare_namn ?? "granskare"}`,
        detalj: k.meddelande,
      });
    }
    // Vanliga chattmeddelanden hör hemma i dialogen, inte i handläggningen.
  }


  // Om det finns avvisad-kommentar på mal-nivån men ingen kommentar-post täcker det:
  if (avvisadKommentar && !events.some((e) => e.detalj === avvisadKommentar)) {
    events.push({
      at: granskadAt ?? new Date().toISOString(),
      ikon: <XCircle className="h-3.5 w-3.5" />,
      ton: status === "avvisad" ? "bad" : "warn",
      titel: status === "avvisad" ? "Målet avvisades" : "Komplettering begärd",
      detalj: avvisadKommentar,
    });
  }

  events.sort((a, b) => a.at.localeCompare(b.at));

  return (
    <Card className="border-border/70">
      <CardHeader className="flex-row items-center gap-2 space-y-0 pb-3">
        <GitBranch className="h-4 w-4 text-brand-red" />
        <CardTitle className="text-base">Handläggning</CardTitle>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <p className="font-serif text-sm italic text-muted-foreground">
            Målet är inte inskickat än – ingen handläggning att visa.
          </p>
        ) : (
          <ol className="relative space-y-3 border-l-2 border-border pl-6">
            {events.map((e, i) => (
              <li key={i} className="relative">
                <span className={cn(
                  "absolute -left-[31px] top-0 flex h-6 w-6 items-center justify-center rounded-full border-2",
                  tonStyle[e.ton],
                )}>
                  {e.ikon}
                </span>
                <div className="text-sm font-semibold text-foreground">{e.titel}</div>
                <div className="text-[11px] text-muted-foreground">
                  {format(new Date(e.at), "d MMM yyyy HH:mm", { locale: sv })}
                  {" · "}
                  {formatDistanceToNow(new Date(e.at), { addSuffix: true, locale: sv })}
                </div>
                {e.detalj && (
                  <div className="mt-1 whitespace-pre-wrap rounded border border-border bg-muted/30 p-2 text-xs text-foreground/80">
                    {e.detalj}
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
