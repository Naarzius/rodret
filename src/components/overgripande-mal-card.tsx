import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ArrowDownToLine, Share2 } from "lucide-react";
import {
  fetchOrganisationsenheter,
  fetchVerksamhetsmal,
  fordelaOvergripandeMal,
  sattOvergripande,
  type Organisationsenhet,
  type Verksamhetsmal,
} from "@/lib/data";
import { sorteraHierarkiskt } from "@/lib/org-tree";
import { MAL_STATUS_LABEL } from "@/lib/data";

/**
 * Kort på ett verksamhetsmål som ligger på en enhet med underenheter.
 * Chefen kan märka målet som övergripande och fördela ner det till alla eller
 * valda underenheter. Varje underenhet får ett eget mål att arbeta med.
 */
export function OvergripandeMalCard({
  mal,
  canEdit,
}: {
  mal: Verksamhetsmal;
  canEdit: boolean;
}) {
  const qc = useQueryClient();
  const [valda, setValda] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const orgsQ = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const malQ = useQuery({
    queryKey: ["mal-lista", mal.ar],
    queryFn: () => fetchVerksamhetsmal(mal.ar),
  });

  const orgs = orgsQ.data ?? [];
  const orgById = useMemo(() => new Map(orgs.map((o) => [o.id, o])), [orgs]);

  // Alla enheter under målets enhet (exklusive enheten själv).
  const underenheter = useMemo(() => {
    const barnAv = new Map<string, Organisationsenhet[]>();
    for (const o of orgs) {
      if (!o.parent_id) continue;
      const arr = barnAv.get(o.parent_id) ?? [];
      arr.push(o);
      barnAv.set(o.parent_id, arr);
    }
    const ut: Organisationsenhet[] = [];
    const stack = [...(barnAv.get(mal.enhet_id) ?? [])];
    while (stack.length) {
      const n = stack.pop()!;
      ut.push(n);
      stack.push(...(barnAv.get(n.id) ?? []));
    }
    return sorteraHierarkiskt(ut);
  }, [orgs, mal.enhet_id]);

  const fordelade = useMemo(
    () => (malQ.data ?? []).filter((m) => m.fordelat_fran_mal_id === mal.id),
    [malQ.data, mal.id],
  );
  const redanIds = useMemo(() => new Set(fordelade.map((m) => m.enhet_id)), [fordelade]);

  // Målet är fördelat hit från en övergripande enhet.
  if (mal.fordelat_fran_mal_id) {
    const kalla = (malQ.data ?? []).find((m) => m.id === mal.fordelat_fran_mal_id);
    const kallEnhet = kalla ? orgById.get(kalla.enhet_id)?.namn : null;
    return (
      <Card className="mb-6 border-brand-teal/40 bg-brand-teal/5">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <ArrowDownToLine className="h-4 w-4 text-brand-teal" />
          <span className="font-sans text-sm font-semibold">
            Övergripande mål{kallEnhet ? ` från ${kallEnhet}` : ""}
          </span>
          <span className="font-serif text-sm text-muted-foreground">
            Målet är fördelat till din enhet. Du följer upp och kommenterar det som ett eget mål.
          </span>
          {kalla && (
            <Link
              to="/mal/$malId"
              params={{ malId: kalla.id }}
              className="font-sans text-sm font-semibold text-brand-teal underline-offset-4 hover:underline"
            >
              Öppna ursprungsmålet
            </Link>
          )}
        </CardContent>
      </Card>
    );
  }

  if (underenheter.length === 0) return null;

  const kvar = underenheter.filter((o) => !redanIds.has(o.id));

  const fordela = async (ids: string[]) => {
    if (ids.length === 0) return;
    setBusy(true);
    try {
      const r = await fordelaOvergripandeMal(mal.id, ids);
      toast.success(
        `Målet fördelades till ${r.skapade} enhet${r.skapade === 1 ? "" : "er"}` +
          (r.hoppade ? ` (${r.hoppade} hade det redan)` : ""),
      );
      setValda(new Set());
      qc.invalidateQueries({ queryKey: ["mal-lista"] });
      qc.invalidateQueries({ queryKey: ["mal", mal.id] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte fördela målet");
    } finally {
      setBusy(false);
    }
  };

  const toggleOvergripande = async (v: boolean) => {
    setBusy(true);
    try {
      await sattOvergripande(mal.id, v);
      qc.invalidateQueries({ queryKey: ["mal", mal.id] });
      qc.invalidateQueries({ queryKey: ["mal-lista"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Kunde inte spara");
    } finally {
      setBusy(false);
    }
  };

  const arOvergripande = !!mal.ar_overgripande || fordelade.length > 0;

  return (
    <Card className="mb-6 border-border/70">
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <div className="flex items-center gap-2">
          <Share2 className="h-4 w-4 text-brand-red" />
          <CardTitle className="text-lg">Övergripande mål</CardTitle>
        </div>
        {canEdit && (
          <div className="flex items-center gap-2">
            <Label htmlFor="ov-toggle" className="font-serif text-sm text-muted-foreground">
              Gäller hela {orgById.get(mal.enhet_id)?.namn ?? "enheten"}
            </Label>
            <Switch
              id="ov-toggle"
              checked={arOvergripande}
              disabled={busy || fordelade.length > 0}
              onCheckedChange={toggleOvergripande}
            />
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="font-serif text-sm text-muted-foreground">
          Ett övergripande mål kan fördelas ner till underenheterna. Varje enhet får då ett eget
          mål med egna aktiviteter, trafikljus och kommentarer — men kopplat tillbaka hit.
        </p>

        {fordelade.length > 0 && (
          <div className="rounded-lg border border-border bg-muted/30 p-3">
            <div className="mb-2 font-sans text-sm font-semibold">
              Fördelat till {fordelade.length} enhet{fordelade.length === 1 ? "" : "er"}
            </div>
            <ul className="space-y-1.5">
              {fordelade.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-2">
                  <Link
                    to="/mal/$malId"
                    params={{ malId: f.id }}
                    className="font-sans text-sm font-semibold underline-offset-4 hover:underline"
                  >
                    {orgById.get(f.enhet_id)?.namn ?? "Enhet"}
                  </Link>
                  <Badge variant="secondary" className="text-xs">
                    {MAL_STATUS_LABEL[f.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          </div>
        )}

        {canEdit && arOvergripande && kvar.length > 0 && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                disabled={busy}
                onClick={() => fordela(kvar.map((o) => o.id))}
              >
                Fördela till alla underenheter ({kvar.length})
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || valda.size === 0}
                onClick={() => fordela([...valda])}
              >
                Fördela till valda ({valda.size})
              </Button>
            </div>
            <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-border p-2">
              {kvar.map((o) => (
                <label
                  key={o.id}
                  className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/50"
                >
                  <Checkbox
                    checked={valda.has(o.id)}
                    onCheckedChange={(c) =>
                      setValda((prev) => {
                        const next = new Set(prev);
                        if (c) next.add(o.id);
                        else next.delete(o.id);
                        return next;
                      })
                    }
                  />
                  <span className="font-sans text-sm">{o.namn}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        {canEdit && arOvergripande && kvar.length === 0 && fordelade.length > 0 && (
          <p className="font-serif text-sm text-muted-foreground">
            Alla underenheter har fått målet.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
