import { rikTextTillPlain } from "@/lib/rik-text";
import { IntrofilmRuta } from "@/components/introfilm";
import { MinBehorighetRuta } from "@/components/min-behorighet-ruta";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { DoBoardWidget } from "@/components/do-board";
import { MinaUppgifterKort } from "@/components/mina-uppgifter-kort";
import { NotisPanel } from "@/components/notis-bell";
import { useScope } from "@/lib/scope-context";
import { ReadOnlyBanner } from "@/components/scope-picker";
import {
  HemRutnat,
  HemPanel,
  useHemPaneler,
  scrollaTill,
  type RutaDef,
} from "@/components/hem-panel";

import {
  fetchAffarsplansmal,
  fetchMalomraden,
  fetchVerksamhetsmal,
  fetchUppfoljningarForPeriod,
  fetchEnhetUppfoljningarForPeriod,
  fetchEkonomikommentarerForPeriod,
  fetchOrganisationsenheter,
  raknaMaluppfyllelse,
  type Verksamhetsmal,
} from "@/lib/data";
import {
  fetchForsenadeAktiviteter,
  fetchForfallnaIkPoster,
  fetchKommandeKontroller,
  fetchAvvikelserUtanAtgard,
  type ForsenadAktivitet,
  type ForfallenIkPost,
  type KommandeKontroll,
  type ObehandladAvvikelse,
} from "@/lib/hem-insikter";
import { fetchDeadlines, dagarKvarTill, etikettFor, type PeriodDeadline } from "@/lib/deadlines";
import { aktuellPeriod as aktuellPeriodFranDeadlines } from "@/lib/aktuell-period";

import { laddaNerAffarsplanWord } from "@/lib/affarsplan-word";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { MalDialogHem } from "@/components/mal-dialog-hem";
import { Download, ShieldAlert, ListChecks, Inbox, Send } from "lucide-react";
import {
  Compass,
  FileText,
  ArrowRight,
  CheckCircle2,
  Target,
  PenLine,
  ShieldCheck,
  AlertCircle,
  User,
  MessageSquare,
  XCircle,
  ChevronDown,
  Clock,
  CalendarClock,
  Building2,
  Sparkles,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/hem")({
  head: () => ({ meta: [
    { title: "Hem – din överblick | Rodret" },
    { name: "description", content: "Överblick över enhetens mål, uppgifter och dialog med målgranskarna i Rodret." },
    { property: "og:title", content: "Hem – din överblick | Rodret" },
    { property: "og:description", content: "Enhetens mål, uppgifter och måldialog samlade i Rodret." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Hem,
});

import { useAktivtAr } from "@/lib/verksamhetsar";
import { HallbarhetHemKort } from "@/components/hallbarhet-hem-kort";

type MalMeddelande = {
  id: string;
  mal_id: string;
  mal_titel: string;
  forfattare_namn: string;
  meddelande: string;
  created_at: string;
};


// Kalenderfallback när inga deadlines finns registrerade.
// T1 = jan-apr, T2 = maj-aug, T3 = sep-dec
function aktuellPeriod(now = new Date()): { period: "T1" | "T2" | "T3"; deadline: Date; dagarKvar: number } {
  const m = now.getMonth(); // 0-11
  const y = now.getFullYear();
  let period: "T1" | "T2" | "T3";
  let deadline: Date;
  if (m <= 3) {
    period = "T1";
    deadline = new Date(y, 3, 30); // 30 april
  } else if (m <= 7) {
    period = "T2";
    deadline = new Date(y, 7, 31); // 31 augusti
  } else {
    period = "T3";
    deadline = new Date(y, 11, 31); // 31 december
  }
  const diff = deadline.getTime() - now.getTime();
  const dagarKvar = Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  return { period, deadline, dagarKvar };
}


type Notis = {
  id: string;
  typ: string;
  titel: string;
  meddelande: string | null;
  mal_id: string | null;
  last_at: string | null;
  created_at: string;
};

function Hem() {
  const AR = useAktivtAr();
  const { user } = useAuth();
  const perm = usePermissions();
  const { scope, scopedEnhetIds, scopeLabel } = useScope();
  // Effektiv användare – följer "Visa som" så att notiser/mina mål gäller den vy man ser.
  const effektivId = perm.userId;
  const profil = useQuery({
    queryKey: ["profil-hem", effektivId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("namn, epost")
        .eq("id", effektivId!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!effektivId && perm.isImpersonating,
  });
  const fullNamn = perm.isImpersonating
    ? profil.data?.namn || profil.data?.epost?.split("@")[0] || ""
    : (user?.user_metadata as { full_name?: string } | undefined)?.full_name ||
      user?.email?.split("@")[0] ||
      "";
  const epost = perm.isImpersonating ? (profil.data?.epost ?? "") : (user?.email ?? "");
  const namn = fullNamn.split(" ")[0] || "chef";


  // Period styrs av registrerade deadlines (samma logik som resten av verktyget),
  // med kalendern som reserv innan deadlines finns.
  const allaDeadlines = useQuery({
    queryKey: ["period-deadlines-alla"],
    queryFn: () => fetchDeadlines(),
    staleTime: 5 * 60_000,
  });
  const kalender = aktuellPeriod();
  const styrd = aktuellPeriodFranDeadlines(allaDeadlines.data ?? []);
  const period: "T1" | "T2" | "T3" =
    styrd.kalla === "deadline" && (styrd.period === "T1" || styrd.period === "T2" || styrd.period === "T3")
      ? styrd.period
      : kalender.period;
  const dagarKvar =
    styrd.kalla === "deadline" && styrd.deadline
      ? Math.max(
          0,
          Math.ceil(
            (new Date(styrd.deadline.deadline + "T23:59:59").getTime() - Date.now()) / 86400000,
          ),
        )
      : kalender.dagarKvar;
  // Det som visas i rutan: perioden som deadlines styr mot, även Registrera mål/Bokslut.
  const visadPeriod =
    styrd.kalla === "deadline"
      ? styrd.period === "Budget"
        ? "Planera verksamheten (mål & budget)"
        : styrd.period
      : period;


  const affars = useQuery({ queryKey: ["affars", AR], queryFn: () => fetchAffarsplansmal(AR) });
  const mal = useQuery({ queryKey: ["mal", AR], queryFn: () => fetchVerksamhetsmal(AR) });
  const uppf = useQuery({
    queryKey: ["uppf", AR, period],
    queryFn: () => fetchUppfoljningarForPeriod(AR, period),
  });
  const deadlines = useQuery({
    queryKey: ["period_deadline", AR],
    queryFn: () => fetchDeadlines(AR),
  });
  const notiser = useQuery({
    queryKey: ["notiser-hem", effektivId, AR],
    queryFn: async (): Promise<Notis[]> => {
      const { data, error } = await supabase
        .from("notifikation")
        .select("id, typ, titel, meddelande, mal_id, last_at, created_at, verksamhetsmal(ar)")
        .eq("user_id", effektivId!)
        .is("last_at", null)
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      // Bara notiser för det aktiva året (notiser utan mål visas alltid).
      return (data ?? [])
        .filter((n) => {
          const m = (n as unknown as { verksamhetsmal: { ar: number } | null }).verksamhetsmal;
          return !n.mal_id || !m || m.ar === AR;
        })
        .slice(0, 20)
        .map(({ verksamhetsmal: _vm, ...rest }) => rest as Notis);
    },
    enabled: !!effektivId,
  });


  const forsenadeAkt = useQuery({
    queryKey: ["forsenade-aktiviteter", AR],
    queryFn: () => fetchForsenadeAktiviteter(AR),
  });
  const ikForfallna = useQuery({
    queryKey: ["ik-forfallna", AR],
    queryFn: () => fetchForfallnaIkPoster(AR),
  });
  const ikKommande = useQuery({
    queryKey: ["ik-kommande-kontroller", AR],
    queryFn: () => fetchKommandeKontroller(AR),
  });
  const ikAvvikelser = useQuery({
    queryKey: ["ik-avvikelser-utan-atgard", AR],
    queryFn: () => fetchAvvikelserUtanAtgard(AR),
  });
  const enhetUppf = useQuery({
    queryKey: ["enhet-uppfoljning", AR, period],
    queryFn: () => fetchEnhetUppfoljningarForPeriod(AR, period),
  });
  const ekonomiK = useQuery({
    queryKey: ["ekonomikommentar-hem", AR, period],
    queryFn: () => fetchEkonomikommentarerForPeriod(AR, period),
  });
  const orgs = useQuery({
    queryKey: ["organisationsenhet"],
    queryFn: fetchOrganisationsenheter,
  });

  const namnLower = fullNamn.toLowerCase();
  const emailPrefix = (epost.split("@")[0] ?? "").toLowerCase();

  // "Mina mål" = skapad av mig, eller ägare-fältet matchar mitt namn,
  // eller mål på en enhet jag är chef för (icke-admin scope).
  const mina = useMemo(() => {
    const all = mal.data ?? [];
    return all.filter((m) => {
      if (m.skapad_av === effektivId) return true;
      if (!perm.isAdmin && perm.accessibleEnhetIds.has(m.enhet_id)) return true;
      if (!m.agare) return false;
      const a = m.agare.toLowerCase();
      return (namnLower && a.includes(namnLower)) || (emailPrefix && a.includes(emailPrefix));
    });
  }, [mal.data, effektivId, perm.isAdmin, perm.accessibleEnhetIds, namnLower, emailPrefix]);


  // "iScope" = alla mål inom vald scope (Hela organisationen eller vald enhet + underliggande).
  // Används för aggregerade siffror; personliga widgets fortsätter använda "mina".
  const iScope = useMemo(() => {
    const all = mal.data ?? [];
    return all.filter((m) => scopedEnhetIds.has(m.enhet_id));
  }, [mal.data, scopedEnhetIds]);

  const uppfMap = useMemo(
    () => new Map((uppf.data ?? []).map((u) => [u.mal_id, u])),
    [uppf.data],
  );

  // Statusräkning bland MINA mål (personligt)
  const status = useMemo(() => {
    let utkast = 0, inskickad = 0, godkand = 0, avvisad = 0;
    let gron = 0, gul = 0, rod = 0;
    for (const m of mina) {
      if (m.status === "utkast") utkast++;
      else if (m.status === "inskickad") inskickad++;
      else if (m.status === "godkand") godkand++;
      else if (m.status === "avvisad") avvisad++;
      const u = uppfMap.get(m.id);
      if (u?.status === "gron") gron++;
      else if (u?.status === "gul") gul++;
      else if (u?.status === "rod") rod++;
    }
    return { utkast, inskickad, godkand, avvisad, gron, gul, rod };
  }, [mina, uppfMap]);

  // Aggregerad statusfördelning för vald scope
  const scopeStatus = useMemo(() => {
    let gron = 0, gul = 0, rod = 0, godkand = 0, avvisad = 0, inskickad = 0, utkast = 0;
    for (const m of iScope) {
      if (m.status === "utkast") utkast++;
      else if (m.status === "inskickad") inskickad++;
      else if (m.status === "godkand") godkand++;
      else if (m.status === "avvisad") avvisad++;
      const u = uppfMap.get(m.id);
      if (u?.status === "gron") gron++;
      else if (u?.status === "gul") gul++;
      else if (u?.status === "rod") rod++;
    }
    return { gron, gul, rod, godkand, avvisad, inskickad, utkast, totalt: iScope.length };
  }, [iScope, uppfMap]);

  // Måluppfyllelse inom vald nivå: mål avslutade med utfallet "Uppnått".
  const maluppfyllelse = useMemo(() => raknaMaluppfyllelse(iScope), [iScope]);

  // Avvisade mål inom vald scope (måste kompletteras)
  const avvisade = useMemo(
    () => iScope.filter((m) => m.status === "avvisad"),
    [iScope],
  );

  // Senaste meddelanden från andra (t.ex. målgranskarna) på mina mål
  const minaIds = useMemo(() => mina.map((m) => m.id), [mina]);
  const meddelanden = useQuery({
    queryKey: ["mina-mal-kommentarer", effektivId, minaIds.join(",")],
    queryFn: async (): Promise<MalMeddelande[]> => {
      if (minaIds.length === 0) return [];
      const { data, error } = await supabase
        .from("mal_kommentar")
        .select("id, mal_id, forfattare_id, forfattare_namn, meddelande, created_at")
        .in("mal_id", minaIds)
        .neq("forfattare_id", effektivId!)
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      const titelById = new Map(mina.map((m) => [m.id, m.titel]));
      return (data ?? []).map((r) => ({
        id: r.id as string,
        mal_id: r.mal_id as string,
        mal_titel: titelById.get(r.mal_id as string) ?? "Mål",
        forfattare_namn: (r.forfattare_namn as string | null) ?? "Målgranskarna",
        meddelande: r.meddelande as string,
        created_at: r.created_at as string,
      }));
    },
    enabled: !!effektivId && minaIds.length > 0,
  });


  // Mål som saknar uppföljning aktuell period inom vald scope
  const behoverUppfoljning = useMemo(
    () => iScope.filter((m) => m.status === "godkand" && !uppfMap.has(m.id)),
    [iScope, uppfMap],
  );

  // Försenade aktiviteter inom vald scope
  const forsenade = useMemo(
    () => (forsenadeAkt.data ?? []).filter((a) => scopedEnhetIds.has(a.enhet_id)),
    [forsenadeAkt.data, scopedEnhetIds],
  );

  // Interna kontroller visas inom vald scope ELLER där jag personligen är ansvarig
  const iScopeEllerMitt = <T extends { enhet_id: string; ansvarig: string | null }>(p: T) =>
    scopedEnhetIds.has(p.enhet_id) || (!!perm.userId && p.ansvarig === perm.userId);

  // Förfallna internkontroll-poster
  const ikPoster = useMemo(
    () => (ikForfallna.data ?? []).filter(iScopeEllerMitt),
    [ikForfallna.data, scopedEnhetIds, perm.userId],
  );

  // Aktiva kontroller som återstår under innevarande år
  const kommandeKontroller = useMemo(
    () => (ikKommande.data ?? []).filter(iScopeEllerMitt),
    [ikKommande.data, scopedEnhetIds, perm.userId],
  );

  // Avvikelser som saknar åtgärd
  const avvikelser = useMemo(
    () => (ikAvvikelser.data ?? []).filter(iScopeEllerMitt),
    [ikAvvikelser.data, scopedEnhetIds, perm.userId],
  );


  // Enheters inlämningsstatus (enheter i scope som har mål)
  const enheterStatus = useMemo(() => {
    const namnById = new Map((orgs.data ?? []).map((o) => [o.id, o.namn]));
    const inskickadBy = new Map(
      (enhetUppf.data ?? []).map((e) => [e.enhet_id, !!e.inskickad_at]),
    );
    const medMal = new Map<string, number>();
    for (const m of iScope) medMal.set(m.enhet_id, (medMal.get(m.enhet_id) ?? 0) + 1);
    const rader = [...medMal.entries()]
      .map(([id, antal]) => ({
        id,
        namn: namnById.get(id) ?? "Okänd enhet",
        antal,
        inskickad: inskickadBy.get(id) ?? false,
      }))
      .sort((a, b) => Number(a.inskickad) - Number(b.inskickad) || a.namn.localeCompare(b.namn, "sv"));
    return { rader, klara: rader.filter((r) => r.inskickad).length };
  }, [orgs.data, enhetUppf.data, iScope]);

  // Min egen enhets inlämning (för chefer med en enda enhet)
  const minInlamning = useMemo(() => {
    if (enheterStatus.rader.length !== 1) return null;
    const rad = enheterStatus.rader[0];
    const malPaEnhet = iScope.filter((m) => m.enhet_id === rad.id && !m.avslutad_at);
    const klara = malPaEnhet.filter((m) => !!uppfMap.get(m.id)?.klarmarkerad_at).length;
    const ek = (ekonomiK.data ?? []).find((e) => e.enhet_id === rad.id);
    return {
      ...rad,
      malTotalt: malPaEnhet.length,
      malKlara: klara,
      ekonomiKlar: !!ek?.klarmarkerad_at,
    };
  }, [enheterStatus.rader, iScope, uppfMap, ekonomiK.data]);

  // Olästa notiser sorterade (alltid personliga)
  const olasta = notiser.data ?? [];
  const nyaKommentarer = olasta.filter((n) => n.typ === "ny_kommentar");
  const godkandaNyliga = olasta.filter((n) => n.typ === "mal_godkand");

  const antalAtgarder =
    avvisade.length +
    behoverUppfoljning.length +
    nyaKommentarer.length +
    scopeStatus.utkast +
    (forsenade.length > 0 ? 1 : 0) +
    (ikPoster.length > 0 ? 1 : 0) +
    (avvikelser.length > 0 ? 1 : 0) +
    (kommandeKontroller.length > 0 ? 1 : 0);

  const totalAffars = (affars.data ?? []).length;

  // ---- Panelernas utfällda läge (sparas per användare i webbläsaren) ----
  const { open: panelOpen, toggle } = useHemPaneler({ "do-board": true });
  const rutor: RutaDef[] = [
    ...(iScope.length > 0
      ? [
          {
            id: "siffror" as const,
            icon: Target,
            rubrik: "Läget just nu",
            varde: `${iScope.length} mål`,
            ton: "teal" as const,
            till: "/oversikt",
          },
        ]
      : []),
    ...(enheterStatus.rader.length > 1
      ? [
          {
            id: "enheter" as const,
            icon: Building2,
            rubrik: "Enheternas inlämning",
            varde: `${enheterStatus.klara}/${enheterStatus.rader.length} inskickade`,
            ton: (enheterStatus.klara === enheterStatus.rader.length ? "green" : "teal") as
              | "green"
              | "teal",
            till: "/uppfoljning-status",
          },
        ]
      : []),
    {
      id: "do-board" as const,
      icon: ListChecks,
      rubrik: "Do-board",
      varde: "Öppna",
      ton: "green" as const,
      till: "/do-board",
    },

  ];


  return (

    <div className="mx-auto max-w-6xl px-4 py-10 md:px-8 md:py-14">
      <IntrofilmRuta />
      <MinBehorighetRuta />
      {/* Hälsning + period-bar + deadline-stämpel */}
      <div className="relative mb-10 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-brand-red via-brand-red to-brand-red/90 px-6 py-8 shadow-xl shadow-brand-red/20 md:px-12 md:py-11">
        {/* dekor */}
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-16 h-64 w-64 rounded-full bg-black/10 blur-3xl" />

        <div className="relative flex flex-col gap-8 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0 flex-1 space-y-6">
            <div>
              <p className="font-hand text-3xl text-foreground md:text-4xl">Hej {namn}!</p>
              <h1 className="mt-1 font-sans text-4xl font-extrabold tracking-tight text-white md:text-5xl">
                Din överblick idag
              </h1>
            </div>
            <div className="flex flex-wrap items-stretch gap-2">
              <span className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-black/5 bg-card px-2.5 py-2 shadow-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted text-brand-red">
                  <Clock className="h-3.5 w-3.5" />
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="whitespace-nowrap font-sans text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Aktuell period
                  </span>
                  <strong className="whitespace-nowrap font-sans text-[13px] font-bold text-foreground">{visadPeriod}</strong>
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-black/5 bg-card px-2.5 py-2 shadow-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted text-brand-red">
                  <CalendarClock className="h-3.5 w-3.5" />
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="whitespace-nowrap font-sans text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {visadPeriod} stänger om
                  </span>
                  <strong className="whitespace-nowrap font-sans text-[13px] font-bold text-foreground">{dagarKvar} dagar</strong>
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-black/5 bg-card px-2.5 py-2 shadow-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted text-brand-red">
                  <Building2 className="h-3.5 w-3.5" />
                </span>
                <span className="flex flex-col leading-tight">
                  <span className="whitespace-nowrap font-sans text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Vy
                  </span>
                  <strong className="whitespace-nowrap font-sans text-[13px] font-bold text-foreground">{scopeLabel}</strong>
                </span>
              </span>
              {scopeStatus.gron > 0 && (
                <span
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-brand-green/30 bg-card px-2.5 py-2 shadow-sm"
                  title="Mål som bedömts grönt i årets pågående uppföljning. Säger inte att målet är klart."
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-green/15 text-brand-green">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex flex-col leading-tight">
                    <span className="whitespace-nowrap font-sans text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Går enligt plan
                    </span>
                    <strong className="whitespace-nowrap font-sans text-[13px] font-bold text-foreground">
                      {scopeStatus.gron} av {scopeStatus.totalt} mål
                    </strong>
                  </span>
                </span>
              )}
              {maluppfyllelse.totalt > 0 && (
                <span
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-black/5 bg-card px-2.5 py-2 shadow-sm"
                  title="Mål som klarmarkerats med utfallet Uppnått"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-muted text-brand-red">
                    <Target className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex flex-col leading-tight">
                    <span className="whitespace-nowrap font-sans text-[9px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Uppnådda mål
                    </span>
                    <strong className="whitespace-nowrap font-sans text-[13px] font-bold text-foreground">
                      {maluppfyllelse.uppnadda} av {maluppfyllelse.totalt} · {maluppfyllelse.procent} %
                    </strong>
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* DEADLINE-STÄMPEL — casual, uppe till höger */}
          <DeadlineStamp deadlines={deadlines.data ?? []} />
        </div>
      </div>



      {/* Läsläge-banner om vald scope ligger utanför användarens behörighet */}
      <div className="mb-4">
        <ReadOnlyBanner />
      </div>

      {!perm.isGranskare && <MalDialogHem mal={iScope} ar={AR} enhet={scopeLabel} laddar={mal.isPending} />}
      <NotisPanel />
      <MinaUppgifterKort />

      {/* ATT GÖRA NU — högsta prioritet, alltid utfälld */}
      <div id="panel-att-gora" className="scroll-mt-6">
        <AttGoraNu
          avvisade={avvisade}
          behoverUppfoljning={behoverUppfoljning}
          nyaKommentarer={nyaKommentarer}
          godkandaNyliga={godkandaNyliga}
          utkast={scopeStatus.utkast}
          antal={antalAtgarder}
          period={period}
          forsenade={forsenade}
          ikPoster={ikPoster}
          kommandeKontroller={kommandeKontroller}
          avvikelser={avvikelser}
          inlamning={
            minInlamning && !minInlamning.inskickad ? (
              <DinInlamning
                enhetNamn={minInlamning.namn}
                period={period}
                dagarKvar={dagarKvar}
                malTotalt={minInlamning.malTotalt}
                malKlara={minInlamning.malKlara}
                ekonomiKlar={minInlamning.ekonomiKlar}
              />
            ) : null
          }
        />
      </div>

      {/* RUTNÄT — kvadratiska boxar som fäller ut panelerna nedan */}
      <HemRutnat
        rutor={rutor}
        open={panelOpen}
        onValj={(id) => {
          toggle(id);
          scrollaTill(id);
        }}
      />

      {perm.serHallbarhet && <HallbarhetHemKort ar={AR} />}

      {/* ÖVRIGA PANELER — utfällbara på plats */}

      {/* Behöver du hjälp */}
      <section className="mt-10 overflow-hidden rounded-[1.5rem] border border-border bg-muted/40 p-6 shadow-sm md:p-8">
        <div className="flex flex-col items-start gap-5 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-5">
            <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-full border border-border bg-card text-brand-teal shadow-inner sm:flex">
              <Compass className="h-6 w-6" />
            </div>

            <div>
              <p className="font-hand text-2xl text-brand-teal">Osäker på var du ska börja?</p>
              <p className="mt-1 max-w-xl font-serif text-muted-foreground">
                Läs affärsplanen först — den visar vilka mål Organisationen satt. Sedan skapar du dina egna
                verksamhetsmål kopplade till dem.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  toast.loading("Hämtar affärsplanen…", { id: "aff-word" });
                  const { fetchAktivtDokument, skapaSignatarUrl } = await import("@/lib/systemdokument");
                  const dok = await fetchAktivtDokument("affarsplan");
                  if (dok) {
                    const url = await skapaSignatarUrl(dok.fil_path);
                    window.open(url, "_blank", "noopener");
                    toast.success("Affärsplanen öppnad", { id: "aff-word" });
                    return;
                  }
                  const [omraden, mal] = await Promise.all([
                    fetchMalomraden(AR),
                    fetchAffarsplansmal(AR),
                  ]);
                  await laddaNerAffarsplanWord({ ar: AR, omraden, affarsmal: mal });
                  toast.success("Affärsplanen är nedladdad", { id: "aff-word" });
                } catch (e) {
                  toast.error("Kunde inte hämta affärsplanen", { id: "aff-word" });
                  console.error(e);
                }
              }}
              className="inline-flex items-center gap-2 rounded-full bg-brand-red px-5 py-2.5 text-sm font-sans font-semibold text-white shadow-sm transition hover:brightness-110"
            >
              <Download className="h-4 w-4" /> Ladda ner affärsplanen
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

// Nollställer marginaler/ramar på sektioner som ligger inuti en utfällbar panel,
// så att panelen bara får en ram istället för dubbla boxar.
function PanelInnehall({ children }: { children: React.ReactNode }) {
  return (
    <div className="[&>section]:m-0 [&>section]:rounded-none [&>section]:border-0 [&>section]:bg-transparent [&>section]:p-0 [&>section]:shadow-none [&>div>section]:m-0">
      {children}
    </div>
  );
}

// ---------- Att göra nu ----------


function AttGoraNu({
  avvisade,
  behoverUppfoljning,
  nyaKommentarer,
  godkandaNyliga,
  utkast,
  antal,
  period,
  forsenade,
  ikPoster,
  kommandeKontroller,
  avvikelser,
  inlamning,
}: {
  avvisade: Verksamhetsmal[];
  behoverUppfoljning: Verksamhetsmal[];
  nyaKommentarer: Notis[];
  godkandaNyliga: Notis[];
  utkast: number;
  antal: number;
  period: string;
  forsenade: ForsenadAktivitet[];
  ikPoster: ForfallenIkPost[];
  kommandeKontroller: KommandeKontroll[];
  avvikelser: ObehandladAvvikelse[];
  inlamning?: React.ReactNode;
}) {
  if (antal === 0 && godkandaNyliga.length === 0 && !inlamning) {
    return (
      <section className="mb-10 overflow-hidden rounded-2xl border border-brand-teal/30 bg-gradient-to-br from-brand-teal/5 via-white to-white p-6 md:p-8">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand-teal/15 text-brand-teal">
            <Sparkles className="h-7 w-7" />
          </div>
          <div>
            <p className="font-hand text-3xl leading-tight text-brand-teal">Allt är i ordning!</p>
            <p className="mt-1 font-serif text-sm text-muted-foreground">
              Inga öppna åtgärder just nu. Ta gärna en titt på dina mål eller planera nästa period.
            </p>
          </div>
        </div>
      </section>
    );
  }
  // Uppföljningen visas som checklista längst ner när chefen har egen inlämning —
  // undvik dubblett med åtgärdskortet "T-uppföljning på X mål".
  const visaUppfoljningKort = behoverUppfoljning.length > 0 && !inlamning;
  const synligtAntal = Math.max(0, antal - (inlamning ? behoverUppfoljning.length : 0)) + (inlamning ? 1 : 0);
  const harKort =
    avvisade.length > 0 ||
    visaUppfoljningKort ||
    nyaKommentarer.length > 0 ||
    forsenade.length > 0 ||
    ikPoster.length > 0 ||
    avvikelser.length > 0 ||
    kommandeKontroller.length > 0 ||
    utkast > 0 ||
    godkandaNyliga.length > 0;

  return (
    <section className="mb-10 overflow-hidden rounded-[1.5rem] border border-border bg-card shadow-sm">
      {/* Header-band */}
      <div className="flex items-center justify-between gap-4 px-5 pt-6 pb-4 md:px-7 md:pt-7">
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-teal/10 text-brand-teal">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-sans text-xl font-extrabold tracking-tight md:text-2xl">Att göra nu</h2>
            <p className="font-hand text-base leading-tight text-brand-teal">
              {synligtAntal === 1 ? "1 sak väntar på dig" : `${synligtAntal} saker väntar på dig`}
            </p>
          </div>
        </div>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-teal font-sans text-xs font-bold text-white">
          {synligtAntal}
        </span>
      </div>


      {/* Åtgärdskort – grupperade per modul så man ser var arbetet hör hemma */}
      {harKort && (
      <div className="space-y-5 p-4 md:p-5">
        {(avvisade.length > 0 ||
          visaUppfoljningKort ||
          nyaKommentarer.length > 0 ||
          forsenade.length > 0 ||
          utkast > 0 ||
          godkandaNyliga.length > 0) && (
          <div>
            <ModulRubrik modul="verksamhet" />
            <div className="grid gap-3 md:grid-cols-2 md:gap-4">
              {avvisade.length > 0 && (
                <AtgardKort
                  icon={XCircle}
                  modul="verksamhet"
                  rubrik={`${avvisade.length} ${avvisade.length === 1 ? "mål behöver" : "mål behöver"} kompletteras`}
                  beskrivning="Målgranskarna har skickat tillbaka målen med kommentar."
                  items={avvisade.slice(0, 3).map((m) => ({ id: m.id, titel: m.titel }))}
                />
              )}

              {visaUppfoljningKort && (
                <AtgardKort
                  icon={Clock}
                  modul="verksamhet"
                  rubrik={`${period}-uppföljning på ${behoverUppfoljning.length} mål`}
                  beskrivning="Sätt trafikljus och kommentera hur det går."
                  items={behoverUppfoljning.slice(0, 3).map((m) => ({ id: m.id, titel: m.titel }))}
                  allaLank="/uppfoljningar"
                />
              )}

              {nyaKommentarer.length > 0 && (
                <AtgardKort
                  icon={MessageSquare}
                  modul="verksamhet"
                  rubrik={`${nyaKommentarer.length} ${nyaKommentarer.length === 1 ? "ny kommentar" : "nya kommentarer"} från målgranskarna`}
                  beskrivning="Läs och svara direkt på målet."
                  items={nyaKommentarer.slice(0, 3).map((n) => ({ id: n.mal_id ?? "", titel: n.titel }))}
                />
              )}

              {forsenade.length > 0 && (
                <AtgardKort
                  icon={ListChecks}
                  modul="verksamhet"
                  rubrik={`${forsenade.length} ${forsenade.length === 1 ? "aktivitet är försenad" : "aktiviteter är försenade"}`}
                  beskrivning="Deadline har passerat men aktiviteten är inte klar."
                  items={forsenade.slice(0, 3).map((a) => ({
                    id: a.mal_id,
                    titel: `${a.titel} — ${a.mal_titel}`,
                  }))}
                />
              )}

              {utkast > 0 && (
                <AtgardKort
                  icon={PenLine}
                  modul="verksamhet"
                  rubrik={`${utkast} ${utkast === 1 ? "utkast att" : "utkast att"} skicka in`}
                  beskrivning="Färdigställ och skicka in för granskning."
                  allaLank="/mal"
                />
              )}

              {godkandaNyliga.length > 0 && (
                <AtgardKort
                  icon={CheckCircle2}
                  modul="verksamhet"
                  rubrik={`${godkandaNyliga.length} ${godkandaNyliga.length === 1 ? "mål" : "mål"} godkända`}
                  beskrivning="Bra jobbat! Målet är nu skarpt."
                  items={godkandaNyliga.slice(0, 2).map((n) => ({ id: n.mal_id ?? "", titel: n.titel }))}
                />
              )}
            </div>
          </div>
        )}

        <div>
          <ModulRubrik modul="internkontroll" />
          {ikPoster.length === 0 && avvikelser.length === 0 && kommandeKontroller.length === 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-green/10 text-brand-green">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="font-sans text-sm font-bold text-foreground">Inget väntar inom internkontrollen</p>
                <p className="font-serif text-xs text-muted-foreground">
                  Du har inga kontroller, avvikelser eller åtgärder för den valda enheten just nu.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2 md:gap-4">
              {ikPoster.length > 0 && (
                <AtgardKort
                  icon={ShieldAlert}
                  modul="internkontroll"
                  rubrik={`${ikPoster.length} ${ikPoster.length === 1 ? "post" : "poster"} i internkontrollen har förfallit`}
                  beskrivning="Åtgärder och kontrollmoment som skulle vara gjorda."
                  items={ikPoster.slice(0, 3).map((p) => ({
                    id: "",
                    titel: `${p.typ === "atgard" ? "Åtgärd" : "Kontroll"}: ${p.namn}`,
                  }))}
                  allaLank="/intern-kontroll/foljupp"
                />
              )}

              {avvikelser.length > 0 && (
                <AtgardKort
                  icon={AlertCircle}
                  modul="internkontroll"
                  rubrik={`${avvikelser.length} ${avvikelser.length === 1 ? "avvikelse saknar" : "avvikelser saknar"} åtgärd`}
                  beskrivning="En kontroll visade avvikelse men ingen åtgärd är registrerad."
                  items={avvikelser.slice(0, 3).map((a) => ({
                    id: "",
                    titel: `${a.kontroll_namn} — ${a.datum}`,
                  }))}
                  allaLank="/intern-kontroll/foljupp"
                />
              )}

              {kommandeKontroller.length > 0 && (
                <AtgardKort
                  icon={CalendarClock}
                  modul="internkontroll"
                  rubrik={`${kommandeKontroller.length} ${kommandeKontroller.length === 1 ? "kontroll återstår" : "kontroller återstår"} i år`}
                  beskrivning="Aktiva kontrollmoment som ännu ska genomföras."
                  items={kommandeKontroller.slice(0, 3).map((k) => ({
                    id: "",
                    titel: `${k.namn}${k.deadline ? ` — senast ${k.deadline}` : ""}`,
                  }))}
                  allaLank="/intern-kontroll/kontrollmoment"
                />
              )}
            </div>
          )}
        </div>
      </div>
      )}


      {inlamning}
    </section>
  );

}

type Modul = "verksamhet" | "internkontroll";

const MODUL_INFO: Record<Modul, { namn: string; dot: string; chip: string }> = {
  verksamhet: {
    namn: "Verksamhetsstyrning",
    dot: "bg-brand-teal",
    chip: "bg-brand-teal/10 text-brand-teal",
  },
  internkontroll: {
    namn: "Internkontroll",
    dot: "bg-brand-red",
    chip: "bg-brand-red/10 text-brand-red",
  },
};

function ModulRubrik({ modul }: { modul: Modul }) {
  const info = MODUL_INFO[modul];
  return (
    <div className="mb-2 flex items-center gap-2">
      <span className={`h-2 w-2 rounded-full ${info.dot}`} />
      <span className="font-sans text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        {info.namn}
      </span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function AtgardKort({
  icon: Icon,
  modul,
  rubrik,
  beskrivning,
  items,
  allaLank,
}: {
  icon: React.ComponentType<{ className?: string }>;
  modul: Modul;
  rubrik: string;
  beskrivning: string;
  items?: { id: string; titel: string }[];
  allaLank?: string;
}) {
  // Samma lugna tema som statusboxen nedan — teal accent på alla underboxar
  const map = {
    bg: "bg-brand-teal/10",
    text: "text-brand-teal",
    border: "border-brand-teal/25",
  };
  const info = MODUL_INFO[modul];


  return (
    <div
      className={`rounded-xl border ${map.border} bg-gradient-to-b from-brand-teal/5 to-card p-4 transition-shadow hover:shadow-sm`}
    >
      <div className="flex items-start gap-3">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${map.bg} ${map.text}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <span
            className={`mb-1 inline-flex items-center rounded-full px-2 py-0.5 font-sans text-[10px] font-bold uppercase tracking-wide ${info.chip}`}
          >
            {info.namn}
          </span>
          <div className="font-sans text-sm font-bold text-foreground">{rubrik}</div>
          <div className="mt-0.5 font-serif text-xs text-muted-foreground">{beskrivning}</div>
        </div>

      </div>
      {items && items.length > 0 && (
        <ul className="mt-3 space-y-1">
          {items.map((it) =>
            it.id ? (
              <li key={it.id}>
                <Link
                  to="/mal/$malId"
                  params={{ malId: it.id }}
                  className="group flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 transition-colors hover:border-brand-teal/50"
                >
                  <span className="min-w-0 flex-1 truncate font-sans text-xs font-semibold">{it.titel}</span>
                  <ArrowRight className="h-3 w-3 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ) : (
              <li key={it.titel} className="truncate px-2.5 py-1 text-xs text-muted-foreground">
                {it.titel}
              </li>
            ),
          )}
        </ul>
      )}
      {allaLank && (
        <Link
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          to={allaLank as any}
          className={`mt-3 inline-flex items-center gap-1 text-xs font-sans font-semibold ${map.text} hover:underline`}
        >
          Öppna alla <ArrowRight className="h-3 w-3" />
        </Link>
      )}
    </div>
  );
}

// ---------- Trafikljus-sammanfattning ----------

function MinaSiffror({
  mina,
  status,
  period,
}: {
  mina: Verksamhetsmal[];
  status: { utkast: number; inskickad: number; godkand: number; avvisad: number; gron: number; gul: number; rod: number };
  period: string;
}) {
  const uppfoljda = status.gron + status.gul + status.rod;
  const godkandTotal = status.godkand;
  const uppfProc = godkandTotal > 0 ? Math.round((uppfoljda / godkandTotal) * 100) : 0;

  const ejUppfoljd = Math.max(0, godkandTotal - uppfoljda);

  return (
    <section className="mb-10 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="border-b border-border bg-gradient-to-r from-brand-teal/10 via-card to-card px-5 py-4 md:px-6 md:py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2.5 font-sans text-xl font-extrabold tracking-tight">
            <span className="h-5 w-1.5 rounded-full bg-brand-teal" />
            Status på mina verksamhetsmål
          </h2>
          <span className="font-hand text-lg text-brand-teal">
            {period} · {godkandTotal} godkända mål
          </span>
        </div>
        <p className="mt-1 font-serif text-sm text-muted-foreground">
          Så här ligger dina fastställda mål till just nu. Klicka på en status för att se vilka mål det gäller.
        </p>
      </div>
      <div className="p-5 md:p-6">


      {/* Trafikljus-strimma — klickbara */}
      <div className="grid gap-3 sm:grid-cols-4">
        <SiffrorRuta
          tr="gron"
          label="Går enligt plan"
          beskrivning="Målet är på rätt spår."
          value={status.gron}
          dotColor="bg-brand-green"
          borderColor="border-brand-green/30 hover:border-brand-green"
          bgColor="bg-brand-green/5"
          textColor="text-brand-green"
        />
        <SiffrorRuta
          tr="gul"
          label="Vissa avvikelser"
          beskrivning="Behöver bevakas närmare."
          value={status.gul}
          dotColor="bg-amber-500"
          borderColor="border-amber-300 hover:border-amber-500"
          bgColor="bg-amber-50"
          textColor="text-amber-700"
        />
        <SiffrorRuta
          tr="rod"
          label="Kritisk avvikelse"
          beskrivning="Åtgärd krävs."
          value={status.rod}
          dotColor="bg-brand-red"
          borderColor="border-brand-red/30 hover:border-brand-red"
          bgColor="bg-brand-red/5"
          textColor="text-brand-red"
        />
        <SiffrorRuta
          tr="ingen"
          label="Saknar status"
          beskrivning="Ingen uppföljning satt än."
          value={ejUppfoljd}
          dotColor="bg-muted-foreground/40"
          borderColor="border-border hover:border-muted-foreground/50"
          bgColor="bg-muted/30"
          textColor="text-muted-foreground"
        />
      </div>

      {/* Progress-bar för uppföljning */}
      {godkandTotal > 0 && (
        <div className="mt-5">
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="font-sans text-sm font-bold text-foreground">
                Mina {period}-kommentarer
              </span>
              <span className="font-hand text-2xl text-brand-red">
                {uppfoljda} av {godkandTotal} kommentarer klarmarkerade
              </span>
            </div>
            <Link
              to="/uppfoljningar"
              className="inline-flex items-center gap-1 font-sans text-sm font-semibold text-brand-teal hover:underline"
            >
              Gå till uppföljning
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-border">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-teal to-brand-green transition-all duration-700"
              style={{ width: `${uppfProc}%` }}
            />
          </div>
        </div>
      )}

      {/* Statusflöde för mål i planeringsfas (utkast/inskickade/avvisade) */}
      {(status.utkast > 0 || status.inskickad > 0 || status.avvisad > 0) && (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4 text-xs">
          {status.utkast > 0 && (
            <span className="rounded-full border border-border bg-muted/50 px-2.5 py-1 font-sans font-semibold">
              {status.utkast} utkast
            </span>
          )}
          {status.inskickad > 0 && (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 font-sans font-semibold text-amber-800">
              {status.inskickad} väntar på granskning
            </span>
          )}
          {status.avvisad > 0 && (
            <span className="rounded-full border border-brand-red/30 bg-brand-red/10 px-2.5 py-1 font-sans font-semibold text-brand-red">
              {status.avvisad} att komplettera
            </span>
          )}
        </div>
      )}
      </div>
    </section>

  );
}

function SiffrorRuta({
  tr,
  label,
  beskrivning,
  value,
  dotColor,
  borderColor,
  bgColor,
  textColor,
}: {
  tr: "gron" | "gul" | "rod" | "ingen";
  label: string;
  beskrivning: string;
  value: number;
  dotColor: string;
  borderColor: string;
  bgColor: string;
  textColor: string;
}) {
  const disabled = value === 0;
  const inner = (
    <>
      <div className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-full ${dotColor} ring-4 ring-current/10`} />
        <span className="font-sans text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
          {label}
        </span>
      </div>
      <div className={`mt-2 font-sans text-4xl font-extrabold leading-none tabular-nums ${textColor}`}>
        {value}
      </div>
      <div className="mt-1.5 font-serif text-xs text-muted-foreground">{beskrivning}</div>
    </>
  );

  const base = `block rounded-2xl border p-4 text-left transition-all ${borderColor} ${bgColor}`;

  if (disabled) {
    return (
      <div className={`${base} opacity-55`} aria-disabled="true">
        {inner}
      </div>
    );
  }

  return (
    <Link
      to="/uppfoljningar"
      className={`${base} shadow-sm hover:-translate-y-1 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >

      {inner}
      <div className="mt-2 font-sans text-[11px] font-semibold text-muted-foreground">
        Visa {value === 1 ? "målet" : "målen"} →
      </div>
    </Link>
  );
}

// ---------- Live-status i storrutor ----------

function liveStatus1({ utkast, avvisade, inskickad }: { utkast: number; avvisade: number; inskickad: number }) {
  const parts: string[] = [];
  if (utkast > 0) parts.push(`${utkast} utkast`);
  if (avvisade > 0) parts.push(`${avvisade} att komplettera`);
  if (inskickad > 0) parts.push(`${inskickad} väntar granskning`);
  if (parts.length === 0) return <span className="text-xs italic text-muted-foreground">Inga öppna mål — dags att planera nästa steg</span>;
  return <span className="text-xs font-semibold text-foreground">{parts.join(" · ")}</span>;
}

function liveStatus2({ klara, totalt, gron, gul, rod }: { klara: number; totalt: number; gron: number; gul: number; rod: number }) {
  if (totalt === 0) {
    return <span className="text-xs italic text-muted-foreground">Inga godkända mål än</span>;
  }
  const proc = Math.round((klara / totalt) * 100);
  return (
    <div className="space-y-1.5">
      <div className="text-xs font-semibold text-foreground">
        {klara} av {totalt} uppföljda ({proc}%)
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/60">
        <div className="h-full bg-brand-teal" style={{ width: `${proc}%` }} />
      </div>
      {(gron + gul + rod) > 0 && (
        <div className="flex gap-2 text-[11px] font-semibold">
          {gron > 0 && <span className="text-brand-green">● {gron}</span>}
          {gul > 0 && <span className="text-amber-700">● {gul}</span>}
          {rod > 0 && <span className="text-brand-red">● {rod}</span>}
        </div>
      )}
    </div>
  );
}

// ---------- Så hänger det ihop (kollapsbar) ----------

function SaHangerDetIhop({ expandedAsDefault: _expandedAsDefault }: { expandedAsDefault: boolean }) {
  return (
    <section className="mt-10">
      <div className="rounded-2xl border border-border bg-card p-5 md:p-7">
        <div className="mb-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="font-sans text-lg font-bold">Så hänger det ihop</h2>
          <span className="text-muted-foreground">—</span>
          <p className="font-hand text-xl text-brand-teal">Från affärsplan till aktivitet</p>
        </div>

        <p className="mb-5 font-serif text-sm leading-relaxed text-muted-foreground">
          Kedjan nedan visar hur Organisationen:s styrning hänger ihop — från de övergripande
          målområdena i affärsplanen hela vägen ner till de aktiviteter du och din
          enhet gör i vardagen. <strong className="font-sans font-semibold text-foreground">Klicka på en box</strong> för att
          läsa vad varje del betyder, se exempel och få tips på hur du formulerar
          just den delen. Från stegen <em>Verksamhetsmål</em>, <em>Nyckeltal</em> och{" "}
          <em>Aktiviteter</em> tar dig länkarna vidare till där du registrerar egna.
        </p>

        <div className="grid gap-3 md:grid-cols-5">
          <ChainStep n={1} label="Målområde" hint="Affärsplan" color="teal" to="/om/malomrade" />
          <ChainStep n={2} label="Affärsmål" hint="Organisationen-nivå" color="burgundy" to="/om/affarsmal" />
          <ChainStep n={3} label="Verksamhetsmål" hint="Ditt ansvar" color="red" highlight to="/om/verksamhetsmal" />
          <ChainStep n={4} label="Nyckeltal" hint="Så mäter vi" color="teal" to="/om/nyckeltal" />
          <ChainStep n={5} label="Aktiviteter" hint="Så gör vi det" color="green" to="/om/aktiviteter" />
        </div>

        <p className="mt-5 font-serif text-sm text-muted-foreground">
          Affärsplanen sätter <em>målområden</em> och <em>affärsmål</em>. Du som chef sätter{" "}
          <em>verksamhetsmål</em> kopplade till ett affärsmål, och beskriver hur du når dem med{" "}
          <em>nyckeltal</em> och <em>aktiviteter</em>.
        </p>
      </div>
    </section>
  );
}

// ---------- Storruta ----------

function BigTile({
  to,
  eyebrow,
  title,
  description,
  icon: Icon,
  tone,
  cta,
  livestatus,
  disabled,
}: {
  to?: string;
  eyebrow: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "red" | "green" | "muted";
  cta: string;
  livestatus?: React.ReactNode;
  disabled?: boolean;
}) {
  const wrapper =
    tone === "red"
      ? "border-brand-red/25 bg-gradient-to-br from-white via-white to-brand-red-soft"
      : tone === "green"
        ? "border-brand-teal/25 bg-gradient-to-br from-white via-white to-[color:oklch(0.94_0.05_170)]"
        : "border-dashed border-border bg-gradient-to-br from-white via-white to-brand-cream";
  const blob =
    tone === "red"
      ? "bg-brand-red/30"
      : tone === "green"
        ? "bg-brand-teal/30"
        : "bg-brand-burgundy/10";
  const accent =
    tone === "red"
      ? "bg-brand-red text-white"
      : tone === "green"
        ? "bg-brand-teal text-white"
        : "bg-brand-burgundy/70 text-white";

  const inner = (
    <>
      <div className={"absolute -right-8 -top-8 h-40 w-40 rounded-full blur-2xl opacity-40 " + blob} />
      <div className="relative flex items-start justify-between">
        <span className={"inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-sans font-bold uppercase tracking-wider " + accent}>
          {eyebrow}
        </span>
        <div className={"flex h-14 w-14 items-center justify-center rounded-2xl " + accent}>
          <Icon className="h-7 w-7" />
        </div>
      </div>

      <h3 className="relative mt-5 font-sans text-2xl font-extrabold tracking-tight md:text-3xl">
        {title}
      </h3>
      <p className="relative mt-2 font-serif text-sm text-muted-foreground">{description}</p>

      {livestatus && (
        <div className="relative mt-4 rounded-lg border border-border bg-white/70 p-3">
          {livestatus}
        </div>
      )}

      <div className="relative mt-5 flex items-center gap-2 font-sans text-sm font-bold text-foreground">
        {cta}
        {!disabled && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />}
      </div>
    </>
  );

  const base = "group relative flex flex-col overflow-hidden rounded-3xl border p-6 shadow-sm transition-all md:p-8 ";

  if (disabled || !to) {
    return (
      <div aria-disabled className={base + wrapper + " opacity-80"}>
        <span className="absolute right-4 top-4 rounded-full bg-brand-cream px-2.5 py-1 font-hand text-sm text-brand-burgundy ring-1 ring-border">
          kommer snart
        </span>
        {inner}
      </div>
    );
  }

  return (
    <Link
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      to={to as any}
      className={base + wrapper + " hover:-translate-y-0.5 hover:shadow-xl"}
    >
      {inner}
    </Link>
  );
}

function MiniTile({
  to,
  icon: Icon,
  title,
  desc,
}: {
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
}) {
  return (
    <Link
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      to={to as any}
      className="group flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-all hover:-translate-y-0.5 hover:border-brand-red/40 hover:shadow-md"
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-cream text-brand-burgundy ring-1 ring-border">
        <Icon className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-sans text-sm font-bold">{title}</div>
        <div className="truncate text-xs text-muted-foreground">{desc}</div>
      </div>
      <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

function ChainStep({
  n,
  label,
  hint,
  color,
  highlight,
  to,
}: {
  n: number;
  label: string;
  hint: string;
  color: "teal" | "burgundy" | "red" | "green";
  highlight?: boolean;
  to?: string;
}) {
  const ring =
    color === "red"
      ? "ring-brand-red/30"
      : color === "teal"
        ? "ring-brand-teal/30"
        : color === "green"
          ? "ring-brand-green/30"
          : "ring-brand-burgundy/30";
  const badge =
    color === "red"
      ? "bg-brand-red text-white"
      : color === "teal"
        ? "bg-brand-teal text-white"
        : color === "green"
          ? "bg-brand-green text-white"
          : "bg-brand-burgundy text-white";
  const base = "relative block rounded-xl bg-card p-4 ring-1 " + ring + (highlight ? " shadow-sm ring-2" : "");
  const inner = (
    <>
      <div className={"mb-2 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold " + badge}>
        {n}
      </div>
      <div className="flex items-center justify-between gap-2">
        <div className="font-sans text-sm font-extrabold">{label}</div>
        {to && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />}
      </div>
      <div className="font-hand text-base leading-tight text-muted-foreground">{hint}</div>
    </>
  );
  if (to) {
    return (
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      <Link to={to as any} className={"group cursor-pointer transition-colors hover:bg-brand-red-soft/30 " + base}>
        {inner}
      </Link>
    );
  }
  return <div className={base}>{inner}</div>;
}

function DeadlineStamp({ deadlines }: { deadlines: PeriodDeadline[] }) {
  const kommande = useMemo(() => {
    const sorted = [...deadlines].sort((a, b) => a.deadline.localeCompare(b.deadline));
    return sorted.filter((d) => dagarKvarTill(d.deadline) >= -7).slice(0, 2);
  }, [deadlines]);

  if (kommande.length === 0) return null;

  return (
    <div className="w-full shrink-0 sm:max-w-xs xl:w-56">
    <p className="mb-1 -rotate-3 origin-left whitespace-nowrap pl-1 font-hand text-2xl text-foreground">Kommande deadlines</p>
    <div className="rounded-xl border border-black/5 bg-card p-3.5 shadow-sm">
      <div className="flex flex-col gap-2.5">
        {kommande.map((d, i) => {
          const dagar = dagarKvarTill(d.deadline);
          const forsenad = dagar < 0;
          return (
            <div key={d.id} className={i < kommande.length - 1 ? "border-b border-black/5 pb-2.5" : ""}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 font-sans text-[13px] font-bold text-foreground">{etikettFor(d)}</div>
                <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 font-sans text-[10px] font-bold text-brand-red">
                  {forsenad
                    ? `Försenad ${Math.abs(dagar)} d`
                    : dagar === 0
                      ? "Idag"
                      : `${dagar} d kvar`}
                </span>
              </div>
              <div className="mt-0.5 text-[11px] text-muted-foreground">
                {new Date(d.deadline).toLocaleDateString("sv-SE", { day: "numeric", month: "short", year: "numeric" })}
              </div>
              {d.beskrivning && (
                <div className="mt-1 font-serif text-[11px] italic text-muted-foreground line-clamp-2">
                  {rikTextTillPlain(d.beskrivning)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
    </div>
  );
}



/* ── Min uppföljning-widget ─────────────────────────────────────────── */

type UppfoljningLite = {
  mal_id: string;
  status: string;
  kommentar: string | null;
  klarmarkerad_at: string | null;
};

function MinUppfoljningWidget({
  godkandaMal,
  uppfMap,
  period,
  dagarKvar,
}: {
  godkandaMal: Verksamhetsmal[];
  uppfMap: Map<string, UppfoljningLite>;
  period: "T1" | "T2" | "T3";
  dagarKvar: number;
}) {
  const total = godkandaMal.length;
  let klara = 0;
  let paborjade = 0;
  let avslutade = 0;
  for (const m of godkandaMal) {
    if (m.avslutad_at) {
      avslutade++;
      klara++;
      continue;
    }
    const u = uppfMap.get(m.id);
    if (u?.klarmarkerad_at) klara++;
    else if (u && (u.status !== "ingen" || (u.kommentar ?? "").trim().length > 0)) paborjade++;
  }
  const ejPaborjade = Math.max(0, total - klara - paborjade);
  const procent = total === 0 ? 0 : Math.round((klara / total) * 100);


  return (
    <div className="rounded-xl border border-brand-teal/30 bg-gradient-to-br from-white via-white to-brand-cream/40 p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-3">
          <h2 className="font-sans text-lg font-bold">Mina {period}-kommentarer</h2>
          <Link
            to="/uppfoljningar"
            className="font-hand text-2xl text-brand-red hover:underline"
          >
            {klara} av {total} kommentarer klarmarkerade
          </Link>
        </div>
        <Link
          to="/uppfoljningar"
          className="inline-flex items-center gap-1 font-sans text-sm font-semibold text-brand-teal hover:underline"
        >
          Gå till uppföljning
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mb-3 h-3 w-full overflow-hidden rounded-full bg-black/5">
        <div
          className="h-full rounded-full bg-brand-green transition-all"
          style={{ width: `${procent}%` }}
        />
      </div>

      <div className="grid grid-cols-3 gap-3 text-center text-sm">
        <div className="rounded-md bg-brand-green/10 py-2">
          <div className="font-sans text-2xl font-bold text-brand-green">{klara}</div>
          <div className="text-xs text-muted-foreground">
            Klarmarkerade{avslutade > 0 ? ` (varav ${avslutade} avslutade mål)` : ""}
          </div>
        </div>
        <div className="rounded-md bg-yellow-100/60 py-2">
          <div className="font-sans text-2xl font-bold text-yellow-700">{paborjade}</div>
          <div className="text-xs text-muted-foreground">Påbörjad kommentar</div>
        </div>
        <div className="rounded-md bg-black/5 py-2">
          <div className="font-sans text-2xl font-bold text-muted-foreground">{ejPaborjade}</div>
          <div className="text-xs text-muted-foreground">Inte kommenterade</div>
        </div>
      </div>


      {dagarKvar <= 30 && ejPaborjade + paborjade > 0 && (
        <div className="mt-3 flex items-center gap-2 rounded-md bg-brand-red/5 px-3 py-2 text-xs text-brand-red">
          <Clock className="h-3.5 w-3.5" />
          {dagarKvar} dagar kvar till deadline — {ejPaborjade + paborjade} mål återstår.
        </div>
      )}
    </div>
  );
}



// ---------- Din inlämning (egen enhet) ----------

function DinInlamning({
  enhetNamn,
  period,
  dagarKvar,
  malTotalt,
  malKlara,
  ekonomiKlar,
}: {
  enhetNamn: string;
  period: string;
  dagarKvar: number;
  malTotalt: number;
  malKlara: number;
  ekonomiKlar: boolean;
}) {
  const malKvar = Math.max(0, malTotalt - malKlara);
  const alltKlart = malTotalt > 0 && malKvar === 0 && ekonomiKlar;
  const punkter = [
    { klar: malTotalt > 0 && malKvar === 0, text: `Klarmarkera dina mål (${malKlara}/${malTotalt})`, steg: 1 as const },
    { klar: ekonomiKlar, text: "Kommentera och klarmarkera ekonomin", steg: 2 as const },
    { klar: false, text: `Skicka in ${period} för ${enhetNamn}`, steg: 3 as const },
  ];

  return (
    <div
      className={`border-t ${
        alltKlart ? "border-brand-green/40 bg-brand-green/5" : "border-amber-300 bg-amber-50/60"
      }`}
    >
      <div className="flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between md:p-6">

        <div className="flex items-start gap-4">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
              alltKlart ? "bg-brand-green/15 text-brand-green" : "bg-amber-100 text-amber-700"
            }`}
          >
            <ListChecks className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-sans text-lg font-extrabold tracking-tight">
              {alltKlart
                ? `${enhetNamn} är redo att skicka in ${period}`
                : `Du har kvar att lämna in ${period}`}
            </h2>
            <p className="mt-0.5 font-serif text-sm text-muted-foreground">
              {dagarKvar >= 0
                ? `${dagarKvar} dagar kvar till deadline.`
                : `Deadline passerad för ${Math.abs(dagarKvar)} dagar sedan.`}
            </p>
            <ul className="mt-3 space-y-1.5">
              {punkter.map((p) => (
                <li key={p.text}>
                  <Link
                    to="/uppfoljningar"
                    search={{ vy: "kommentera", steg: p.steg }}
                    className="group inline-flex items-center gap-2 rounded font-serif text-sm hover:text-brand-red focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal/50"
                  >
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                        p.klar ? "bg-brand-green" : "bg-amber-400"
                      }`}
                    />
                    <span className={`underline-offset-2 group-hover:underline ${p.klar ? "text-muted-foreground line-through" : ""}`}>{p.text}</span>
                    <ArrowRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <Link
          to="/uppfoljningar"
          className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg bg-brand-red px-4 py-2.5 font-sans text-sm font-bold text-white transition-colors hover:bg-brand-red/90 md:self-center"
        >
          <Send className="h-4 w-4" />
          {alltKlart ? "Skicka in nu" : "Fortsätt uppföljningen"}
        </Link>
      </div>
    </div>
  );
}


// ---------- Mina enheters inlämning ----------

function EnheterInlamning({
  rader,
  klara,
  period,
}: {
  rader: { id: string; namn: string; antal: number; inskickad: boolean }[];
  klara: number;
  period: string;
}) {
  const perm = usePermissions();
  const visaStatuslank =
    perm.isAdmin || perm.isGranskare || perm.accessibleEnhetIds.size > perm.egnaEnhetIds.length;
  const proc = rader.length > 0 ? Math.round((klara / rader.length) * 100) : 0;
  return (
    <section className="mb-10 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
      <div className="border-b border-border bg-gradient-to-r from-brand-teal/10 via-card to-card px-5 py-4 md:px-6 md:py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="flex items-center gap-2.5 font-sans text-xl font-extrabold tracking-tight">
            <span className="h-5 w-1.5 rounded-full bg-brand-teal" />
            Mina enheters inlämning
          </h2>
          <span className="font-hand text-lg text-brand-teal">
            {klara} av {rader.length} inskickade för {period}
          </span>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-border">
          <div
            className="h-full rounded-full bg-gradient-to-r from-brand-teal to-brand-green transition-all duration-700"
            style={{ width: `${proc}%` }}
          />
        </div>
      </div>
      <ul className="divide-y divide-border">
        {rader.slice(0, 8).map((r) => (
          <li key={r.id} className="flex items-center gap-3 px-5 py-3 md:px-6">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${r.inskickad ? "bg-brand-green" : "bg-amber-400"}`}
            />
            <span className="min-w-0 flex-1 truncate font-sans text-sm font-semibold">{r.namn}</span>
            <span className="shrink-0 font-serif text-xs text-muted-foreground">
              {r.antal} {r.antal === 1 ? "mål" : "mål"}
            </span>
            <span
              className={`shrink-0 rounded-full px-2.5 py-1 font-sans text-xs font-bold ${
                r.inskickad
                  ? "bg-brand-green/10 text-brand-green"
                  : "bg-amber-50 text-amber-700"
              }`}
            >
              {r.inskickad ? "Inskickad" : "Väntar"}
            </span>
          </li>
        ))}
      </ul>
      {visaStatuslank && (
        <div className="border-t border-border px-5 py-3 md:px-6">
          <Link
            to="/uppfoljning-status"
            className="inline-flex items-center gap-1.5 font-sans text-sm font-semibold text-brand-teal hover:underline"
          >
            <Send className="h-4 w-4" /> Se full inlämningsstatus
          </Link>
        </div>
      )}
    </section>
  );
}
