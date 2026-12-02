import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { periodEtikett, type KpiVarde } from "@/lib/hallbarhet-varden";

const config = {
  varde: { label: "Värde", color: "var(--brand-red)" },
  jamforelse: { label: "Hela bolaget", color: "var(--muted-foreground)" },
} satisfies ChartConfig;

export function Linjegraf({ serie, jamforelse }: { serie: KpiVarde[]; jamforelse?: KpiVarde[] }) {
  const benchmark = [...serie].reverse().find((v) => v.benchmark != null)?.benchmark ?? null;
  const jam = new Map((jamforelse ?? []).map((v) => [periodEtikett(v), v.varde]));
  const data = serie.map((v) => ({ period: periodEtikett(v), varde: v.varde, jamforelse: jam.get(periodEtikett(v)) ?? null }));
  const harJam = data.some((d) => d.jamforelse != null);
  return (
    <ChartContainer config={config} className="aspect-auto h-64 w-full">
      <LineChart data={data} margin={{ top: 12, right: 16, bottom: 4, left: 0 }}>
        <CartesianGrid vertical={false} strokeOpacity={0.4} />
        <XAxis dataKey="period" tickLine={false} axisLine={false} />
        <YAxis tickLine={false} axisLine={false} width={40} domain={["auto", "auto"]} />
        <ChartTooltip content={<ChartTooltipContent />} />
        {benchmark != null && (
          <ReferenceLine y={benchmark} stroke="var(--muted-foreground)" strokeDasharray="5 5"
            label={{ value: `Branschsnitt ${benchmark.toLocaleString("sv-SE")}`, position: "insideTopRight", fontSize: 11, fill: "var(--muted-foreground)" }} />
        )}
        {harJam && <Line type="monotone" dataKey="jamforelse" stroke="var(--color-jamforelse)" strokeWidth={1.5} strokeDasharray="2 4" dot={false} isAnimationActive={false} />}
        <Line type="monotone" dataKey="varde" stroke="var(--color-varde)" strokeWidth={2.5} dot={{ r: 3 }} isAnimationActive={false} />
      </LineChart>
    </ChartContainer>
  );
}
