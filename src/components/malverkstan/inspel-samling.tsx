import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  fetchInspel,
  laggInspel,
  taBortInspel,
  egnaInspelIds,
  sparaEgetInspel,
  glomEgetInspel,
  FRAGOR,
  type InspelTyp,
  type Planeringsinspel,
} from "@/lib/malverkstan";
import { Plus, Trash2, Users } from "lucide-react";

export { FRAGOR };

const RUBRIK: Record<InspelTyp, string> = {
  nulage: "Samla in: hur ser det ut hos oss idag?",
  onskat: "Samla in: hur vill vi ha det när året är slut?",
};

/**
 * Anonym insamling. Var och en svarar från sin egen telefon, inget namn
 * visas, och det går bra att hoppa över en fråga. Facilitatorn visar den
 * samlade bilden på skärmen och gruppen pratar om innehållet, inte om vem
 * som skrev vad.
 */
export function InspelSamling({
  sessionId,
  typ,
  userId,
}: {
  sessionId: string;
  typ: InspelTyp;
  userId: string | null;
}) {
  const qc = useQueryClient();
  const [utkast, setUtkast] = useState<Record<string, string>>({});
  const [egna, setEgna] = useState<string[]>(() => egnaInspelIds(sessionId));

  const inspel = useQuery({
    queryKey: ["malverkstan-inspel", sessionId],
    queryFn: () => fetchInspel(sessionId),
    refetchInterval: 5000,
  });

  const alla = (inspel.data ?? []).filter((i) => i.typ === typ);

  const invalidera = () => qc.invalidateQueries({ queryKey: ["malverkstan-inspel", sessionId] });

  const lagg = useMutation({
    mutationFn: (v: { text: string; nyckel: string }) =>
      laggInspel({
        session_id: sessionId,
        typ,
        text: v.text,
        pastaende_nyckel: v.nyckel,
      }),
    onSuccess: (id) => {
      if (id) {
        sparaEgetInspel(sessionId, id);
        setEgna((e) => [...e, id]);
      }
      invalidera();
    },
    onError: (e) =>
      toast.error("Kunde inte spara", { description: e instanceof Error ? e.message : undefined }),
  });

  const taBort = useMutation({
    mutationFn: (id: string) => taBortInspel(id),
    onSuccess: (_d, id) => {
      glomEgetInspel(sessionId, id);
      setEgna((e) => e.filter((x) => x !== id));
      invalidera();
    },
  });

  const skicka = (nyckel: string) => {
    const t = (utkast[nyckel] ?? "").trim();
    if (!t || !userId) return;
    lagg.mutate({ text: t, nyckel });
    setUtkast((u) => ({ ...u, [nyckel]: "" }));
  };

  const antalSvar = alla.length;
  const harSvar = alla.length > 0;

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-brand-red" />
          <h4 className="font-sans text-sm font-bold">{RUBRIK[typ]}</h4>
        </div>
        {antalSvar > 0 && (
          <span className="font-serif text-xs text-muted-foreground">{antalSvar} svar</span>
        )}
      </div>
      <p className="mt-2 font-serif text-sm text-muted-foreground">
        Svara från din egen telefon, med dina egna ord. Inget namn visas för de andra. Svara på det
        du har något att säga om, och hoppa över resten.
      </p>

      {userId ? (
        <div className="mt-3 space-y-3">
          {FRAGOR[typ].map((f) => (
            <div key={f.nyckel} className="rounded-lg border border-border bg-white p-3">
              <div className="font-sans text-sm font-bold">{f.fraga}</div>
              <p className="mt-0.5 font-serif text-xs text-muted-foreground">{f.hjalp}</p>
              <Textarea
                value={utkast[f.nyckel] ?? ""}
                onChange={(e) => setUtkast((u) => ({ ...u, [f.nyckel]: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    skicka(f.nyckel);
                  }
                }}
                rows={2}
                className="mt-2 bg-white"
              />
              <div className="mt-2 flex justify-end">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => skicka(f.nyckel)}
                  disabled={!(utkast[f.nyckel] ?? "").trim()}
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Skicka in
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 font-serif text-sm text-muted-foreground">
          Logga in för att lämna egna inspel.
        </p>
      )}

      {harSvar && (
        <div className="mt-4 rounded-lg border border-border bg-white p-3">
          <div className="font-sans text-xs font-bold uppercase tracking-wide text-muted-foreground">
            Den samlade bilden
          </div>
          <div className="mt-2 space-y-3">
            {[
              ...FRAGOR[typ].map((f) => ({
                nyckel: f.nyckel,
                fraga: f.fraga,
                svar: alla.filter((i) => i.pastaende_nyckel === f.nyckel),
              })),
              {
                nyckel: "__ovrigt",
                fraga: "Övrigt som lyfts",
                svar: alla.filter(
                  (i) => !i.pastaende_nyckel,
                ),
              },
            ].map((f) => {
              const svar = f.svar;
              if (svar.length === 0) return null;
              return (
                <div key={f.nyckel}>
                  <div className="font-sans text-sm font-bold">{f.fraga}</div>
                  <ul className="mt-1 space-y-1">
                    {svar.map((i: Planeringsinspel) => (
                      <li key={i.id} className="flex items-start justify-between gap-3">
                        <span className="font-serif text-sm">{i.text}</span>
                        {egna.includes(i.id) && (
                          <button
                            type="button"
                            onClick={() => taBort.mutate(i.id)}
                            className="mt-0.5 text-muted-foreground hover:text-brand-red"
                            aria-label="Ta bort mitt inspel"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
          <p className="mt-2 font-serif text-xs text-muted-foreground">
            Prata om bilden tillsammans och skriv sedan den gemensamma texten.
          </p>
        </div>
      )}
    </div>
  );
}
