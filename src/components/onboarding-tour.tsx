import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { X, ArrowRight, ArrowLeft, Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TUR_STEG, sattTurVisad } from "@/lib/onboarding";

const HANDELSE = "rodret:starta-tur";

/** Starta den guidade turen från var som helst i appen. */
export function startaTur() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(HANDELSE));
}

type Ruta = { top: number; left: number; width: number; height: number };

export function OnboardingTour({ userId, autoStart }: { userId?: string; autoStart: boolean }) {
  const [aktiv, setAktiv] = useState(false);
  const [index, setIndex] = useState(0);
  const [ruta, setRuta] = useState<Ruta | null>(null);
  const [monterad, setMonterad] = useState(false);

  useEffect(() => setMonterad(true), []);

  useEffect(() => {
    const start = () => {
      setIndex(0);
      setAktiv(true);
    };
    window.addEventListener(HANDELSE, start);
    return () => window.removeEventListener(HANDELSE, start);
  }, []);

  useEffect(() => {
    if (autoStart) {
      const t = window.setTimeout(() => {
        setIndex(0);
        setAktiv(true);
      }, 700);
      return () => window.clearTimeout(t);
    }
  }, [autoStart]);

  const steg = TUR_STEG[index];

  useLayoutEffect(() => {
    if (!aktiv || !steg) return;
    const mat = () => {
      if (!steg.target) return setRuta(null);
      const el = document.querySelector<HTMLElement>(`[data-tour="${steg.target}"]`);
      if (!el) return setRuta(null);
      const r = el.getBoundingClientRect();
      setRuta({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    mat();
    window.addEventListener("resize", mat);
    window.addEventListener("scroll", mat, true);
    return () => {
      window.removeEventListener("resize", mat);
      window.removeEventListener("scroll", mat, true);
    };
  }, [aktiv, steg]);

  const stang = () => {
    setAktiv(false);
    sattTurVisad(userId, true);
  };

  if (!aktiv || !monterad || !steg) return null;

  const sista = index === TUR_STEG.length - 1;
  const padding = 8;

  // Placera bubblan intill det markerade elementet, annars centrerat.
  const bubbla: React.CSSProperties = ruta
    ? (() => {
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const bredd = Math.min(360, vw - 32);
        const tillHoger = ruta.left + ruta.width + 20 + bredd < vw;
        const left = tillHoger
          ? ruta.left + ruta.width + 20
          : Math.max(16, Math.min(ruta.left, vw - bredd - 16));
        const top = tillHoger
          ? Math.max(16, Math.min(ruta.top, vh - 260))
          : ruta.top + ruta.height + 20 + 240 < vh
            ? ruta.top + ruta.height + 20
            : Math.max(16, ruta.top - 240);
        return { top, left, width: bredd };
      })()
    : {
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
        width: "min(420px, calc(100vw - 32px))",
      };

  return createPortal(
    <div className="fixed inset-0 z-[100]">
      {/* Bakgrund som dämpar allt utom markeringen */}
      <div className="absolute inset-0 bg-foreground/55 backdrop-blur-[1px]" onClick={stang} />

      {ruta && (
        <div
          className="pointer-events-none absolute rounded-xl ring-4 ring-brand-red transition-all duration-300"
          style={{
            top: ruta.top - padding,
            left: ruta.left - padding,
            width: ruta.width + padding * 2,
            height: ruta.height + padding * 2,
            boxShadow: "0 0 0 9999px rgba(0,0,0,0.001)",
            background: "hsl(var(--card) / 0.06)",
          }}
        />
      )}

      <div
        className="absolute rounded-2xl border border-border bg-card p-5 shadow-2xl"
        style={bubbla}
      >
        <button
          type="button"
          onClick={stang}
          aria-label="Avbryt rundturen"
          className="absolute right-3 top-3 rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="font-hand text-lg text-brand-red">
          Steg {index + 1} av {TUR_STEG.length}
        </p>
        <h3 className="mt-0.5 pr-6 font-sans text-lg font-extrabold text-foreground">{steg.titel}</h3>
        <p className="mt-2 font-serif text-sm text-muted-foreground">{steg.text}</p>

        <div className="mt-5 flex items-center justify-between gap-2">
          <div className="flex gap-1">
            {TUR_STEG.map((_, i) => (
              <span
                key={i}
                className={
                  "h-1.5 w-4 rounded-full transition-colors " +
                  (i === index ? "bg-brand-red" : i < index ? "bg-brand-red/40" : "bg-border")
                }
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            {index > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setIndex((i) => i - 1)}>
                <ArrowLeft className="mr-1 h-4 w-4" /> Bakåt
              </Button>
            )}
            {sista ? (
              <Button size="sm" onClick={stang}>
                Klart
              </Button>
            ) : (
              <Button size="sm" onClick={() => setIndex((i) => i + 1)}>
                Nästa <ArrowRight className="ml-1 h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
