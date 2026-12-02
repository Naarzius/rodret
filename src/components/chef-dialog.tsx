import { Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, ChevronRight, X, XCircle, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { tidSedan } from "@/components/mal-chatt";
import { usePermissions } from "@/hooks/use-permissions";
import { supabase } from "@/integrations/supabase/client";

type Trad = {
  malId: string;
  titel: string;
  avvisad: boolean;
  senastText: string | null;
  senastNamn: string | null;
  senastTid: string | null;
  olasta: string[];
};

const NOTIS_TYPER = ["ny_kommentar", "mal_avvisad"];

/** Öppnar chefens dialog var som helst i Rodret. */
export function oppnaChefDialog() {
  window.dispatchEvent(new CustomEvent("oppna-chef-dialog"));
}

/**
 * Chefens motsvarighet till målgranskarnas chatt: en tråd per mål.
 * Poppar upp en ruta när något nytt har kommit, oavsett vilken sida man står på.
 */
export function ChefDialog() {
  const { userId, isGranskare, isImpersonating } = usePermissions();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [stangdFor, setStangdFor] = useState<string>("");

  useEffect(() => {
    const h = () => setOpen(true);
    window.addEventListener("oppna-chef-dialog", h);
    return () => window.removeEventListener("oppna-chef-dialog", h);
  }, []);

  const aktiv = !!userId && !isGranskare;

  const tradar = useQuery({
    queryKey: ["chef-dialog", userId],
    enabled: aktiv,
    refetchInterval: 60_000,
    queryFn: async (): Promise<Trad[]> => {
      if (!userId) return [];
      const [{ data: egna }, { data: ansv }, { data: notiser }] = await Promise.all([
        supabase.from("verksamhetsmal").select("id, titel, status").eq("skapad_av", userId),
        supabase.from("mal_ansvarig").select("mal_id").eq("user_id", userId),
        supabase
          .from("notifikation")
          .select("id, mal_id, typ")
          .eq("user_id", userId)
          .in("typ", NOTIS_TYPER)
          .is("last_at", null),
      ]);
      const extraIds = (ansv ?? []).map((a) => a.mal_id).filter((id) => !(egna ?? []).some((m) => m.id === id));
      let alla = egna ?? [];
      if (extraIds.length) {
        const { data } = await supabase.from("verksamhetsmal").select("id, titel, status").in("id", extraIds);
        alla = [...alla, ...(data ?? [])];
      }
      const ids = alla.map((m) => m.id);
      if (ids.length === 0) return [];
      const { data: komm } = await supabase
        .from("mal_kommentar")
        .select("mal_id, meddelande, forfattare_namn, created_at")
        .in("mal_id", ids)
        .order("created_at", { ascending: false })
        .limit(500);
      const senast = new Map<string, { meddelande: string; forfattare_namn: string | null; created_at: string }>();
      for (const k of komm ?? []) if (!senast.has(k.mal_id)) senast.set(k.mal_id, k as never);
      const res: Trad[] = [];
      for (const m of alla) {
        const s = senast.get(m.id);
        const avvisad = m.status === "avvisad";
        if (!s && !avvisad) continue;
        res.push({
          malId: m.id,
          titel: m.titel as string,
          avvisad,
          senastText: s?.meddelande ?? null,
          senastNamn: s?.forfattare_namn ?? null,
          senastTid: s?.created_at ?? null,
          olasta: (notiser ?? []).filter((n) => n.mal_id === m.id).map((n) => n.id),
        });
      }
      return res.sort((a, b) => {
        if (a.olasta.length !== b.olasta.length) return b.olasta.length - a.olasta.length;
        return (b.senastTid ?? "").localeCompare(a.senastTid ?? "");
      });
    },
  });

  // Uppdatera direkt när en ny notis kommer
  useEffect(() => {
    if (!aktiv) return;
    const ch = supabase
      .channel(`chef-dialog-${userId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifikation", filter: `user_id=eq.${userId}` },
        () => qc.invalidateQueries({ queryKey: ["chef-dialog"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [aktiv, userId, qc]);

  const markera = useMutation({
    mutationFn: async (ids: string[]) => {
      if (ids.length === 0 || isImpersonating) return;
      await supabase.from("notifikation").update({ last_at: new Date().toISOString() }).in("id", ids);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["chef-dialog"] });
      qc.invalidateQueries({ queryKey: ["notiser"] });
    },
  });

  const lista = tradar.data ?? [];
  const olastaIds = useMemo(() => lista.flatMap((t) => t.olasta), [lista]);
  const antal = olastaIds.length;
  const nyckel = olastaIds.slice().sort().join(",");
  const forsta = lista.find((t) => t.olasta.length > 0);

  if (!aktiv) return null;

  const visaPopup = antal > 0 && !open && stangdFor !== nyckel;

  return (
    <>
      {visaPopup && forsta && (
        <div className="fixed right-6 top-20 z-40 w-[min(22rem,calc(100vw-3rem))] animate-in fade-in slide-in-from-top-2 rounded-2xl border border-brand-red/30 bg-card p-4 shadow-lg">
          <div className="flex items-start gap-3">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-red text-primary-foreground">
              <MessageSquare className="h-4 w-4" />
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-card bg-foreground px-1 text-[10px] font-bold text-background">
                {antal}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-sans text-sm font-bold">
                {antal === 1 ? "Nytt meddelande från målgranskarna" : `${antal} nya meddelanden från målgranskarna`}
              </div>
              <p className="mt-0.5 line-clamp-2 font-serif text-sm text-muted-foreground">
                {forsta.titel}
                {forsta.senastText ? `: ${forsta.senastText}` : ""}
              </p>
              <Button size="sm" className="mt-3 h-8" asChild>
                <Link to="/mal/$malId" params={{ malId: forsta.malId }} onClick={() => { setStangdFor(nyckel); markera.mutate(forsta.olasta); }}>Öppna mål och dialog</Link>
              </Button>
            </div>
            <button
              type="button"
              onClick={() => setStangdFor(nyckel)}
              className="text-muted-foreground hover:text-foreground"
              aria-label="Stäng"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
          <SheetHeader className="border-b border-border px-5 py-4">
            <SheetTitle className="flex items-center gap-2 pr-8 font-sans text-lg font-extrabold">
              <MessageSquare className="h-5 w-5 shrink-0 text-brand-red" />
              <span className="truncate">Dialog om våra mål</span>
            </SheetTitle>
          </SheetHeader>

            <div className="flex flex-1 flex-col overflow-hidden">
              {antal > 0 && (
                <div className="flex items-center justify-end border-b border-border px-5 py-2">
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => markera.mutate(olastaIds)}>
                    <Check className="mr-1 h-3.5 w-3.5" /> Markera alla lästa
                  </Button>
                </div>
              )}
              <p className="px-5 pt-4 text-sm text-muted-foreground">
                Varje mål har en egen chatt med målgranskarna, så att samtalen hålls isär.
              </p>
              <div className="flex-1 divide-y divide-border overflow-y-auto px-5 py-3">
                {lista.map((t) => (
                  <Link
                    key={t.malId}
                    to="/mal/$malId"
                    params={{ malId: t.malId }}
                    onClick={() => { setOpen(false); markera.mutate(t.olasta); }}
                    className="flex w-full items-center gap-3 py-3 text-left hover:bg-muted/50"
                  >
                    {t.avvisad ? (
                      <XCircle className="h-4 w-4 shrink-0 text-brand-red" />
                    ) : (
                      <MessageSquare className="h-4 w-4 shrink-0 text-brand-teal" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className={`truncate text-sm ${t.olasta.length ? "font-bold" : "font-medium"}`}>{t.titel}</div>
                      <p className="line-clamp-1 font-serif text-xs text-muted-foreground">
                        {t.senastText
                          ? `${t.senastNamn ? `${t.senastNamn}: ` : ""}${t.senastText}`
                          : "Behöver kompletteras"}
                        {t.senastTid ? ` · ${tidSedan(t.senastTid)}` : ""}
                      </p>
                    </div>
                    {t.olasta.length > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1.5 text-[11px] font-bold text-primary-foreground">
                        {t.olasta.length}
                      </span>
                    )}
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </Link>
                ))}
                {lista.length === 0 && (
                  <p className="py-3 font-serif text-sm text-muted-foreground">Ingen dialog ännu.</p>
                )}
              </div>
            </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
