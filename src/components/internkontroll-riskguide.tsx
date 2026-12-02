import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Calculator, CalendarClock, CheckCircle2, ClipboardCheck, ClipboardList, GraduationCap, HelpCircle, Lightbulb, ListChecks, MousePointerClick, PenLine, Scale, Search, ShieldCheck, Target, Users, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatSistaDag } from "@/lib/riskinventering";
import { RISK_NIVA_FARG, RISK_NIVA_LABEL, rikstniva } from "@/lib/internkontroll";

const MOCK = "rounded-xl border border-border bg-background p-4 shadow-sm";

function IkonLista({ rader }: { rader: [LucideIcon, string][] }) {
  return (
    <div className={cn(MOCK, "space-y-2 text-sm")}>
      {rader.map(([I, t]) => (
        <div key={t} className="flex items-center gap-3 rounded-lg bg-muted/50 p-2.5"><I className="h-4 w-4 shrink-0 text-primary" />{t}</div>
      ))}
    </div>
  );
}

function Flode({ markera }: { markera: number }) {
  return (
    <div className={cn(MOCK, "space-y-2 text-sm")}>
      {["Ni registrerar risker", "Internkontrollansvarig bereder och tar fram förslag själv eller med ledningsgruppen", "Styrelsen beslutar"].map((t, i) => (
        <div key={t} className={cn("flex items-center gap-2 rounded-lg p-2", i < markera && "bg-primary/5 font-medium")}>
          <CheckCircle2 className={cn("h-4 w-4", i < markera ? "text-primary" : "text-muted-foreground/40")} />{t}
        </div>
      ))}
    </div>
  );
}

function Bild({ steg }: { steg: number }) {
  if (steg === 0) return <IkonLista rader={[[Target, "Vi gör det vi ska"], [Scale, "Vi följer lagar och regler"], [Calculator, "Våra siffror går att lita på"], [Search, "Fel och fusk upptäcks i tid"]]} />;
  if (steg === 1) return <IkonLista rader={[[Search, "Hitta problem tidigt"], [ShieldCheck, "Kunna visa att vi har koll"], [GraduationCap, "Lära av det som gått fel"]]} />;
  if (steg === 2) return <Flode markera={1} />;
  if (steg === 3) return (
    <div className={cn(MOCK, "space-y-2 text-sm")}>
      {["Nyckelpersoner slutar och kunskap försvinner", "Felaktiga fakturor betalas ut", "Viktiga underhållsåtgärder blir försenade"].map((t) => (
        <div key={t} className="flex items-center gap-2 rounded-lg bg-muted/50 p-2"><Lightbulb className="h-4 w-4 shrink-0 text-primary" />{t}</div>
      ))}
      <p className="pt-1 text-xs text-muted-foreground">Exempel på risker</p>
    </div>
  );
  if (steg === 4) return (
    <div className={cn(MOCK, "space-y-1 text-sm")}>
      <p className="px-2 pb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Intern kontroll</p>
      <div className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 font-medium text-primary-foreground"><MousePointerClick className="h-4 w-4" />Identifiera risker</div>
      {["Följ upp risker", "Läget i internkontrollen", "Årsprocessen"].map((t) => <div key={t} className="rounded-lg px-3 py-2 text-muted-foreground">{t}</div>)}
    </div>
  );
  if (steg === 5) return (
    <div className={cn(MOCK, "space-y-3 text-sm")}>
      {[["Vad kan hända?", "Kunskap försvinner när nyckelpersoner slutar"], ["Varför skulle det kunna hända?", "Få personer kan våra system och rutiner"], ["Vad blir följden?", "Ärenden blir liggande och fel uppstår"]].map(([l, v]) => (
        <div key={l}><p className="text-xs font-medium text-muted-foreground">{l}</p><div className="mt-1 rounded-md border border-border bg-muted/30 px-3 py-2">{v}</div></div>
      ))}
    </div>
  );
  if (steg === 6) return (
    <div className={cn(MOCK, "text-sm")}>
      <div className="grid grid-cols-4 gap-1">
        {Array.from({ length: 16 }, (_, i) => {
          const s = 4 - Math.floor(i / 4), k = (i % 4) + 1;
          const niva = rikstniva(s, k) ?? "lag";
          return <div key={i} title={RISK_NIVA_LABEL[niva]} style={{ backgroundColor: RISK_NIVA_FARG[niva] }} className={cn("flex aspect-square items-center justify-center rounded text-xs font-semibold", niva === "medium" ? "text-black/70" : "text-white/90", s === 3 && k === 4 && "ring-2 ring-foreground ring-offset-2")}>{s * k}</div>;
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {(["lag", "medium", "hog", "kritisk"] as const).map((n) => <span key={n} className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: RISK_NIVA_FARG[n] }} />{RISK_NIVA_LABEL[n]}</span>)}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Sannolikhet 3 × konsekvens 4 = riskvärde 12</p>
    </div>
  );
  if (steg === 7) return (
    <div className={cn(MOCK, "space-y-2 text-sm")}>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sammanfattning av risk</p>
      {[["Risk", "Kunskap försvinner när nyckelpersoner slutar"], ["Riskvärde", "12 (Kritisk)"], ["Hantering", "Vi dokumenterar rutiner och lär upp en ersättare"]].map(([l, v]) => (
        <div key={l} className="grid grid-cols-[6rem_minmax(0,1fr)] gap-2"><span className="text-muted-foreground">{l}</span><span>{v}</span></div>
      ))}
      <div className="flex justify-end pt-1"><span className="rounded-md bg-primary px-3 py-1.5 text-primary-foreground">Spara risk</span></div>
    </div>
  );
  return <Flode markera={3} />;
}

const STEG = [
  { ikon: ShieldCheck, titel: "Vad är intern kontroll?", text: "Intern kontroll är vårt sätt att se till att Organisationen sköts rätt. Det handlar om fyra saker: att vi gör det vi ska, att vi följer lagar och regler, att våra siffror går att lita på och att fel och fusk upptäcks i tid. Det är ingen granskning av dig som chef. Det är ordning och reda som vi bygger tillsammans." },
  { ikon: HelpCircle, titel: "Varför gör vi det?", text: "Vi förvaltar människors hem och stora gemensamma värden. Då måste vi kunna visa att vi har koll. Styrelsen ansvarar för att den interna kontrollen fungerar, och både ägaren och revisorerna följer upp den. Men den största nyttan är vår egen: vi hittar problemen medan de är små och billiga att lösa." },
  { ikon: Users, titel: "Varför börjar det hos dig?", text: "Hittills har få varit med i det här arbetet. Nu börjar det hos dig, eftersom du och din grupp ser verksamheten bäst. Du registrerar de risker du ser. Internkontrollansvarig bereder riskerna och tar själv eller tillsammans med ledningsgruppen fram förslag till styrelsen, som beslutar om internkontrollplanen. Att registrera en risk är inte att erkänna ett fel. Det visar att du har koll." },
  { ikon: Lightbulb, titel: "Vad är en risk?", text: "En risk är något som kan gå fel i er verksamhet. Det kan vara sådant som gör att ni inte klarar ert uppdrag, att lagar och regler inte följs, att pengar hamnar fel eller att någon fuskar. Det som redan har hänt är ingen risk, det ska åtgärdas. Gör gärna arbetet tillsammans med din grupp." },
  { ikon: MousePointerClick, titel: "Öppna Identifiera risker", text: "I menyn till vänster, under Intern kontroll, väljer du Identifiera risker och sedan Registrera ny risk. Välj din enhet, året och det riskområde som passar bäst." },
  { ikon: PenLine, titel: "Beskriv risken", text: "Svara på tre frågor: Vad kan hända? Varför skulle det kunna hända? Vad blir följden? Skriv så att någon utanför enheten förstår. En risk per registrering." },
  { ikon: Scale, titel: "Bedöm sannolikhet och konsekvens", text: "Välj hur troligt det är att risken inträffar och hur allvarligt det blir, på skalan 1 till 4. Bedöm läget som det är i dag, med de rutiner ni redan har. Rodret räknar ut riskvärdet. Ett högt värde betyder att risken kan behöva tas med i internkontrollplanen." },
  { ikon: ClipboardCheck, titel: "Hantering och spara", text: "Under Hantering & kontroll beskriver du gärna hur ni håller risken under uppsikt i dag, med rutiner eller åtgärder. Det är valfritt, och du kan också lägga till kontrollmoment om ni redan vet vad som ska kontrolleras. Granska sammanfattningen och spara. Du kan ändra eller lägga till fler risker fram till sista dagen." },
  { ikon: ListChecks, titel: "Vad händer sen?", text: "Alla enheters risker samlas i en gemensam lista. Internkontrollansvarig bereder och tar själv eller tillsammans med ledningsgruppen fram förslag till styrelsen. Förslagets kontroller förbereds i januari och styrelsen fastställer planen i februari. Under Följ upp risker ser du I internkontrollplanen, Enhetens egna risker och Väntar på beslut. Därifrån genomför du kontroller och följer åtgärder. Rodret har ännu inget separat steg för styrelsens slutliga beslut. Nästa del här är Genomföra kontroller." },
] as const;

const DELAR = [
  { titel: "Del 1: Varför", fran: 0, till: 2 },
  { titel: "Del 2: Så gör du i Rodret", fran: 3, till: 8 },
] as const;

export function RiskGuide({ steg: s }: { steg?: number }) {
  const steg = Math.min(Math.max((s ?? 1) - 1, 0), STEG.length - 1);
  const aktuell = STEG[steg];
  const Ikon = aktuell?.ikon ?? ShieldCheck;
  const sista = steg === STEG.length - 1;

  const info = useQuery({
    queryKey: ["riskinventering-senaste"],
    queryFn: async () => {
      const { data } = await supabase.from("riskinventering").select("ar, rubrik, meddelande, sista_dag").eq("aktiv", true).order("ar", { ascending: false }).limit(1).maybeSingle();
      return data;
    },
  });
  const ar = info.data?.ar ?? new Date().getFullYear() + 1;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="text-sm font-medium text-primary">Intern kontroll · Guide för chefer</p>
        <h1 className="mt-1 text-2xl font-semibold">Så tar du fram risker för {ar}</h1>
        {info.data?.sista_dag && (
          <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
            <CalendarClock className="h-4 w-4" />Registrera era risker senast {formatSistaDag(info.data.sista_dag)}
          </p>
        )}
      </div>

      {info.data?.meddelande && (
        <Card><CardContent className="p-5">
          <p className="flex items-center gap-2 font-semibold"><ClipboardList className="h-4 w-4 text-primary" />{info.data.rubrik || "Från internkontrollansvarig"}</p>
          <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{info.data.meddelande}</p>
        </CardContent></Card>
      )}

      <nav aria-label="Steg i guiden" className="space-y-3">
        {DELAR.map((d) => (
          <div key={d.titel}>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{d.titel}</p>
            <div className="flex flex-wrap items-center gap-2">
              {STEG.slice(d.fran, d.till + 1).map((x, j) => {
                const i = d.fran + j;
                return (
                  <Link key={x.titel} to="/intern-kontroll/arsprocessen" search={{ del: "risker", steg: i + 1 }}
                    className={cn("flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
                      i === steg ? "border-primary bg-primary text-primary-foreground" : i < steg ? "border-primary/40 bg-primary/5 text-primary" : "border-border text-muted-foreground hover:bg-muted")}>
                    <span className="font-semibold">{i + 1}</span><span className="hidden sm:inline">{x.titel}</span>
                  </Link>
                );
              })}
              {d.fran === 0 && steg <= 2 && (
                <Link to="/intern-kontroll/arsprocessen" search={{ del: "risker", steg: 4 }} className="ml-1 text-sm font-medium text-primary underline underline-offset-4">Hoppa till hur du gör</Link>
              )}
            </div>
          </div>
        ))}
      </nav>

      <Card className="overflow-hidden">
        <CardContent className="grid gap-8 p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:p-10">
          <div className="min-w-0">
            <span className="inline-flex rounded-2xl bg-primary/10 p-3 text-primary"><Ikon className="h-6 w-6" /></span>
            <p className="mt-4 text-sm text-muted-foreground">Steg {steg + 1} av {STEG.length}</p>
            <h2 className="mt-1 text-xl font-semibold">{aktuell?.titel}</h2>
            <p className="mt-3 leading-relaxed">{aktuell?.text}</p>
            {sista && <Link to="/intern-kontroll/arsprocessen" search={{ del: "kontroller" }} className="mt-4 inline-block text-sm font-medium text-primary underline underline-offset-4">Fortsätt till Genomföra kontroller</Link>}
          </div>
          <div className="flex items-center"><div className="w-full"><Bild steg={steg} /></div></div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        {steg > 0 ? (
          <Button asChild variant="outline"><Link to="/intern-kontroll/arsprocessen" search={{ del: "risker", steg }}><ArrowLeft className="mr-2 h-4 w-4" />Föregående</Link></Button>
        ) : <span />}
        <div className="flex gap-2">
          {!sista && <Button asChild variant="outline"><Link to="/intern-kontroll/arsprocessen" search={{ del: "risker", steg: steg + 2 }}>Nästa<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>}
          <Button asChild><Link to="/intern-kontroll/risk/ny">Registrera risk</Link></Button>
        </div>
      </div>
    </div>
  );
}
