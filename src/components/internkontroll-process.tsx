import type React from "react";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ClipboardCheck, FileBarChart, Gavel, ListChecks, Repeat, Search, ScanEye, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { usePermissions } from "@/hooks/use-permissions";
import { IK_PROCESS, IK_PROCESS_ATERKOPPLING, IK_PROCESS_UPPSTART, type IkSteg, type IkStegId } from "@/lib/ik-process";

const IKON: Record<IkStegId, LucideIcon> = {
  identifiera: Search,
  bereda: ScanEye,
  planera: ListChecks,
  besluta: Gavel,
  kontrollera: ClipboardCheck,
  rapportera: FileBarChart,
};

const TON: Record<IkStegId, { kort: string; ikon: string }> = {
  identifiera: { kort: "from-brand-red/12 via-brand-red-soft/10", ikon: "from-brand-red to-brand-burgundy" },
  bereda: { kort: "from-org-yellow/20 via-brand-cream/30", ikon: "from-org-yellow to-brand-red" },
  planera: { kort: "from-brand-teal/12 via-brand-cream/25", ikon: "from-brand-teal to-brand-ink" },
  besluta: { kort: "from-brand-burgundy/12 via-brand-cream/25", ikon: "from-brand-burgundy to-brand-ink" },
  kontrollera: { kort: "from-brand-teal/15 via-brand-teal/5", ikon: "from-brand-teal to-brand-green" },
  rapportera: { kort: "from-brand-green/15 via-brand-cream/25", ikon: "from-brand-green to-brand-teal" },
};

function StegKort({ steg, nr, aktiv, klar, klickbar }: { steg: IkSteg; nr: number; aktiv: boolean; klar: boolean; klickbar: boolean }) {
  const Ikon = IKON[steg.id];
  const ton = TON[steg.id];
  return (
    <div
      className={
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card bg-linear-to-br to-card p-6 xl:p-4 transition-all duration-200 " + ton.kort + " " +
        (aktiv
          ? "border-brand-teal shadow-lg ring-4 ring-brand-teal/10"
          : "border-border shadow-sm" + (klickbar ? " hover:-translate-y-0.5 hover:border-brand-red/40 hover:shadow-md" : ""))
      }
    >
      <div className="flex items-center justify-between gap-3">
        <span
          className={
            "flex h-12 w-12 xl:h-10 xl:w-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br text-white shadow-md " +
            ton.ikon + (klar ? " opacity-70" : "")
          }
        >
          <Ikon className="h-6 w-6" aria-hidden />
        </span>
        <span className={"font-sans text-3xl xl:text-2xl font-bold tabular-nums " + (aktiv ? "text-brand-teal" : "text-foreground/15")}>
          {String(nr).padStart(2, "0")}
        </span>
      </div>
      <div className="mt-5 xl:mt-3 font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">{steg.nar}</div>
      <h3 className="mt-1 font-sans text-lg xl:text-base font-bold leading-snug">{steg.rubrik}</h3>
      <p className="mt-2 flex-1 text-[15px] leading-relaxed xl:text-[13px] xl:leading-snug text-muted-foreground">{steg.text}</p>
      <div className="mt-4 xl:mt-2 flex items-center justify-between gap-2 border-t border-border pt-3">
        <span className="min-w-0 font-sans text-xs font-semibold text-brand-burgundy">{steg.vem}</span>
        {klickbar && <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand-red" aria-hidden />}
      </div>
    </div>
  );
}


const MANADER = ["Jan", "Feb", "Mar", "Apr", "Maj", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dec"];
const FARG: Record<IkStegId, string> = {
  identifiera: "red",
  bereda: "yellow",
  planera: "teal",
  besluta: "burgundy",
  kontrollera: "green",
  rapportera: "ink",
};
const C = 210;
const RINGAR = [92, 120, 148, 176];
/** Januari högst upp, medurs. */
const vinkel = (manad: number) => (manad * 30 * Math.PI) / 180;
const punkt = (r: number, a: number) => [C + r * Math.sin(a), C - r * Math.cos(a)] as const;

/** Båge längs radien r mellan två vinklar. */
function bage(r: number, a0: number, a1: number) {
  const [x0, y0] = punkt(r, a0);
  const [x1, y1] = punkt(r, a1);
  return `M ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1}`;
}

function Arshjul({ aktivtSteg, valt, onValj }: { aktivtSteg: IkStegId; valt: IkStegId | null; onValj: (id: IkStegId | null) => void }) {
  const manad = new Date().getMonth();
  const aktivNr = IK_PROCESS.findIndex((s) => s.id === aktivtSteg) + 1;
  const aktivSteg = IK_PROCESS[aktivNr - 1];
  return (
    <div className="mx-auto w-full max-w-[560px]">
      <svg viewBox="0 0 420 420" className="h-auto w-full" role="img" aria-label="Årshjul för internkontrollen, januari högst upp">
        <defs>
          {/* Ljus överst, skugga nederst: diskret 3D-känsla på alla bågar. */}
          <linearGradient id="ik-ljus" gradientUnits="userSpaceOnUse" x1="0" y1="20" x2="0" y2="400">
            <stop offset="0%" stopColor="#fff" stopOpacity={0.18} />
            <stop offset="50%" stopColor="#fff" stopOpacity={0} />
            <stop offset="100%" stopColor="#000" stopOpacity={0.08} />
          </linearGradient>
          <filter id="ik-skugga" filterUnits="userSpaceOnUse" x="0" y="0" width="420" height="420">
            <feDropShadow dx="0" dy="1.5" stdDeviation="1.5" floodColor="#000" floodOpacity="0.18" />
          </filter>
          {IK_PROCESS.map((s) => (
            <filter key={s.id} id={`ik-glod-${s.id}`} filterUnits="userSpaceOnUse" x="0" y="0" width="420" height="420">
              <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000" floodOpacity="0.22" />
              <feDropShadow dx="0" dy="0" stdDeviation="7" floodColor={`var(--org-${FARG[s.id]})`} floodOpacity="0.55" />
            </filter>
          ))}
        </defs>
        {RINGAR.map((r) => <circle key={r} cx={C} cy={C} r={r} fill="none" className="stroke-muted/60" strokeWidth={22} />)}
        {MANADER.map((m, i) => {
          const a = vinkel(i);
          const [x1, y1] = punkt(78, a);
          const [x2, y2] = punkt(190, a);
          const [tx, ty] = punkt(202, a + Math.PI / 12);
          return (
            <g key={m}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} className="stroke-card" strokeWidth={3} />
              <text x={tx} y={ty} textAnchor="middle" dominantBaseline="middle" filter={i === manad ? "url(#ik-skugga)" : undefined} className={"font-sans uppercase tracking-wide " + (i === manad ? "fill-brand-red text-[18px] font-extrabold" : "fill-muted-foreground text-[11px] font-semibold")}>{m}</text>
            </g>
          );
        })}
        {[...IK_PROCESS].sort((x, y) => Number(x.id === aktivtSteg) - Number(y.id === aktivtSteg)).map((s) => {
          const i = IK_PROCESS.indexOf(s);
          const r = RINGAR[s.hjul.ring] ?? 92;
          const hel = s.hjul.langd >= 12;
          // Rundade ändar: dra av ändens radie (11) plus en liten lucka så grannar aldrig möts.
          const kap = 13 / r;
          const a0 = vinkel(s.hjul.start) + kap;
          const a1 = vinkel(s.hjul.start) + (s.hjul.langd * Math.PI) / 6 - kap;
          const [nummerX, nummerY] = punkt(r, hel ? vinkel(s.hjul.start) : a0 + 7 / r);
          const arAktiv = aktivtSteg === s.id;
          const markerad = valt === s.id || (valt === null && arAktiv);
          const farg = `var(--org-${FARG[s.id]})`;
          const form = (extra: React.SVGProps<SVGPathElement> & React.SVGProps<SVGCircleElement>) =>
            hel ? <circle cx={C} cy={C} r={r} fill="none" {...extra} /> : <path d={bage(r, a0, a1)} fill="none" strokeLinecap="round" {...extra} />;
          return (
            <g
              key={s.id}
              className="cursor-pointer transition-opacity duration-300"
              opacity={markerad ? 1 : valt ? 0.5 : 0.85}
              onMouseEnter={() => onValj(s.id)}
              onMouseLeave={() => onValj(null)}
              onClick={() => onValj(s.id)}
            >
              <title>{`${i + 1}. ${s.rubrik} (${s.nar})`}</title>
              {form({ stroke: farg, strokeWidth: arAktiv ? 24 : 22, filter: arAktiv ? `url(#ik-glod-${s.id})` : "url(#ik-skugga)" })}
              {form({ stroke: `url(#ik-ljus)`, strokeWidth: arAktiv ? 24 : 22, className: "pointer-events-none" })}
              <g className="pointer-events-none">
                <circle cx={nummerX} cy={nummerY} r={7.5} className="fill-card" fillOpacity={0.92} />
                <text x={nummerX} y={nummerY} textAnchor="middle" dominantBaseline="central" className="fill-foreground font-sans text-[9px] font-semibold">{i + 1}</text>
              </g>
            </g>
          );
        })}
        <circle cx={C} cy={C} r={70} className="fill-card stroke-border" strokeWidth={1} />
        <text x={C} y={C - 30} textAnchor="middle" className="fill-muted-foreground font-sans text-[9px] font-semibold uppercase tracking-wider">Årsprocessen</text>
        <text x={C} y={C - 8} textAnchor="middle" className="fill-brand-red font-sans text-[10px] font-bold uppercase tracking-wider">Just nu · Steg {aktivNr}</text>
        <text x={C} y={C + 14} textAnchor="middle" className="fill-foreground font-sans text-[16px] font-bold">{aktivSteg?.rubrik}</text>
        <text x={C} y={C + 32} textAnchor="middle" className="fill-muted-foreground font-sans text-[10px]">{aktivSteg?.nar}</text>
      </svg>
    </div>
  );
}

export function InternkontrollProcess({ aktivtSteg }: { aktivtSteg: IkStegId }) {
  const perm = usePermissions();
  const aktivIndex = IK_PROCESS.findIndex((s) => s.id === aktivtSteg);
  const aktiv = IK_PROCESS[aktivIndex];
  const [valt, setValt] = useState<IkStegId | null>(null);
  return (
    <section aria-labelledby="ik-process-rubrik" className="space-y-8">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div className="min-w-0">
          <div className="font-sans text-xs font-semibold uppercase tracking-wider text-brand-red">Intern kontroll · Årsprocessen</div>
          <h2 id="ik-process-rubrik" className="mt-1 font-sans text-2xl font-bold md:text-3xl">Så går arbetet till</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Sex steg som återkommer varje år, från att risker upptäcks till att styrelsen får rapporten.
          </p>
        </div>
        {aktiv && (
          <div className="flex items-center gap-3 rounded-xl bg-brand-teal/10 px-4 py-3">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-teal opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-brand-teal" />
            </span>
            <div className="min-w-0 font-sans text-sm">
              <span className="text-muted-foreground">Du är här: </span>
              <span className="font-bold text-brand-teal">Steg {aktivIndex + 1} · {aktiv.rubrik}</span>
            </div>
          </div>
        )}
      </div>

      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,560px)_minmax(0,1fr)]">
        <div className="min-w-0">
          <Arshjul aktivtSteg={aktivtSteg} valt={valt} onValj={setValt} />
          <div className="mx-auto flex max-w-[560px] -rotate-6 flex-col items-center gap-3 px-4 pb-10 pt-20 sm:pt-28">
            <svg viewBox="0 0 190 58" className="h-18 w-56 max-w-full" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <g className="text-brand-burgundy">
                <path d="M27 6 Q29 3 32 8 L53 44 Q55 49 49 49 L8 50 Q3 50 6 44 Z" />
                <path d="M29 20 L29.5 33 M29.5 40 L29.5 41" />
              </g>
              <path d="M70 32 Q91 22 117 28 M107 20 L118 28 L107 35" className="text-muted-foreground" />
              <g className="text-brand-teal">
                <path d="M144 30 Q150 36 157 43 Q164 25 182 10" strokeWidth="4" />
                <path d="M140 47 Q158 53 178 46" strokeWidth="1.5" />
              </g>
            </svg>
            <p className="max-w-full text-balance text-center font-hand text-4xl leading-snug text-brand-ink sm:text-5xl">Vi har koll på <span className="text-brand-red">riskerna</span>.</p>
          </div>
        </div>
        <ol className="grid gap-5 sm:grid-cols-2">
          {IK_PROCESS.map((steg, i) => {
            const arAktiv = i === aktivIndex;
            const klickbar = steg.lank !== null && (!steg.kraverIkAnsvarig || perm.arIkAnsvarig);
            const kort = <StegKort steg={steg} nr={i + 1} aktiv={arAktiv} klar={false} klickbar={klickbar} />;
            return (
              <li
                key={steg.id}
                aria-current={arAktiv ? "step" : undefined}
                onMouseEnter={() => setValt(steg.id)}
                onMouseLeave={() => setValt(null)}
                className={"min-w-0 rounded-2xl transition-all " + (valt === steg.id ? "ring-4 ring-brand-red/30" : "")}
              >
                {klickbar && steg.lank ? (
                  <Link to={steg.lank} className="block h-full rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-red">{kort}</Link>
                ) : kort}
              </li>
            );
          })}
        </ol>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="flex items-start gap-3 rounded-xl border border-dashed border-brand-teal/40 bg-brand-teal/5 p-4">
          <Repeat className="mt-0.5 h-5 w-5 shrink-0 text-brand-teal" aria-hidden />
          <p className="text-sm leading-relaxed">{IK_PROCESS_ATERKOPPLING}</p>
        </div>
        {IK_PROCESS_UPPSTART && (
          <div className="flex items-start gap-3 rounded-xl bg-brand-cream/50 p-4">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-brand-burgundy" aria-hidden />
            <p className="text-sm leading-relaxed">{IK_PROCESS_UPPSTART}</p>
          </div>
        )}
      </div>
    </section>
  );
}
