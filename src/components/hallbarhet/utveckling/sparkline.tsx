import { LabelList, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, type ChartConfig } from "@/components/ui/chart";
import { periodEtikett, type KpiVarde } from "@/lib/hallbarhet-varden";

const config = { varde: { label: "Värde", color: "var(--brand-red)" } } satisfies ChartConfig;

export function Sparkline({ serie, farg }: { serie: KpiVarde[]; farg?: string }) {
  if (serie.length < 2) return null;
  const data = serie.slice(-8).map((v) => ({ varde: v.varde, etikett: periodEtikett(v) }));
  const fmt = (v: unknown) => Number(v).toLocaleString("sv-SE", { maximumFractionDigits: 1 });
  return (
    <ChartContainer config={config} className="aspect-auto h-16 w-full">
      <LineChart data={data} margin={{ top: 16, right: 16, bottom: 0, left: 16 }}>
        <YAxis hide domain={[(min: number) => min - (Math.abs(min) * 0.02 || 1), (max: number) => max + (Math.abs(max) * 0.02 || 1)]} />
        <XAxis dataKey="etikett" axisLine={false} tickLine={false} interval={0} tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} height={16} />
        <Line type="monotone" dataKey="varde" stroke={farg ?? "var(--color-varde)"} strokeWidth={3} dot={{ r: 3.5, fill: farg, strokeWidth: 0 }} isAnimationActive={false}>
          <LabelList dataKey="varde" position="top" offset={6} formatter={fmt} style={{ fontSize: 10, fontWeight: 600, fill: "var(--foreground)" }} />
        </Line>
      </LineChart>
    </ChartContainer>
  );
}
