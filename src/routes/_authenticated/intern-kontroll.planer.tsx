import { useValtAr } from "@/lib/verksamhetsar";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { usePermissions } from "@/hooks/use-permissions";
import { useScope } from "@/lib/scope-context";
import { fetchOrganisationsenheter, type Organisationsenhet } from "@/lib/data";
import {
  fetchPlaner,
  fetchRisker,
  skapaEllerHamtaPlan,
  PLAN_STATUS_LABEL,
  type InternkontrollplanStatus,
} from "@/lib/internkontroll";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, ChevronRight } from "lucide-react";
import { ArSelectItems } from "@/components/ar-select-items";

export const Route = createFileRoute("/_authenticated/intern-kontroll/planer")({
  head: () => ({ meta: [
    { title: "Enhetens internkontrollplaner | Rodret Organisationen" },
    { name: "description", content: "Internkontrollplaner och risker för vald enhetsgren." },
    { property: "og:title", content: "Enhetens internkontrollplaner | Rodret Organisationen" },
    { property: "og:description", content: "Internkontrollplaner och risker för vald enhetsgren." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: PlanerPage,
});

const STATUS_FARG: Record<InternkontrollplanStatus, string> = {
  utkast: "bg-muted text-muted-foreground",
  beslutad: "bg-blue-100 text-blue-800",
  aktiv: "bg-green-100 text-green-800",
  avslutad: "bg-brand-cream text-brand-burgundy",
};

function PlanerPage() {
  const perm = usePermissions();
  const { scopedEnhetIds } = useScope();
  const [ar, setAr] = useValtAr();
  const qc = useQueryClient();

  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const planer = useQuery({ queryKey: ["ik-planer", ar], queryFn: () => fetchPlaner(ar) });

  const synligaPlaner = (planer.data ?? []).filter(
    (p) => scopedEnhetIds.has(p.enhet_id),
  );

  const risker = useQuery({
    queryKey: ["ik-risker-planer", synligaPlaner.map((p) => p.id).join(",")],
    queryFn: async () => {
      const all = await Promise.all(synligaPlaner.map((p) => fetchRisker(p.id)));
      return all.flat();
    },
    enabled: synligaPlaner.length > 0,
  });

  const orgById = new Map<string, Organisationsenhet>((orgs.data ?? []).map((o) => [o.id, o]));
  const mittTillgangligaEnheter = (orgs.data ?? []).filter((o) =>
    scopedEnhetIds.has(o.id) && perm.kanInternkontroll(o.id),
  );

  const enheterUtanPlan = mittTillgangligaEnheter.filter(
    (o) => !synligaPlaner.some((p) => p.enhet_id === o.id),
  );

  const skapa = async (enhetId: string) => {
    try {
      await skapaEllerHamtaPlan(enhetId, ar);
      toast.success("Plan skapad");
      qc.invalidateQueries({ queryKey: ["ik-planer"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte skapa plan");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-muted-foreground">
          En internkontrollplan finns per enhet och år. Här ser du dina planer och kan skapa nya.
        </div>
        <Select value={String(ar)} onValueChange={(v) => setAr(Number(v))}>
          <SelectTrigger className="w-[110px] bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <ArSelectItems />
          </SelectContent>
        </Select>
      </div>

      {enheterUtanPlan.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="mb-2 text-sm font-semibold">Enheter utan plan för {ar}</div>
            <div className="flex flex-wrap gap-2">
              {enheterUtanPlan.map((e) => (
                <Button key={e.id} size="sm" variant="outline" onClick={() => skapa(e.id)}>
                  <Plus className="mr-1 h-3.5 w-3.5" /> {e.namn}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {synligaPlaner.length === 0 ? (
        <div className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Inga planer att visa.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {synligaPlaner.map((p) => {
            const enhet = orgById.get(p.enhet_id);
            const antalRisker = (risker.data ?? []).filter((r) => r.plan_id === p.id).length;
            return (
              <Link
                key={p.id}
                to="/intern-kontroll/plan/$planId"
                params={{ planId: p.id }}
                className="block"
              >
                <Card className="transition-colors hover:border-brand-red/40 hover:shadow-sm">
                  <CardContent className="flex items-center gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-base font-bold">
                        {enhet?.namn ?? "Okänd enhet"}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span
                          className={`rounded px-2 py-0.5 font-semibold ${STATUS_FARG[p.status]}`}
                        >
                          {PLAN_STATUS_LABEL[p.status]}
                        </span>
                        <span>{p.ar}</span>
                        <span>· {antalRisker} risker</span>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
