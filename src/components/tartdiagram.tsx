import { useEffect, useState } from "react";

// Ringdiagram i SVG: tydliga bitar med mellanrum, mjuk inväxning, procent på bitarna och detaljer i mitten vid hovring/val.
export type Tartbit = { id: string; etikett: string; varde: number; farg: string; kort?: string };

function useVaxt() {
  const [klar, setKlar] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setKlar(true)); return () => cancelAnimationFrame(t); }, []);
  return klar;
}

export function Tartdiagram({ bitar, mitt, undertext, valt, onValj }: { bitar: Tartbit[]; mitt: string; undertext: string; valt?: string | null; onValj?: (id: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  const klar = useVaxt();
  const summa = bitar.reduce((s, b) => s + b.varde, 0);
  const r = 84, bredd = 30, omkrets = 2 * Math.PI * r, glapp = 3;
  const fokus = hover ?? valt ?? null;
  const aktiv = bitar.find((b) => b.id === fokus);
  let start = 0;
  const delar = bitar.filter((b) => b.varde > 0).map((b) => {
    const langd = (b.varde / summa) * omkrets;
    const v = ((start + langd / 2) / omkrets) * 2 * Math.PI - Math.PI / 2;
    const d = { b, langd, start, x: 110 + r * Math.cos(v), y: 110 + r * Math.sin(v), andel: Math.round((b.varde / summa) * 100) };
    start += langd;
    return d;
  });
  const flera = delar.length > 1;
  return (
    <svg viewBox="0 0 220 220" className="mx-auto h-80 w-80 drop-shadow-sm xl:h-96 xl:w-96" role="img" aria-label={`${mitt} ${undertext}`} onMouseLeave={() => setHover(null)}>
      <circle cx="110" cy="110" r={r + bredd / 2 + 6} fill="none" stroke="var(--border)" strokeWidth="0.75" strokeDasharray="1.5 3" />
      <circle cx="110" cy="110" r={r} fill="none" stroke="var(--muted)" strokeWidth={bredd} />
      {summa > 0 && delar.map(({ b, langd, start: st }) => {
        const on = fokus === b.id;
        const synlig = Math.max(langd - (flera ? glapp : 0), 0.5);
        return (
          <circle key={b.id} cx="110" cy="110" r={r} fill="none" stroke={b.farg} strokeWidth={on ? bredd + 10 : bredd}
            strokeDasharray={`${klar ? synlig : 0} ${omkrets}`} strokeDashoffset={-st} transform="rotate(-90 110 110)"
            opacity={fokus && !on ? 0.3 : 1}
            className={`motion-safe:transition-[stroke-dasharray,stroke-width,opacity] motion-safe:duration-700 motion-safe:ease-out ${onValj ? "cursor-pointer" : ""}`}
            onMouseEnter={() => setHover(b.id)} onClick={() => onValj?.(b.id)}>
            <title>{`${b.etikett}: ${b.varde} st (${Math.round((b.varde / summa) * 100)}%)`}</title>
          </circle>
        );
      })}
      {klar && delar.filter((d) => d.andel >= 6).map((d) => (
        <text key={d.b.id} x={d.x} y={d.y} textAnchor="middle" dominantBaseline="central" pointerEvents="none"
          className="text-[11px] font-bold" style={{ fill: "var(--primary-foreground)", opacity: fokus && fokus !== d.b.id ? 0.4 : 1 }}>
          {d.b.kort ?? `${d.andel}%`}
        </text>
      ))}
      <circle cx="110" cy="110" r={r - bredd / 2 - 8} fill="var(--card)" stroke="var(--border)" strokeWidth="0.75" />
      {aktiv ? (
        <foreignObject x="56" y="62" width="108" height="96" pointerEvents="none">
          <div className="flex h-full flex-col items-center justify-center text-center">
            <span className="mb-1 h-1.5 w-8 rounded-full" style={{ background: aktiv.farg }} />
            <span className="text-2xl font-bold leading-none tabular-nums">{summa ? Math.round((aktiv.varde / summa) * 100) : 0}%</span>
            <span className="mt-0.5 text-[9px] font-semibold text-muted-foreground">{aktiv.varde} mål</span>
            <span className="mt-1 line-clamp-2 text-[9px] leading-tight">{aktiv.kort ? `${aktiv.kort}. ` : ""}{aktiv.etikett}</span>
          </div>
        </foreignObject>
      ) : (<>
        <text x="110" y="108" textAnchor="middle" className="fill-foreground text-[30px] font-bold tabular-nums">{mitt}</text>
        <text x="110" y="128" textAnchor="middle" className="fill-muted-foreground text-[10px] font-medium">{undertext}</text>
      </>)}
    </svg>
  );
}

// Halvcirkelmätare för en andel, t.ex. hur stor del av målen som har hållbarhetsperspektiv.
export function Andelsmatare({ procent, farg, etikett }: { procent: number; farg: string; etikett: string }) {
  const klar = useVaxt();
  const r = 70, l = Math.PI * r, p = Math.max(0, Math.min(100, procent));
  return (
    <svg viewBox="0 0 180 104" className="mx-auto w-full max-w-[220px]" role="img" aria-label={`${p}% ${etikett}`}>
      <path d={`M20 92 A${r} ${r} 0 0 1 160 92`} fill="none" stroke="var(--muted)" strokeWidth="16" strokeLinecap="round" />
      <path d={`M20 92 A${r} ${r} 0 0 1 160 92`} fill="none" stroke={farg} strokeWidth="16" strokeLinecap="round"
        strokeDasharray={`${klar ? (p / 100) * l : 0} ${l}`} className="motion-safe:transition-[stroke-dasharray] motion-safe:duration-700 motion-safe:ease-out" />
      <text x="90" y="86" textAnchor="middle" className="fill-foreground text-[30px] font-bold tabular-nums">{p}%</text>
    </svg>
  );
}
