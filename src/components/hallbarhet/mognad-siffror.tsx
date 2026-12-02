import { Card, CardContent } from "@/components/ui/card";
import type { HallbarhetsKpi } from "@/lib/hallbarhet";
import { MOGNAD_ETIKETT, MOGNAD_FARG, MOGNAD_ORDNING } from "@/lib/hallbarhet-etiketter";
import { cn } from "@/lib/utils";

export function MognadSiffror({ kpi }: { kpi: HallbarhetsKpi[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      {MOGNAD_ORDNING.map((m) => (
        <Card key={m} className={cn("border", MOGNAD_FARG[m].ram)}>
          <CardContent className="p-4">
            <div className={cn("font-sans text-4xl font-extrabold", MOGNAD_FARG[m].text)}>
              {kpi.filter((k) => k.mognad === m).length}
            </div>
            <div className="text-xs text-muted-foreground">{MOGNAD_ETIKETT[m]}</div>
          </CardContent>
        </Card>
      ))}
      <Card>
        <CardContent className="p-4">
          <div className="font-sans text-4xl font-extrabold">{kpi.length}</div>
          <div className="text-xs text-muted-foreground">KPI:er totalt</div>
        </CardContent>
      </Card>
    </div>
  );
}
