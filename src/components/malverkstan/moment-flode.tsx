import { useEffect, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  fetchInspel,
  laggInspel,
  taBortInspel,
  andraInspel,
  egnaInspelIds,
  sparaEgetInspel,
  glomEgetInspel,
  uppdateraSession,
  fragaNyckel,
  FRAGOR,
  type InspelTyp,
  type Planeringsinspel,
} from "@/lib/malverkstan";
import { DeltaQr } from "@/components/malverkstan/delta-qr";
import { ArrowLeft, ArrowRight, Check, Pencil, Trash2 } from "lucide-react";

type Delmoment = { rubrik: string; tid: string; gor: string };

const DELMOMENT: Record<InspelTyp, [Delmoment, Delmoment, Delmoment]> = {
  nulage: [
    {
      rubrik: "Skriv själv",
      tid: "10 min",
      gor: "Alla svarar på frågorna i sin egen mobil. Anonymt.",
    },
    { rubrik: "Titta tillsammans", tid: "10 min", gor: "Läs allas svar på storbilden och prata om dem." },
    { rubrik: "Skriv texten", tid: "10 min", gor: "Skriv en gemensam text om var ni står idag." },
  ],
  onskat: [
    {
      rubrik: "Skriv själv",
      tid: "10 min",
      gor: "Alla svarar på frågorna i sin egen mobil. Anonymt.",
    },
    { rubrik: "Titta tillsammans", tid: "10 min", gor: "Läs allas svar på storbilden och prata om dem." },
    { rubrik: "Skriv texten", tid: "10 min", gor: "Skriv en gemensam text om vart ni vill om ett år." },
  ],
};

/**
 * Tre delmoment i följd: skriv själv, titta tillsammans, skriv texten.
 * Ett moment i taget, så lite på skärmen som möjligt.
 */
export function MomentFlode({
  sessionId,
  typ,
  userId,
  onKlarSteg,
  klarStegLabel,
  kanRedigera = false,
  oppnaFragor = [],
  children,
}: {
  sessionId: string;
  typ: InspelTyp;
  userId: string | null;
  onKlarSteg?: () => void;
  klarStegLabel?: string;
  kanRedigera?: boolean;
  oppnaFragor?: string[];
  children: ReactNode;
}) {
  const [fas, setFas] = useState(0);
  const qc = useQueryClient();
  const [utkast, setUtkast] = useState<Record<string, string>>({});
  const [egna, setEgna] = useState<string[]>(() => egnaInspelIds(sessionId));


  // Öppna alla frågor för det här steget automatiskt, och stäng andra stegs frågor.
  const onskade = FRAGOR[typ].map((f) => fragaNyckel(typ, f.nyckel));
  const behoverSynk =
    oppnaFragor.some((x) => !x.startsWith(`${typ}:`)) ||
    onskade.some((n) => !oppnaFragor.includes(n));
  useEffect(() => {
    if (!kanRedigera || !behoverSynk) return;
    void uppdateraSession(sessionId, { oppna_fragor: onskade }).then(() =>
      qc.invalidateQueries({ queryKey: ["malverkstan-session", sessionId] }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kanRedigera, behoverSynk, sessionId, typ]);


  const inspel = useQuery({
    queryKey: ["malverkstan-inspel", sessionId],
    queryFn: () => fetchInspel(sessionId),
    refetchInterval: 5000,
  });
  const alla = (inspel.data ?? []).filter((i) => i.typ === typ);
  const mina = alla.filter((i) => egna.includes(i.id));

  const invalidera = () => qc.invalidateQueries({ queryKey: ["malverkstan-inspel", sessionId] });

  const lagg = useMutation({
    mutationFn: (v: { text: string; nyckel: string }) =>
      laggInspel({ session_id: sessionId, typ, text: v.text, pastaende_nyckel: v.nyckel }),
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

  const [redigerar, setRedigerar] = useState<string | null>(null);
  const [redigerText, setRedigerText] = useState("");
  const andra = useMutation({
    mutationFn: (v: { id: string; text: string }) => andraInspel(v.id, v.text),
    onSuccess: () => {
      setRedigerar(null);
      invalidera();
      toast.success("Svaret är ändrat");
    },
    onError: (e) =>
      toast.error("Kunde inte ändra", { description: e instanceof Error ? e.message : undefined }),
  });

  const skicka = (nyckel: string) => {
    const t = (utkast[nyckel] ?? "").trim();
    if (!t || !userId) return;
    lagg.mutate({ text: t, nyckel });
    setUtkast((u) => ({ ...u, [nyckel]: "" }));
  };

  const moment = DELMOMENT[typ];
  const aktuell = moment[fas]!;

  const huvudfragor = FRAGOR[typ].filter((f) => !f.sidofraga);
  const sidofragor = FRAGOR[typ].filter((f) => f.sidofraga);

  const grupper = [
    ...huvudfragor.map((f) => ({
      nyckel: f.nyckel,
      fraga: f.fraga,
      svar: alla.filter((i) => i.pastaende_nyckel === f.nyckel),
    })),
    {
      nyckel: "__ovrigt",
      fraga: "Övrigt",
      svar: alla.filter(
        (i) => !i.pastaende_nyckel,
      ),
    },
  ];
  const sidoSvar = alla.filter((i) => sidofragor.some((f) => f.nyckel === i.pastaende_nyckel));

  const kanAndra = (i: Planeringsinspel) => kanRedigera || egna.includes(i.id);
  const svarsBubbla = (i: Planeringsinspel) =>
    redigerar === i.id ? (
      <div key={i.id} className="flex w-full max-w-md flex-col gap-2 rounded-2xl border border-border bg-white p-3 shadow-sm">
        <Textarea value={redigerText} onChange={(e) => setRedigerText(e.target.value)} rows={3} className="bg-white" />
        <div className="flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={() => setRedigerar(null)}>Avbryt</Button>
          <Button
            size="sm"
            disabled={!redigerText.trim() || andra.isPending}
            onClick={() => andra.mutate({ id: i.id, text: redigerText.trim() })}
          >
            Spara
          </Button>
        </div>
      </div>
    ) : (
    <div
      key={i.id}
      className="flex max-w-md items-start gap-2 rounded-2xl border border-border bg-white px-4 py-2.5 font-serif text-base shadow-sm"
    >
      <span>{i.text}</span>
      {kanAndra(i) && (
        <>
          <button
            type="button"
            onClick={() => { setRedigerar(i.id); setRedigerText(i.text); }}
            className="mt-1 text-muted-foreground hover:text-foreground"
            aria-label="Ändra svaret"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => { if (window.confirm("Ta bort svaret?")) taBort.mutate(i.id); }}
            className="mt-1 text-muted-foreground hover:text-brand-red"
            aria-label="Ta bort svaret"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Var i momentet vi är */}
      <div className="flex items-center gap-2">
        {moment.map((m, i) => (
          <button
            key={m.rubrik}
            type="button"
            onClick={() => setFas(i)}
            aria-label={m.rubrik}
            className={`h-2 flex-1 rounded-full transition ${
              i === fas ? "bg-brand-red" : i < fas ? "bg-status-green" : "bg-muted"
            }`}
          />
        ))}
      </div>

      {/* Det här ska ni göra nu */}
      <div className="text-center">
        <p className="font-sans text-sm font-semibold uppercase tracking-wide text-brand-red">
          Steg {fas + 1} av 3 · {aktuell.tid}
        </p>
        <h3 className="mt-1 font-sans text-3xl font-bold leading-tight">{aktuell.rubrik}</h3>
        <p className="mx-auto mt-2 max-w-xl font-serif text-lg text-muted-foreground">
          {aktuell.gor}
        </p>
      </div>

      {fas === 0 && (
        <div className="space-y-5">
          <DeltaQr sessionId={sessionId} typ={typ} />

          {userId &&
            huvudfragor.map((f) => (
              <div key={f.nyckel} className="rounded-xl border border-border bg-muted/25 p-5">
                <h4 className="font-sans text-xl font-bold">{f.fraga}</h4>
                <p className="mt-1 font-serif text-sm text-muted-foreground">{f.hjalp}</p>
                <Textarea
                  value={utkast[f.nyckel] ?? ""}
                  onChange={(e) => setUtkast((u) => ({ ...u, [f.nyckel]: e.target.value }))}
                  rows={2}
                  className="mt-3 bg-white text-base"
                />
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="font-serif text-xs text-muted-foreground">
                    {mina.filter((i) => i.pastaende_nyckel === f.nyckel).length} egna svar
                  </span>
                  <Button
                    onClick={() => skicka(f.nyckel)}
                    disabled={!(utkast[f.nyckel] ?? "").trim()}
                  >
                    Skicka in
                  </Button>
                </div>
              </div>
            ))}

          {userId && sidofragor.length > 0 && (
            <div className="space-y-3 border-t border-border pt-5">
              {sidofragor.map((f) => (
                <div key={f.nyckel} className="rounded-lg bg-muted/40 p-4">
                  <h4 className="font-sans text-sm font-semibold text-muted-foreground">
                    {f.fraga}
                  </h4>
                  <p className="mt-0.5 font-serif text-xs text-muted-foreground">{f.hjalp}</p>
                  <Textarea
                    value={utkast[f.nyckel] ?? ""}
                    onChange={(e) => setUtkast((u) => ({ ...u, [f.nyckel]: e.target.value }))}
                    rows={2}
                    className="mt-2 bg-white text-sm"
                  />
                  <div className="mt-2 flex justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => skicka(f.nyckel)}
                      disabled={!(utkast[f.nyckel] ?? "").trim()}
                    >
                      Skicka in
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {fas === 1 && (
        <div className="space-y-5">
          {alla.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-5 text-center font-serif text-sm text-muted-foreground">
              Inga svar än.
            </p>
          ) : (
            grupper.map((g) =>
              g.svar.length === 0 ? null : (
                <div key={g.nyckel}>
                  <h4 className="font-sans text-xl font-bold">{g.fraga}</h4>
                  <div className="mt-3 flex flex-wrap gap-2">{g.svar.map(svarsBubbla)}</div>
                </div>
              ),
            )
          )}

          {sidoSvar.length > 0 && (
            <div className="mt-8 rounded-lg border border-dashed border-border bg-muted/30 p-4">
              <h4 className="font-sans text-base font-semibold text-muted-foreground">
                Utanför vår kontroll
              </h4>
              <p className="font-serif text-sm text-muted-foreground">
                Det här blir inga mål, men det är värt att veta om.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">{sidoSvar.map(svarsBubbla)}</div>
            </div>
          )}
        </div>
      )}

      {fas === 2 && <div>{children}</div>}

      <div className="flex items-center justify-between gap-2 border-t border-border pt-4">
        <Button variant="outline" onClick={() => setFas((f) => f - 1)} disabled={fas === 0}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Tillbaka
        </Button>
        {fas < 2 ? (
          <Button size="lg" onClick={() => setFas((f) => f + 1)}>
            Klar, {moment[fas + 1]!.rubrik.toLowerCase()}
            <ArrowRight className="ml-1.5 h-4 w-4" />
          </Button>
        ) : (
          onKlarSteg && (
            <Button size="lg" onClick={onKlarSteg}>
              <Check className="mr-1.5 h-4 w-4" />
              Klar, vidare till {klarStegLabel}
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          )
        )}
      </div>
    </div>
  );
}
