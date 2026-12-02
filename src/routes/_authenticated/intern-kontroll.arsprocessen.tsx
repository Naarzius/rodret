import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { InternkontrollProcess } from "@/components/internkontroll-process";
import { InternkontrollFlode } from "@/components/internkontroll-flode";
import { RiskGuide } from "@/components/internkontroll-riskguide";
import { FilmSpelare } from "@/components/introfilm";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ArrowRight, BookOpen, ClipboardCheck, Search, ShieldCheck } from "lucide-react";
import { aktivtIkSteg, type IkStegId, type IkFlodeId } from "@/lib/ik-process";
import { IK_FILMER } from "@/lib/ik-filmer";

type Del = "risker" | "kontroller" | "atgarder";
const DELAR: { id: Del; titel: string; ikon: typeof Search; steg: readonly IkFlodeId[] }[] = [
  { id: "risker", titel: "Identifiera risker", ikon: Search, steg: ["identifiera", "beslut"] },
  { id: "kontroller", titel: "Genomföra kontroller", ikon: ClipboardCheck, steg: ["planera", "kontrollera"] },
  { id: "atgarder", titel: "Åtgärder och uppföljning", ikon: ShieldCheck, steg: ["atgarda", "folja-upp"] },
];
export const Route = createFileRoute("/_authenticated/intern-kontroll/arsprocessen")({
  validateSearch: (s: Record<string, unknown>): { del?: Del; steg?: number } => {
    const del = s["del"];
    const n = Number(s["steg"]);
    return { ...(del === "risker" || del === "kontroller" || del === "atgarder" ? { del } : {}), ...(Number.isFinite(n) && n > 0 ? { steg: Math.floor(n) } : {}) };
  },
  head: () => ({ meta: [
    { title: "Så arbetar vi med internkontroll | Rodret Organisationen" },
    { name: "description", content: "Samlad vägledning med årshjul, filmer och läsbara steg för risker, kontroller, åtgärder och uppföljning i Rodret." },
    { property: "og:title", content: "Så arbetar vi med internkontroll | Rodret Organisationen" },
    { property: "og:description", content: "Alla guider och filmer om internkontroll på samma sida." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Arsprocessen,
});

function Arsprocessen() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [steg, setSteg] = useState<IkStegId>("kontrollera");
  useEffect(() => setSteg(aktivtIkSteg(new Date().getMonth())), []);
  return <div className="space-y-6">

    <Button size="lg" variant={search.del || search.steg ? "outline" : "default"} className="h-auto min-h-14 w-full gap-3 whitespace-normal py-4 sm:w-auto" onClick={() => { void navigate({ search: search.del || search.steg ? {} : { del: "risker" }, resetScroll: true }); }}>{search.del || search.steg ? <ArrowLeft className="h-5 w-5" /> : <BookOpen className="h-5 w-5" />}{search.del || search.steg ? "Tillbaka till årshjulet" : "Visa guider och steg"}{!search.del && !search.steg && <ArrowRight className="h-5 w-5" />}</Button>
    {!search.del && !search.steg && <section aria-label="Året i korthet" className="bg-card px-5 py-6 md:px-8">
      <InternkontrollProcess aktivtSteg={steg} />
    </section>}

    {(search.del || search.steg) && <div id="ik-guider"><Tabs value={search.del ?? "risker"} onValueChange={(del) => { if (del === "risker" || del === "kontroller" || del === "atgarder") void navigate({ search: { del }, resetScroll: false }); }}>
      <TabsList className="grid h-auto w-full grid-cols-1 gap-1 border border-border bg-card p-1.5 sm:grid-cols-3">
        {DELAR.map((del, i) => <TabsTrigger key={del.id} value={del.id} className="min-h-14 gap-2 whitespace-normal px-3 py-3 data-[state=active]:bg-accent data-[state=active]:text-accent-foreground"><del.ikon className="h-5 w-5 shrink-0" />{i + 1}. {del.titel}</TabsTrigger>)}
      </TabsList>
      {DELAR.map((del) => {
        const film = IK_FILMER.find((f) => f.id === del.id);
        return <TabsContent key={del.id} value={del.id} className="mt-6 space-y-6">
          <h2 className="text-xl font-bold">{del.titel}</h2>
          {film && <section aria-label={`Film: ${del.titel}`} className="space-y-4"><h3 className="text-base font-semibold">Se filmen</h3><p className="text-sm text-muted-foreground">{film.text}</p><FilmSpelare key={del.id} src={film.src} kapitel={film.kapitel} undertext={film.undertext} poster={film.poster} />{del.id === "risker" && <p className="border-l-2 border-brand-teal pl-4 text-sm leading-relaxed text-muted-foreground">Internkontrollansvarig bereder och tar själv eller tillsammans med ledningsgruppen fram förslag. Styrelsen fastställer planen. Rodret har ännu inget separat steg för styrelsens slutliga beslut.</p>}</section>}
          {del.id === "risker" && <details key={search.steg ? "guide-oppnad" : "guide"} open={Boolean(search.steg)} className="border-y border-border bg-card px-5 py-5"><summary className="cursor-pointer text-lg font-semibold">Läs guiden: ta fram risker</summary><div className="pt-6"><RiskGuide {...(search.steg ? { steg: search.steg } : {})} /></div></details>}
          <InternkontrollFlode key={del.id} ids={del.steg} />
        </TabsContent>;
      })}
    </Tabs></div>}
  </div>;
}
