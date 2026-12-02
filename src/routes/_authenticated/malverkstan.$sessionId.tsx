import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader, PageContent } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { usePermissions } from "@/hooks/use-permissions";
import { fetchOrganisationsenheter } from "@/lib/data";
import { useScope } from "@/lib/scope-context";
import { useEnhetsvy } from "@/hooks/use-enhetsvy";
import { useMeny } from "@/lib/meny-context";
import { Presentation } from "lucide-react";
import {
  fetchSession, uppdateraSession, SESSION_STATUS_LABEL,
} from "@/lib/malverkstan";
import { StegPopup } from "@/components/malverkstan/steg-popup";
import { StegNulage } from "@/components/malverkstan/steg-nulage";
import { StegOnskat } from "@/components/malverkstan/steg-onskat";
import { StegForflyttning } from "@/components/malverkstan/steg-forflyttning";
import { StegPodd } from "@/components/malverkstan/steg-podd";
import { StegAffarsplan } from "@/components/malverkstan/steg-affarsplan";
import { StegIdeer } from "@/components/malverkstan/steg-ideer";
import { StegHyresgaster } from "@/components/malverkstan/steg-hyresgaster";
import { STEG_NAMN } from "@/components/malverkstan/steg-namn";
import { AvslutningMalverkstad } from "@/components/malverkstan/avslutning-malverkstad";
import {
  Users,
  History,
  Compass,
  Lightbulb,
  MessageSquareQuote,
  CheckCircle2,
  Check,
  Headphones,
  ArrowRight,
  ArrowLeft,
  Target,
  ClipboardList,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useDelomraden } from "@/lib/delomraden";

export const Route = createFileRoute("/_authenticated/malverkstan/$sessionId")({
  validateSearch: (s: Record<string, unknown>): { steg?: number; visa?: "alla" } => {
    const n = Number(s.steg);
    return {
      steg: Number.isFinite(n) && n >= 1 && n <= 7 ? n : undefined,
      visa: s.visa === "alla" ? "alla" : undefined,
    };
  },
  component: MalverkstanSession,
  head: () => ({ meta: [
    { title: "Arbeta i Målverkstaden | Rodret Organisationen" },
    { name: "description", content: "Ta fram mål tillsammans för enheten eller delområdet." },
    { property: "og:title", content: "Arbeta i Målverkstaden | Rodret Organisationen" },
    { property: "og:description", content: "Ta fram mål tillsammans för enheten eller delområdet." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
});

const STEG = [
  { nr: 0, label: STEG_NAMN[0], icon: Users },
  { nr: 1, label: STEG_NAMN[1], icon: Headphones },
  { nr: 2, label: STEG_NAMN[2], icon: History },
  { nr: 3, label: STEG_NAMN[3], icon: Compass },
  { nr: 4, label: STEG_NAMN[4], icon: ArrowRight },
  { nr: 5, label: STEG_NAMN[5], icon: Target },
  { nr: 6, label: STEG_NAMN[6], icon: MessageSquareQuote },
  { nr: 7, label: STEG_NAMN[7], icon: Lightbulb },
] as const;
const SISTA = STEG.length - 1;

/** Tre block ger dagen en enkel dramaturgi: starta (team och podd), förstå (nuläge till hyresgäster), skapa (registrera mål). */
const BLOCK = [
  { namn: "Starta", steg: [1] },
  { namn: "Förstå", steg: [2, 3, 4, 5, 6] },
  { namn: "Skapa", steg: [7] },
] as const;

function MalverkstanSession() {
  const meny = useMeny();
  const [workshop, setWorkshop] = useState(false);
  const [menyFore, setMenyFore] = useState(false);
  const vaxlaWorkshop = () => {
    if (!workshop) { setMenyFore(meny.infalld); meny.setInfalld(true); setWorkshop(true); }
    else { meny.setInfalld(menyFore); setWorkshop(false); }
  };
  const { sessionId } = Route.useParams();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();
  const perm = usePermissions();
  const delomraden = useDelomraden();
  const [forvaltAffars, setForvaltAffars] = useState<string | undefined>(undefined);
  const qcStart = useQueryClient();

  // Steget Teamet är borttaget för att sänka tröskeln; verkstaden börjar på Poddstunden.
  const steg = Math.max(1, search.steg ?? 1);
  const setSteg = (n: number) =>
    navigate({
      to: "/malverkstan/$sessionId",
      params: { sessionId },
      search: { steg: n, visa: search.visa },
    });

  const session = useQuery({
    queryKey: ["malverkstan-session", sessionId],
    queryFn: () => fetchSession(sessionId),
  });
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });

  const matcharEnhetsvy = useEnhetsvy(session.data?.enhet_id, "/malverkstan");

  // Ingen separat förberedelsesida: verkstaden startar direkt när en chef öppnar den.
  const startKanRedigera = matcharEnhetsvy && session.data ? perm.kanRedigeraMalI(session.data.enhet_id, session.data.delomrade_id) : false;
  useEffect(() => {
    if (session.data?.status === "forbereds" && startKanRedigera) {
      uppdateraSession(session.data.id, { status: "pagaende" })
        .then(() => qcStart.invalidateQueries({ queryKey: ["malverkstan-session", sessionId] }))
        .catch(() => {});
    }
  }, [session.data?.status, session.data?.id, startKanRedigera]);

  if (session.isLoading || (session.data && !matcharEnhetsvy)) {
    return (
      <PageContent>
        <p className="font-serif text-muted-foreground">Hämtar målverkstaden…</p>
      </PageContent>
    );
  }
  if (!session.data) {
    return (
      <>
        <PageHeader eyebrow="Planera din verksamhet" title="Målverkstaden hittades inte" />
        <PageContent>
          <p className="font-serif text-muted-foreground">
            Verkstaden är borttagen eller så saknar du behörighet till enheten.{" "}
            <Link to="/malverkstan" className="font-semibold text-brand-red">
              Tillbaka till Målverkstaden
            </Link>
          </p>
        </PageContent>
      </>
    );
  }

  const s = session.data;
  const enhetNamn = orgs.data?.find((o) => o.id === s.enhet_id)?.namn ?? "Enheten";
  const kanRedigera = perm.kanRedigeraMalI(s.enhet_id, s.delomrade_id);
  const anvandarNamn =
    (user?.user_metadata as { namn?: string; full_name?: string } | undefined)?.namn ??
    (user?.user_metadata as { full_name?: string } | undefined)?.full_name ??
    user?.email ??
    "Okänd";

  const visaAlla = search.visa === "alla";
  const rubrik = (
    <PageHeader
      eyebrow="Planera din verksamhet"
      title={s.titel}
      description={`${enhetNamn}${s.delomrade_id ? ` · ${delomraden.data?.find((d) => d.id === s.delomrade_id)?.namn ?? "Delområde"}` : ""} · ${s.ar}${s.datum ? ` · ${new Date(s.datum).toLocaleDateString("sv-SE")}` : ""} · ${SESSION_STATUS_LABEL[s.status]}`}
    />
  );


  if (s.status === "overford" && !visaAlla) {
    return (
      <>
        {rubrik}
        <PageContent>
          <AvslutningMalverkstad
            session={s}
            enhetNamn={enhetNamn}
            kanRedigera={kanRedigera}
            onVisaHela={() =>
              navigate({
                to: "/malverkstan/$sessionId",
                params: { sessionId },
                search: { steg: 1, visa: "alla" },
              })
            }
          />
        </PageContent>
      </>
    );
  }


  return (
    <div data-workshop={workshop ? "" : undefined}>
      {rubrik}
      <PageContent>
        <div className="mb-3 flex justify-end print:hidden">
          <button
            type="button"
            onClick={() => vaxlaWorkshop()}
            className={cn(
              "inline-flex items-center gap-2 rounded-lg border px-4 py-2 font-sans text-sm font-bold transition-colors",
              workshop ? "border-brand-red bg-brand-red text-white" : "border-border bg-card hover:border-brand-red",
            )}
          >
            <Presentation className="h-4 w-4" />
            {workshop ? "Avsluta workshopläge" : "Starta workshopläge"}
          </button>
        </div>
        {/* Tre block: var i dagen befinner vi oss? */}
        <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
          {BLOCK.map((b) => {
            const aktiv = b.steg.includes(steg as never);
            const klart = Math.max(...b.steg) < steg;
            return (
              <span
                key={b.namn}
                className={cn(
                  "flex items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-bold uppercase tracking-wide",
                  aktiv
                    ? "bg-brand-red text-white"
                    : klart
                      ? "bg-status-green-bg text-status-green"
                      : "bg-muted text-muted-foreground",
                )}
              >
                {klart && <Check className="h-3.5 w-3.5" />}
                {b.namn}
              </span>
            );
          })}
        </div>

        {s.status === "overford" && (
          <div className="mb-6 rounded-lg border border-status-green/40 bg-status-green-bg p-4">
            <div className="flex items-center gap-2 font-sans font-bold text-status-green">
              <CheckCircle2 className="h-4 w-4" />
              Överförd till Planera verksamheten
              {s.overford_at ? ` ${new Date(s.overford_at).toLocaleDateString("sv-SE")}` : ""}
            </div>
            <p className="mt-1 font-serif text-sm text-muted-foreground">
              Målen ligger som utkast i Planera verksamheten, där ni lägger till nyckeltal,
              aktiviteter och ansvariga.
            </p>
          </div>
        )}

        {/* Stegindikator - alla steg är fritt klickbara, en workshop är inte linjär */}
        <div className="mb-6 flex flex-wrap items-center gap-2 print:hidden">
          {STEG.filter((st) => st.nr >= 1).map((st) => {
            const Icon = st.icon;
            const active = st.nr === steg;
            return (
              <button
                key={st.nr}
                type="button"
                onClick={() => setSteg(st.nr)}
                className={cn(
                  "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
                  active
                    ? "border-brand-red bg-brand-red text-white"
                    : "border-border bg-white text-muted-foreground hover:border-brand-red/40",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                    active ? "bg-white text-brand-red" : "bg-muted",
                  )}
                >
                  {st.nr}
                </span>
                <Icon className="h-4 w-4" />
                <span className="font-sans font-semibold">{st.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
          <StegPopup sessionId={sessionId} steg={steg} label={STEG[steg].label} />
        </div>
        <Card className="border-border/70">
          <CardContent className="p-4 sm:p-6">
            {steg === 2 && (
              <StegNulage
                sessionId={s.id}
                enhetId={s.enhet_id}
                ar={s.ar}
                enhetNamn={enhetNamn}
                gissningar={s.gissningar}
                kanRedigera={kanRedigera}
                nulageText={s.nulage_text}
                userId={user?.id ?? null}
                onKlarSteg={() => setSteg(3)}
                klarStegLabel={STEG[3].label}
                oppnaFragor={s.oppna_fragor ?? []}
              />
            )}
            {steg === 3 && (
              <StegOnskat
                sessionId={s.id}
                enhetId={s.enhet_id}
                ar={s.ar}
                enhetNamn={enhetNamn}
                kanRedigera={kanRedigera}
                onskatLage={s.onskat_lage}
                nulageText={s.nulage_text}
                userId={user?.id ?? null}
                onKlarSteg={() => setSteg(4)}
                klarStegLabel={STEG[4].label}
                oppnaFragor={s.oppna_fragor ?? []}
              />
            )}
            {steg === 4 && (
              <StegForflyttning
                sessionId={s.id}
                enhetNamn={enhetNamn}
                nulageText={s.nulage_text}
                onskatLage={s.onskat_lage}
                kanRedigera={kanRedigera}
                userId={user?.id ?? null}
                anvandarNamn={anvandarNamn}
                slutarViGora={s.slutar_vi_gora}
              />
            )}
            {steg === 5 && (
              <StegAffarsplan
                sessionId={s.id}
                ar={s.ar}
                kanRedigera={kanRedigera}
                maxAffarsmal={s.max_affarsmal}
                enhetId={s.enhet_id}
                onSkapaForslag={(affarsId) => {
                  setForvaltAffars(affarsId);
                  setSteg(7);
                }}
              />
            )}
            {steg === 6 && (
              <StegHyresgaster session={s} enhetNamn={enhetNamn} kanRedigera={kanRedigera} />
            )}
            {steg === 1 && <StegPodd />}
            {steg === 7 && user && (
              <StegIdeer
                sessionId={s.id}
                ar={s.ar}
                anonyma={s.anonyma_forslag}
                kanRedigera={kanRedigera}
                userId={user.id}
                anvandarNamn={anvandarNamn}
                forvaltAffars={forvaltAffars}
                lage={s.lage}
                onskatLage={s.onskat_lage}
                nulageText={s.nulage_text}
                enhetNamn={enhetNamn}
                session={s}
              />
            )}
          </CardContent>
        </Card>

        {/* Tydlig väg framåt: gör klart steget och gå vidare */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Button
            variant="outline"
            onClick={() => setSteg(steg - 1)}
            disabled={steg <= 1}
            className={steg <= 1 ? "invisible" : undefined}
          >
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Tillbaka till {STEG[steg - 1]?.label ?? ""}
          </Button>
          {steg < SISTA && steg !== 2 && steg !== 3 && (
            <Button size="lg" onClick={() => setSteg(steg + 1)}>
              <Check className="mr-1.5 h-4 w-4" />
              Klar, vidare till {STEG[steg + 1].label}
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          )}
        </div>
      </PageContent>
    </div>
  );
}
