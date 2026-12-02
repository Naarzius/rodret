import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { hamtaDeltaSession, skickaInspelPublikt } from "@/lib/delta.functions";
import { FRAGOR, INSPEL_TYP_LABEL, type InspelTyp } from "@/lib/malverkstan";
import { Check, Loader2 } from "lucide-react";
import { NivaVagledning } from "@/components/malverkstan/niva-vagledning";

export const Route = createFileRoute("/delta/$sessionId")({
  component: DeltaSida,
  validateSearch: (s: Record<string, unknown>): { typ?: InspelTyp } =>
    s.typ === "nulage" || s.typ === "onskat" ? { typ: s.typ } : {},
  head: () => ({
    meta: [
      { title: "Svara i Målverkstaden | Rodret" },
      {
        name: "description",
        content: "Svara anonymt på frågorna i din enhets målverkstad, direkt från mobilen.",
      },
      { property: "og:title", content: "Svara i Målverkstaden" },
      {
        property: "og:description",
        content: "Svara anonymt på frågorna i din enhets målverkstad, direkt från mobilen.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function DeltaSida() {
  const { sessionId } = Route.useParams();
  const { typ: valdTyp } = Route.useSearch();
  const [utkast, setUtkast] = useState<Record<string, string>>({});
  const [skickade, setSkickade] = useState<string[]>([]);

  const session = useQuery({
    queryKey: ["delta-session", sessionId],
    queryFn: () => hamtaDeltaSession({ data: { sessionId } }),
    refetchInterval: 5000,
  });

  const skicka = useMutation({
    mutationFn: (v: { typ: InspelTyp; nyckel: string; text: string }) =>
      skickaInspelPublikt({ data: { sessionId, ...v } }),
    onSuccess: (res, v) => {
      if (!res.ok) {
        toast.error("Kunde inte skicka", { description: res.fel });
        void session.refetch();
        return;
      }
      setSkickade((s) => [...s, `${v.typ}:${v.nyckel}`]);
      setUtkast((u) => ({ ...u, [`${v.typ}:${v.nyckel}`]: "" }));
      toast.success("Tack, ditt svar är inskickat");
    },
    onError: (e) =>
      toast.error("Kunde inte skicka", {
        description: e instanceof Error ? e.message : undefined,
      }),
  });

  if (session.isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center p-6">
        <Loader2 className="h-6 w-6 animate-spin text-brand-red" />
      </main>
    );
  }

  const s = session.data;
  if (!s) {
    return (
      <main className="mx-auto max-w-lg p-6">
        <h1 className="font-sans text-xl font-bold">Målverkstaden hittades inte</h1>
        <p className="mt-2 font-serif text-muted-foreground">
          Kontrollera länken med den som leder dagen.
        </p>
      </main>
    );
  }

  const oppnaFragor = (valdTyp ? [valdTyp] : (["nulage", "onskat"] as InspelTyp[])).flatMap((typ) =>
    FRAGOR[typ]
      .filter((f) => s.oppna.includes(`${typ}:${f.nyckel}`))
      .map((f) => ({ typ, ...f })),
  );

  return (
    <main className="mx-auto max-w-lg space-y-5 p-5 pb-16">
      <header>
        <p className="font-sans text-xs font-bold uppercase tracking-wide text-brand-red">
          Målverkstaden
        </p>
        {s.enhet && (
          <p className="text-sm font-semibold uppercase tracking-wide text-primary">{s.enhet}</p>
        )}
        <h1 className="font-sans text-2xl font-bold">{s.titel}</h1>
        <p className="mt-1 font-serif text-sm text-muted-foreground">
          Dina svar är anonyma. Ingen ser vem som skrivit vad.
        </p>
      </header>

      <NivaVagledning />

      {oppnaFragor.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-6 text-center">
          <p className="font-serif text-muted-foreground">
            Ingen fråga är öppen just nu. Sidan uppdaterar sig själv när den som leder dagen öppnar
            nästa fråga.
          </p>
        </div>
      ) : (
        oppnaFragor.map((f) => {
          const nyckel = `${f.typ}:${f.nyckel}`;
          return (
            <section key={nyckel} className="rounded-xl border border-border bg-muted/25 p-4">
              <p className="font-sans text-xs font-bold uppercase tracking-wide text-muted-foreground">
                {INSPEL_TYP_LABEL[f.typ]}
              </p>
              <h2 id={`fraga-${nyckel}`} className="mt-1 font-sans text-lg font-bold">{f.fraga}</h2>
              <p className="mt-0.5 font-serif text-sm text-muted-foreground">{f.hjalp}</p>
              <Textarea
                aria-labelledby={`fraga-${nyckel}`}
                value={utkast[nyckel] ?? ""}
                onChange={(e) => setUtkast((u) => ({ ...u, [nyckel]: e.target.value }))}
                rows={4}
                className="mt-3 bg-card text-base"
              />
              <div className="mt-3 flex items-center justify-between gap-2">
                {skickade.includes(nyckel) ? (
                  <span className="flex items-center gap-1.5 font-serif text-xs text-status-green">
                    <Check className="h-4 w-4" /> Svar inskickat
                  </span>
                ) : (
                  <span className="font-serif text-xs text-muted-foreground">
                    Du kan skicka flera svar
                  </span>
                )}
                <Button
                  size="lg"
                  disabled={!(utkast[nyckel] ?? "").trim() || skicka.isPending}
                  onClick={() =>
                    skicka.mutate({ typ: f.typ, nyckel: f.nyckel, text: (utkast[nyckel] ?? "").trim() })
                  }
                >
                  Skicka in
                </Button>
              </div>
            </section>
          );
        })
      )}
    </main>
  );
}
