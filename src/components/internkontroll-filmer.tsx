import { useState } from "react";
import { FilmSpelare } from "@/components/introfilm";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { IK_FILMER } from "@/lib/ik-filmer";
import { PlayCircle } from "lucide-react";

export function InternkontrollFilmer() {
  const [vald, setVald] = useState("risker");
  return (
    <section aria-labelledby="ik-filmer-rubrik" className="space-y-5 border-t border-border py-8 md:py-10">
      <div><p className="text-sm font-semibold text-brand-red">Videoguide</p><h2 id="ik-filmer-rubrik" className="mt-1 font-sans text-2xl font-bold">Se hur du gör i Rodret</h2></div>
      <Tabs value={vald} onValueChange={setVald}>
        <TabsList className="grid h-auto w-full grid-cols-1 gap-1 border border-border bg-card p-1.5 sm:grid-cols-3">
          {IK_FILMER.map((film, i) => <TabsTrigger key={film.id} value={film.id} className="min-h-12 gap-2 whitespace-normal px-3 py-3 data-[state=active]:bg-accent data-[state=active]:text-accent-foreground"><PlayCircle className="h-4 w-4 shrink-0" />{i + 1}. {film.titel}</TabsTrigger>)}
        </TabsList>
        {IK_FILMER.map((film) => <TabsContent key={film.id} value={film.id} className="mt-5 space-y-4">
          <p className="text-sm leading-relaxed text-muted-foreground">{film.text}</p>
          <FilmSpelare key={film.id} src={film.src} kapitel={film.kapitel} undertext={film.undertext} poster={film.poster} />
          {film.id === "risker" && <p className="border-l-2 border-brand-teal pl-4 text-sm leading-relaxed text-muted-foreground">Förtydligande till filmen: internkontrollansvarig bereder riskerna och tar själv eller tillsammans med ledningsgruppen fram förslag. Styrelsen fastställer planen. Rodret har ännu inget separat steg för styrelsens slutliga beslut.</p>}
        </TabsContent>)}
      </Tabs>
    </section>
  );
}