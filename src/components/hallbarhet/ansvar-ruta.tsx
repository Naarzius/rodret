import { Fragment } from "react";
import { useQuery } from "@tanstack/react-query";
import { Compass, Leaf, Lightbulb } from "lucide-react";
import { ansvarForEnhet, enheterQuery, hallbarhetAnsvarQuery } from "@/lib/hallbarhet-ansvar";

function useRader(enhetId?: string | null) {
  const a = useQuery(hallbarhetAnsvarQuery);
  const e = useQuery(enheterQuery);
  if (!enhetId || !a.data || !e.data) return null;
  return ansvarForEnhet(enhetId, a.data, e.data);
}

/** Kort rad vid hållbarhetskopplingen. Uppräkningen visas i stället högst upp (RadighetsNotis). */
export function HallbarhetAnsvarRuta({ enhetId }: { enhetId?: string | null }) {
  const rader = useRader(enhetId);
  if (!rader?.length) return null;
  return (
    <div className="rounded-md border border-status-green/40 bg-status-green-bg/50 p-3">
      <p className="flex items-center gap-1.5 text-sm">
        <Leaf className="h-3.5 w-3.5 shrink-0 text-status-green" />
        Hållbarhetsgruppen är gärna med på er planeringsdag eller som bollplank.
      </p>
    </div>
  );
}

const gemen = (s: string) => s.charAt(0).toLocaleLowerCase("sv") + s.slice(1);

function Lista({ namn }: { namn: string[] }) {
  return (
    <>
      {namn.map((n, i) => (
        <Fragment key={n + i}>
          {i > 0 && (i === namn.length - 1 ? " och " : ", ")}
          <strong className="font-semibold">{gemen(n)}</strong>
        </Fragment>
      ))}
    </>
  );
}

/** Lågmäld upplysning högst upp i målregistreringen om vad enheten påverkar. */
export function RadighetsNotis({ enhetId }: { enhetId?: string | null }) {
  const rader = useRader(enhetId);
  if (!rader?.length) return null;
  const stor = rader.filter((r) => r.typ === "huvud").map((r) => r.namn);
  const ocksa = rader.filter((r) => r.typ === "medaktor").map((r) => r.namn);
  return (
    <div className="flex h-full items-start gap-3 rounded-lg border border-status-yellow/40 border-l-4 border-l-status-yellow bg-status-yellow-bg/40 p-3.5 shadow-sm">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-status-yellow/20 shadow-[0_0_12px_color-mix(in_oklch,var(--status-yellow)_45%,transparent)]">
        <Lightbulb className="h-4 w-4 fill-status-yellow text-status-yellow" />
      </span>
      <div className="space-y-1 pt-1 text-sm">
        <p className="font-semibold">Ett tips att ha med sig</p>
        {stor.length > 0 ? (
          <>
            <p>
              Ur ett hållbarhetsperspektiv har er enhet stor rådighet kring <Lista namn={stor} />.
            </p>
            {ocksa.length > 0 && (
              <p className="text-muted-foreground">Ni kan också påverka <Lista namn={ocksa} />.</p>
            )}
          </>
        ) : (
          <p>
            Ur ett hållbarhetsperspektiv kan er enhet påverka <Lista namn={ocksa} />.
          </p>
        )}
        <p className="text-muted-foreground">
          Det är bara en påminnelse. Ni väljer själva vad som är viktigast för er.
        </p>
      </div>
    </div>
  );
}

/** Affärsmål som affärsplanen 2027–2029 markerat med extra fokus för 2027. */
const FOKUSMAL_2027 = [
  "1. Minska energianvändning och vattenförbrukning",
  "2. Stärka fastigheternas ekonomiska bärkraft",
  "6. Öka tryggheten i våra områden",
  "8. En blandad och sammanhållen stad",
  "11. Utveckla och effektivisera organisationen",
  "12. Stärka kundrelationerna",
  "13. Utveckla den ekonomiska styrningen",
];

/** Nummer på affärsmålen med extra fokus 2027. */
export const FOKUSMAL_NUMMER_2027 = [1, 2, 6, 8, 11, 12, 13];

/** Mjuk påminnelse om affärsplanens fokusmål för 2027. */
export function FokusmalNotis() {
  return (
    <div className="flex h-full items-start gap-3 rounded-lg border border-status-yellow/40 border-l-4 border-l-status-yellow bg-status-yellow-bg/40 p-3.5 shadow-sm">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-status-yellow/20 shadow-[0_0_12px_color-mix(in_oklch,var(--status-yellow)_45%,transparent)]">
        <Compass className="h-4 w-4 text-status-yellow" />
      </span>
      <div className="space-y-1 pt-1 text-sm">
        <p className="font-semibold">Bra att ha med sig: affärsplanens fokus för 2027</p>
        <p className="text-muted-foreground">
          I affärsplanen lyfts några affärsmål fram lite extra inför 2027. Fundera gärna på om
          något av dem passar er, men alla affärsmål går att välja.
        </p>
        <ul className="grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
          {FOKUSMAL_2027.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

const STOPP = new Set(["minska", "hållbar", "hållbara", "stadens", "delning", "och"]);
const stammar = (namn: string) =>
  namn.toLocaleLowerCase("sv").split(/[^a-zåäö]+/).filter((w) => w.length >= 5 && !STOPP.has(w)).map((w) => w.slice(0, 7));

/** Hållbarhetsområden där enheten har rådighet och som syns i affärsmålets text. */
export function RadighetLov({ enhetId, titel }: { enhetId?: string | null; titel: string }) {
  const rader = useRader(enhetId);
  if (!rader?.length) return null;
  const t = titel.toLocaleLowerCase("sv");
  const traff = rader.filter((r) => stammar(r.namn).some((st) => t.includes(st)));
  if (!traff.length) return null;
  const text = `Ur ett hållbarhetsperspektiv har er enhet rådighet kring ${traff.map((r) => gemen(r.namn)).join(", ")}`;
  return (
    <span title={text} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-status-green-bg px-2 py-0.5 font-sans text-[11px] font-semibold text-status-green">
      <Leaf className="h-3.5 w-3.5" /> Er rådighet
    </span>
  );
}
