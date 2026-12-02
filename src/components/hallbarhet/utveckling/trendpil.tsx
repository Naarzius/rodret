import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import type { Trend } from "@/lib/hallbarhet-varden";
import { cn } from "@/lib/utils";

const FARG: Record<Trend, string> = {
  battre: "bg-status-green/15 text-status-green border-status-green/40",
  samre: "bg-brand-red/10 text-brand-red border-brand-red/40",
  oforandrad: "bg-status-yellow/20 text-foreground border-status-yellow/60",
  okand: "text-muted-foreground",
};

const ORD: Record<Trend, string> = {
  battre: "Bättre",
  samre: "Sämre",
  oforandrad: "Oförändrat",
  okand: "",
};

export function Trendpil({ trend, diff, enhet, sedan, className }: { trend: Trend; diff: number | null; enhet?: string | null; sedan?: string; className?: string }) {
  if (trend === "okand" || diff == null) return null;
  const Ikon = trend === "oforandrad" ? ArrowRight : diff > 0 ? ArrowUpRight : ArrowDownRight;
  const tal = Math.abs(diff).toLocaleString("sv-SE", { maximumFractionDigits: 1 });
  const suffix = enhet === "procent" ? " procentenheter" : "";
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-sans text-sm font-bold", FARG[trend], className)}>
      <Ikon className="h-5 w-5 shrink-0" strokeWidth={2.5} />
      <span>
        {ORD[trend]}
        {trend !== "oforandrad" && `: ${diff > 0 ? "+" : "−"}${tal}${suffix}`}
        {sedan && <span className="ml-1 font-medium text-foreground/70">sedan {sedan}</span>}
      </span>
    </span>
  );
}
