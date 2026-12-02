import { useEffect, useRef, useState } from "react";
import { PlayCircle, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import film from "@/assets/rodret-introfilm.mp4.asset.json";
import { Button } from "@/components/ui/button";

export const KAPITEL = [
  { t: 0, namn: "Välkommen till Rodret" },
  { t: 35, namn: "Rundturen och hjälptexterna" },
  { t: 80, namn: "Målverkstaden: teamet och poddstunden" },
  { t: 134, namn: "Målverkstaden: nuläge" },
  { t: 183, namn: "Målverkstaden: önskat läge" },
  { t: 236, namn: "Målverkstaden: förflyttningen" },
  { t: 283, namn: "Målverkstaden: vad kan vi påverka?" },
  { t: 345, namn: "Målverkstaden: hyresgästerna" },
  { t: 383, namn: "Målverkstaden: registrera verksamhetsmål" },
  { t: 413, namn: "Registrera mål, steg för steg" },
  { t: 490, namn: "Aktiviteter och överför" },
  { t: 534, namn: "Framtidsbilden (Vår verksamhet 2028)" },
  { t: 561, namn: "Mitt team och do-boarden" },
  { t: 598, namn: "Det enklare sättet att registrera mål" },
  { t: 633, namn: "Aktiviteter och skicka in" },
  { t: 656, namn: "Sammanfattning" },
];

const SETT = "rodret:introfilm-sedd";
const tid = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Öppna filmen var som helst ifrån, valfritt på en viss sekund. */
export function oppnaIntrofilm(start = 0) {
  window.dispatchEvent(new CustomEvent("rodret:introfilm", { detail: start }));
}

export function IntrofilmDialog() {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(0);
  useEffect(() => {
    const h = (e: Event) => {
      setStart(Number((e as CustomEvent).detail) || 0);
      setOpen(true);
      localStorage.setItem(SETT, "1");
      window.dispatchEvent(new Event("rodret:introfilm-sedd"));
    };
    window.addEventListener("rodret:introfilm", h);
    return () => window.removeEventListener("rodret:introfilm", h);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>Så använder du Rodret</DialogTitle>
          <DialogDescription>Välj ett kapitel för att hoppa direkt dit.</DialogDescription>
        </DialogHeader>
        <FilmSpelare src={film.url} kapitel={KAPITEL} start={start} autoplay />
        <p className="text-xs text-muted-foreground">
          <span className="font-semibold">Hörs inget ljud?</span> Kolla att fliken inte är tystad och att datorns ljud är på. I Windows kan webbläsaren vara nedskruvad separat: högerklicka på högtalaren nere till höger, välj <span className="font-semibold">Volymmixer</span> och dra upp Edge eller Chrome.
        </p>
      </DialogContent>
    </Dialog>
  );
}

export type FilmKapitel = { t: number; namn: string };

/** Videospelare med klickbar kapitellista. Används av videoguiden och av andra filmer i Rodret. */
export function FilmSpelare({ src, kapitel, start = 0, autoplay = false, undertext, poster }: {
  src: string;
  kapitel: readonly FilmKapitel[];
  start?: number;
  autoplay?: boolean;
  undertext?: string;
  poster?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [blockerad, setBlockerad] = useState(false);
  const hoppa = (t: number) => {
    const v = ref.current;
    if (!v) return;
    v.muted = false;
    v.volume = 1;
    v.currentTime = t;
    v.play().catch(() => setBlockerad(true));
  };
  if (!src) return <p className="py-6 text-muted-foreground">Ingen film tillagd.</p>;
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_15rem]">
      <div className="relative">
        <video
          ref={ref}
          src={src}
          poster={poster}
          controls
          playsInline
          preload={autoplay ? "auto" : "metadata"}
          className="aspect-video w-full rounded-lg bg-muted"
          onPlay={() => setBlockerad(false)}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            v.muted = false;
            v.volume = 1;
            if (start) v.currentTime = start;
            if (autoplay) v.play().catch(() => setBlockerad(true));
          }}
        >
          {undertext && <track kind="subtitles" srcLang="sv" label="Svenska" src={undertext} default />}
        </video>
        {blockerad && (
          <Button
            onClick={() => {
              const v = ref.current;
              if (!v) return;
              v.muted = false;
              v.volume = 1;
              void v.play();
            }}
            className="absolute inset-0 m-auto flex h-14 w-fit items-center gap-2 rounded-full bg-brand-red px-5 font-semibold text-primary-foreground shadow-lg"
          >
            <PlayCircle className="h-6 w-6" /> Spela upp med ljud
          </Button>
        )}
      </div>
      <ol className="max-h-[60vh] space-y-0.5 overflow-auto text-sm">
        {kapitel.map((k) => (
          <li key={k.t}>
            <Button
              variant="ghost"
              onClick={() => hoppa(k.t)}
              className="h-auto min-h-10 w-full justify-start gap-2 whitespace-normal rounded-md px-2 py-2 text-left"
            >
              <span className="w-10 shrink-0 tabular-nums text-muted-foreground">{tid(k.t)}</span>
              <span>{k.namn}</span>
            </Button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Diskret ruta på Hem som visas tills filmen setts eller rutan stängts. */
export function IntrofilmRuta() {
  const [visa, setVisa] = useState(false);
  useEffect(() => {
    setVisa(!localStorage.getItem(SETT));
    const h = () => setVisa(false);
    window.addEventListener("rodret:introfilm-sedd", h);
    return () => window.removeEventListener("rodret:introfilm-sedd", h);
  }, []);
  if (!visa) return null;
  return (
    <div className="mb-6 flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
      <PlayCircle className="h-6 w-6 shrink-0 text-brand-red" />
      <p className="flex-1 text-sm">
        <span className="font-semibold">Så använder du Rodret.</span> Se videoguiden (11 min), eller hoppa direkt till det du behöver.
      </p>
      <button
        type="button"
        onClick={() => oppnaIntrofilm()}
        className="rounded-md bg-brand-red px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-brand-red/90"
      >
        Se filmen
      </button>
      <button
        type="button"
        aria-label="Stäng"
        onClick={() => { localStorage.setItem(SETT, "1"); setVisa(false); }}
        className="rounded-md p-1 text-muted-foreground hover:bg-muted"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
