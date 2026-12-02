import { useMemo, useState } from "react";
import { useStegHistorik } from "@/hooks/use-steg-historik";
import { useQuery } from "@tanstack/react-query";
import { MessageSquare, Check, ArrowLeft, ChevronRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MalChatt, tidSedan } from "@/components/mal-chatt";
import { MalUnderlagPanel } from "@/components/mal-underlag-panel";
import { useChefSvar } from "@/hooks/use-chefsvar";
import { usePermissions } from "@/hooks/use-permissions";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

type Trad = {
  malId: string;
  titel: string;
  senastText: string | null;
  senastNamn: string | null;
  senastTid: string | null;
  olasta: number;
  notisIds: string[];
};

/** Chattpanel med en inbox – ett kort per mål man har dialog kring. */
export function NyaSvarPanel({ ar, inline = false }: { ar?: number; inline?: boolean } = {}) {
  const { svar: allaSvar, markeraLast, markeraAllaLasta } = useChefSvar();
  const { userId, isGranskare } = usePermissions();
  const { user } = useAuth();
  const [sok, setSok] = useState("");
  const [baraNya, setBaraNya] = useState(false);
  const [aktivMal, setAktivMal] = useState<{ id: string; titel: string } | null>(null);
  const [aktivEnhet, setAktivEnhet] = useState<{ id: string; namn: string } | null>(null);
  const stangEnhet = useStegHistorik(!!aktivEnhet, () => setAktivEnhet(null));
  const stangMal = useStegHistorik(!!aktivMal, () => setAktivMal(null));

  // Alla enheter med mål, och deras mål
  const malPerEnhet = useQuery({
    queryKey: ["granskning-mal-per-enhet", ar ?? "alla"],
    enabled: isGranskare,
    queryFn: async () => {
      const [{ data: mal }, { data: org }] = await Promise.all([
        supabase.from("verksamhetsmal").select("id, titel, enhet_id, ar").order("titel").then((r) => ({ data: (r.data ?? []).filter((m) => !ar || m.ar === ar) })),
        supabase.from("organisationsenhet").select("id, namn, sortering").order("sortering"),
      ]);
      const namn = new Map((org ?? []).map((o) => [o.id, o.namn as string]));
      const map = new Map<string, { id: string; namn: string; mal: { id: string; titel: string }[] }>();
      for (const m of mal ?? []) {
        const e = map.get(m.enhet_id) ?? { id: m.enhet_id, namn: namn.get(m.enhet_id) ?? "Enhet", mal: [] };
        e.mal.push({ id: m.id, titel: m.titel as string });
        map.set(m.enhet_id, e);
      }
      return [...map.values()].sort((a, b) => a.namn.localeCompare(b.namn, "sv"));
    },
  });

  const userNamn =
    (user?.user_metadata?.namn as string | undefined) ??
    (user?.email ? user.email.split("@")[0] : "") ??
    "";

  // Alla dialoger (inte bara olästa) – en tråd per mål
  const dialoger = useQuery({
    queryKey: ["granskning-dialoger"],
    enabled: isGranskare,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("mal_kommentar")
        .select("id, mal_id, meddelande, forfattare_namn, created_at")
        .eq("typ", "kommentar")
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      const rader = data ?? [];
      const malIds = [...new Set(rader.map((r) => r.mal_id))];
      if (malIds.length === 0) return [] as Trad[];
      const { data: mal } = await supabase
        .from("verksamhetsmal")
        .select("id, titel")
        .in("id", malIds);
      const titlar = new Map((mal ?? []).map((m) => [m.id, m.titel as string]));
      const map = new Map<string, Trad>();
      for (const r of rader) {
        if (map.has(r.mal_id)) continue; // första = senaste
        map.set(r.mal_id, {
          malId: r.mal_id,
          titel: titlar.get(r.mal_id) ?? "Mål",
          senastText: r.meddelande,
          senastNamn: r.forfattare_namn,
          senastTid: r.created_at as string,
          olasta: 0,
          notisIds: [],
        });
      }
      return [...map.values()];
    },
  });

  const malIdsAr = useMemo(
    () => new Set((malPerEnhet.data ?? []).flatMap((e) => e.mal.map((m) => m.id))),
    [malPerEnhet.data],
  );
  const svar = allaSvar.filter((s) => !ar || (s.mal_id && malIdsAr.has(s.mal_id)));
  const antal = svar.length;

  const tradar = useMemo(() => {
    const map = new Map<string, Trad>();
    for (const t of dialoger.data ?? []) if (!ar || malIdsAr.has(t.malId)) map.set(t.malId, { ...t });
    for (const s of svar) {
      if (!s.mal_id) continue;
      const t = map.get(s.mal_id) ?? {
        malId: s.mal_id,
        titel: s.titel,
        senastText: s.meddelande,
        senastNamn: null,
        senastTid: s.created_at,
        olasta: 0,
        notisIds: [],
      };
      t.olasta += 1;
      t.notisIds = [...t.notisIds, s.id];
      map.set(s.mal_id, t);
    }
    return [...map.values()].sort((a, b) => {
      if (a.olasta !== b.olasta) return b.olasta - a.olasta;
      return (b.senastTid ?? "").localeCompare(a.senastTid ?? "");
    });
  }, [dialoger.data, svar, ar, malIdsAr]);

  const tradPerMal = new Map(tradar.map((t) => [t.malId, t]));
  const enheter = (malPerEnhet.data ?? []).map((e) => ({
    ...e,
    olasta: e.mal.reduce((n, m) => n + (tradPerMal.get(m.id)?.olasta ?? 0), 0),
    senast: e.mal.map((m) => tradPerMal.get(m.id)?.senastTid ?? "").sort().pop() ?? "",
  }));
  const valdEnhet = aktivEnhet ? enheter.find((e) => e.id === aktivEnhet.id) : null;

  if (!isGranskare) return null;

  const visadeEnheter = enheter.filter((e) => (!baraNya || e.olasta > 0) && (!sok.trim() || `${e.namn} ${e.mal.map((m) => m.titel).join(" ")}`.toLocaleLowerCase("sv").includes(sok.trim().toLocaleLowerCase("sv"))));

  return (
    <section aria-label="Måldialoger" className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
        <div className="flex min-w-0 items-start gap-3">
          <MessageSquare className="mt-1 h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0"><h3 className="break-words text-lg font-bold">{aktivMal?.titel ?? aktivEnhet?.namn ?? "Enheter och målsamtal"}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{aktivMal ? aktivEnhet?.namn : `${enheter.length} enheter · ${tradar.length} pågående målsamtal · ${antal} nya svar`}</p>
          </div>
        </div>
      </div>
      {!aktivMal && <div className="flex flex-wrap items-center gap-3 border-b border-border bg-muted/30 p-4">
        <div className="relative min-w-0 flex-1"><Search aria-hidden className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Sök enhet eller mål" placeholder={aktivEnhet ? "Sök mål i enheten…" : "Sök enhet eller mål…"} value={sok} onChange={(e) => setSok(e.target.value)} className="h-11 bg-card pl-10" /></div>
        <Button variant={baraNya ? "secondary" : "outline"} aria-pressed={baraNya} onClick={() => setBaraNya((v) => !v)} className="min-h-11">Nya svar{antal > 0 ? ` (${antal})` : ""}</Button>
      </div>}
      <div className={inline ? "flex min-h-[440px] flex-col md:h-[min(820px,78dvh)]" : "flex min-h-[440px] flex-col"}>
          {aktivMal ? (
            <div className="grid flex-1 overflow-hidden lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <div className="overflow-y-auto border-b border-border bg-muted/20 lg:border-b-0 lg:border-r">
                <MalUnderlagPanel malId={aktivMal.id} />
              </div>
              <div className="flex min-h-[440px] flex-col overflow-hidden">
                <div className="border-b border-border px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Dialog med chefen</div>
            <MalChatt
              key={aktivMal.id}
              malId={aktivMal.id}
              userId={userId ?? ""}
              userNamn={userNamn}
              lankTill="granskning"
              motpartNamn="Chefen"
              onTillbaka={stangMal}
              onOppnaMal={() => {}}
            />
              </div>
            </div>
          ) : valdEnhet ? (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="border-b border-border px-5 py-2">
                <Button size="sm" variant="ghost" className="min-h-11 px-2 text-sm" onClick={stangEnhet}>
                  <ArrowLeft className="mr-1 h-3.5 w-3.5" /> Alla enheter
                </Button>
              </div>
              <p className="px-5 pt-4 text-sm text-muted-foreground">
                Mål i enheten
              </p>
              <div className="flex-1 divide-y divide-border overflow-y-auto px-5 py-3">
                {valdEnhet.mal.filter((m) => (!baraNya || (tradPerMal.get(m.id)?.olasta ?? 0) > 0) && (!sok.trim() || m.titel.toLocaleLowerCase("sv").includes(sok.trim().toLocaleLowerCase("sv")))).map((m) => {
                  const t = tradPerMal.get(m.id);
                  return (
                    <Button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setAktivMal({ id: m.id, titel: m.titel });
                        t?.notisIds.forEach((id) => markeraLast.mutate(id));
                      }}
                      variant="ghost" className="flex h-auto min-h-16 w-full items-center justify-start gap-3 rounded-none py-4 text-left hover:bg-muted/50"
                    >
                      <div className="min-w-0 flex-1">
                        <div className={`whitespace-normal text-sm ${t?.olasta ? "font-bold" : "font-medium"}`}>{m.titel}</div>
                        <p className="line-clamp-1 font-serif text-xs text-muted-foreground">
                          {t ? `${t.senastNamn ? `${t.senastNamn}: ` : ""}${t.senastText ?? ""}` : "Ingen dialog ännu"}
                        </p>
                      </div>
                      {t?.olasta ? (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">{t.olasta}</span>
                      ) : null}
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                    </Button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col overflow-hidden">
              {antal > 0 && (
                <div className="flex items-center justify-end border-b border-border px-5 py-2">
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => markeraAllaLasta.mutate()}>
                    <Check className="mr-1 h-3.5 w-3.5" />
                    Markera alla lästa
                  </Button>
                </div>
              )}
              <div className="flex-1 divide-y divide-border overflow-y-auto px-5 py-3">
                {visadeEnheter.map((e) => (
                  <Button
                    key={e.id}
                    type="button"
                    onClick={() => { setAktivEnhet({ id: e.id, namn: e.namn }); setSok(""); }}
                    variant="ghost" className="flex h-auto min-h-16 w-full items-center justify-start gap-3 rounded-none py-4 text-left hover:bg-muted/50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className={`whitespace-normal text-sm ${e.olasta ? "font-bold" : "font-medium"}`}>{e.namn}</div>
                      <p className="text-xs text-muted-foreground">
                        {e.mal.length} {e.mal.length === 1 ? "mål" : "mål"}
                        {e.senast ? ` · senast ${tidSedan(e.senast)}` : ""}
                      </p>
                    </div>
                    {e.olasta > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">{e.olasta}</span>
                    )}
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Button>
                ))}
                {visadeEnheter.length === 0 && (
                  <p className="py-3 font-serif text-sm text-muted-foreground">{malPerEnhet.isPending ? "Hämtar enheter och mål…" : "Inga enheter matchar ditt val."}</p>
                )}
              </div>
            </div>
          )}
      </div>
    </section>
  );
}
