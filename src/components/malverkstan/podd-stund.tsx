import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchAktivtDokument, skapaSignatarUrl, type Systemdokument } from "@/lib/systemdokument";
import { Headphones, Play, Pause, RotateCcw, Coffee } from "lucide-react";
import { cn } from "@/lib/utils";
import poddBild from "@/assets/podd-lyssnare.jpg";
import poddAvsnitt1 from "@/assets/podd-avsnitt-1.m4a.asset.json";
import poddAvsnitt2 from "@/assets/podd-avsnitt-2.m4a.asset.json";

/** Poddnycklar laddas upp under Administration → Dokument. */
export const PODD_NYCKLAR = ["podd_affarsplan_1", "podd_affarsplan_2"] as const;

const AVSNITT: {
  nyckel: string;
  nummer: number;
  rubrik: string;
  ingress: string;
  inbyggdUrl?: string;
}[] = [
  {
    nyckel: PODD_NYCKLAR[0],
    nummer: 1,
    rubrik: "Ljudguide",
    ingress: "Lägg till organisationens egen ljudguide.",
    inbyggdUrl: poddAvsnitt1.url,
  },
  {
    nyckel: PODD_NYCKLAR[1],
    nummer: 2,
    rubrik: "Ljudguide",
    ingress: "Lägg till organisationens egen ljudguide.",
    inbyggdUrl: poddAvsnitt2.url,
  },
];

function formatTid(s: number): string {
  if (!Number.isFinite(s) || s <= 0) return "0:00";
  const m = Math.floor(s / 60);
  const rest = Math.floor(s % 60);
  return `${m}:${String(rest).padStart(2, "0")}`;
}

function Avsnitt({
  nummer,
  rubrik,
  ingress,
  nyckel,
  inbyggdUrl,
  spelasNu,
  setSpelasNu,
}: {
  nummer: number;
  rubrik: string;
  ingress: string;
  nyckel: string;
  inbyggdUrl?: string;
  spelasNu: string | null;
  setSpelasNu: (n: string | null) => void;
}) {
  const dok = useQuery({
    queryKey: ["systemdokument-aktivt", nyckel],
    queryFn: () => fetchAktivtDokument(nyckel),
    enabled: !inbyggdUrl,
  });
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [url, setUrl] = useState<string | null>(inbyggdUrl ?? null);
  const [laddar, setLaddar] = useState(false);
  const [tid, setTid] = useState(0);
  const [langd, setLangd] = useState(0);

  const fil = (dok.data ?? null) as Systemdokument | null;
  const aktiv = spelasNu === nyckel;
  const saknas = !inbyggdUrl && !fil && !dok.isLoading;

  // Pausa när ett annat avsnitt startas.
  useEffect(() => {
    if (!aktiv) audioRef.current?.pause();
  }, [aktiv]);

  const spela = async () => {
    if (!inbyggdUrl && !fil) {
      toast.info("Avsnittet är inte inlagt i Rodret ännu");
      return;
    }
    try {
      if (aktiv) {
        audioRef.current?.pause();
        setSpelasNu(null);
        return;
      }
      let src = url;
      if (!src && fil) {
        setLaddar(true);
        src = await skapaSignatarUrl(fil.fil_path);
        setUrl(src);
        setLaddar(false);
      }
      setSpelasNu(nyckel);
      requestAnimationFrame(() => void audioRef.current?.play());
    } catch (e) {
      setLaddar(false);
      toast.error("Kunde inte spela upp avsnittet", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  const andel = langd > 0 ? Math.min(100, (tid / langd) * 100) : 0;

  return (
    <div className="flex flex-col items-center gap-3 rounded-xl bg-white/70 p-4 text-center">
      <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={spela}
        disabled={laddar}
        aria-label={aktiv ? `Pausa avsnitt ${nummer}` : `Spela avsnitt ${nummer}`}
        className={cn(
          "group relative flex h-24 w-24 items-center justify-center rounded-full transition-transform",
          "shadow-lg hover:scale-105 active:scale-95 disabled:opacity-60",
          aktiv ? "bg-brand-red text-white" : "bg-white text-brand-red ring-2 ring-brand-red/30",
          saknas && "opacity-60",
        )}
      >
        {/* Pulserande ring när avsnittet spelas */}
        {aktiv && (
          <span className="absolute inset-0 animate-ping rounded-full bg-brand-red/30" aria-hidden />
        )}
        {aktiv ? (
          <Pause className="relative h-9 w-9" />
        ) : (
          <Play className="relative ml-1 h-9 w-9 fill-current" />
        )}
        <span
          className={cn(
            "absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full font-sans text-xs font-bold",
            aktiv ? "bg-white text-brand-red" : "bg-brand-red text-white",
          )}
        >
          {nummer}
        </span>
      </button>
        {langd > 0 && (
          <span className="inline-flex items-center rounded-full bg-brand-red/10 px-2.5 py-1 font-hand text-xs text-brand-red">
            {formatTid(langd)} min
          </span>
        )}
      </div>

      <div>
        <div className="font-sans text-base font-bold leading-tight">{rubrik}</div>
        <p className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground">{ingress}</p>
      </div>

      {saknas ? (
        <p className="font-hand text-sm text-muted-foreground">
          Avsnittet är inte inlagt i Rodret ännu.
        </p>
      ) : (
        <div className="w-full max-w-xs">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-brand-red transition-[width] duration-300"
              style={{ width: `${andel}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-center gap-3 font-hand text-xs text-muted-foreground">
            <span>
              {laddar ? "Hämtar…" : formatTid(tid)} / {formatTid(langd)}
            </span>
            {tid > 0 && (
              <button
                type="button"
                className="inline-flex items-center gap-1 hover:text-brand-red"
                onClick={() => {
                  if (audioRef.current) audioRef.current.currentTime = 0;
                }}
              >
                <RotateCcw className="h-3 w-3" />
                Börja om
              </button>
            )}
          </div>
        </div>
      )}

      {url && (
        <audio
          ref={audioRef}
          src={url}
          preload="metadata"
          onTimeUpdate={(e) => setTid(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            const a = e.currentTarget;
            a.muted = false;
            a.volume = 1;
            setLangd(a.duration);
          }}
          onEnded={() => setSpelasNu(null)}
        />
      )}
    </div>
  );
}

export function PoddStund() {
  const [spelasNu, setSpelasNu] = useState<string | null>(null);

  return (
    <section className="mb-6 overflow-hidden rounded-xl border border-brand-red/30 bg-brand-red/5">
      <div className="relative">
        <img
          src={poddBild}
          alt="Två kollegor som lyssnar på podd med hörlurar"
          loading="lazy"
          width={1024}
          height={640}
          className="h-56 w-full object-cover object-[center_30%] sm:h-72"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-white via-white/10 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-end gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-red text-white">
            <Headphones className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-hand text-xs text-muted-foreground">Paus i planeringsdagen</div>
            <div className="font-sans text-xl font-bold leading-tight">Poddstunden</div>
          </div>
          <span className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 font-hand text-xs text-muted-foreground shadow-sm">
            <Coffee className="h-3.5 w-3.5" />
            Passa på att fika
          </span>
        </div>
      </div>

      <p className="px-4 pt-3 font-serif text-sm text-muted-foreground">
        Två korta avsnitt om affärsplanen. Sätt på högtalarna, luta er tillbaka och lyssna
        tillsammans. Tryck på knappen för att starta.
      </p>

      <div className="grid gap-3 p-4 sm:grid-cols-2">
        {AVSNITT.map((a) => (
          <Avsnitt key={a.nyckel} {...a} spelasNu={spelasNu} setSpelasNu={setSpelasNu} />
        ))}
      </div>
    </section>
  );
}
