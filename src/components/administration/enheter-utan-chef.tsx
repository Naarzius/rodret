import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import {
  fetchAllaBehorigheter,
  fetchOrganisationsenheter,
  fetchProfiler,
} from "@/lib/data";
import { sorteraHierarkiskt } from "@/lib/org-tree";
import { LaggTillChef } from "./lagg-till-chef";

/**
 * Kontrollvy: varje enhet i organisationsträdet ska ha en utsedd ansvarig chef.
 * Här syns vilka enheter som saknar chef, så att ingen enhet blir utan ägare.
 */
export function EnheterUtanChef() {
  const [visaAlla, setVisaAlla] = useState(true);

  const orgsQ = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const behQ = useQuery({ queryKey: ["behorigheter-alla"], queryFn: fetchAllaBehorigheter });
  const profilerQ = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });

  const namnById = useMemo(
    () => new Map((profilerQ.data ?? []).map((p) => [p.id, p.namn || p.epost || "Okänd"])),
    [profilerQ.data],
  );

  const { cheferPerEnhet, vicePerEnhet } = useMemo(() => {
    const map = new Map<string, { id: string; userId: string; namn: string }[]>();
    const vice = new Map<string, string[]>();
    for (const b of behQ.data ?? []) {
      const namn = namnById.get(b.user_id) ?? "Okänd användare";
      if (b.roll === "vice_chef") {
        vice.set(b.enhet_id, [...(vice.get(b.enhet_id) ?? []), namn]);
        continue;
      }
      if (b.roll !== "enhetschef") continue;
      const arr = map.get(b.enhet_id) ?? [];
      arr.push({ id: b.id, userId: b.user_id, namn });
      map.set(b.enhet_id, arr);
    }
    return { cheferPerEnhet: map, vicePerEnhet: vice };
  }, [behQ.data, namnById]);

  const enheter = useMemo(() => sorteraHierarkiskt(orgsQ.data ?? []), [orgsQ.data]);
  const djupById = useMemo(() => {
    const lista = orgsQ.data ?? [];
    const byId = new Map(lista.map((o) => [o.id, o]));
    const djup = new Map<string, number>();
    for (const o of lista) {
      let d = 0;
      let p = o.parent_id ? byId.get(o.parent_id) : undefined;
      while (p && d < 10) {
        d++;
        p = p.parent_id ? byId.get(p.parent_id) : undefined;
      }
      djup.set(o.id, d);
    }
    return djup;
  }, [orgsQ.data]);
  const utan = enheter.filter((o) => !cheferPerEnhet.has(o.id));
  const visade = visaAlla ? enheter : utan;

  return (
    <Card className="border-border/70">
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-brand-red" />
          <CardTitle className="text-lg">Ansvarig chef per enhet</CardTitle>
        </div>
        <Button variant="outline" size="sm" onClick={() => setVisaAlla((s) => !s)}>
          {visaAlla ? "Visa bara enheter utan chef" : "Visa alla enheter"}
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="font-serif text-sm text-muted-foreground">
          Varje enhet i organisationsträdet ska ha en utsedd ansvarig chef. Chefen landar då
          automatiskt på sin enhet i Rodret och ansvarar för enhetens mål och uppföljning.
        </p>

        {utan.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span className="font-sans text-sm font-semibold text-emerald-900">
              Alla {enheter.length} enheter har en ansvarig chef.
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            <span className="font-sans text-sm font-semibold text-amber-900">
              {utan.length} av {enheter.length} enheter saknar ansvarig chef.
            </span>
          </div>
        )}

        <ul className="max-h-96 divide-y divide-border overflow-y-auto rounded-lg border border-border">
          {visade.map((o) => {
            const chefer = cheferPerEnhet.get(o.id);
            const djup = visaAlla ? (djupById.get(o.id) ?? 0) : 0;
            return (
              <li
                key={o.id}
                className={`flex flex-wrap items-center gap-2 px-3 py-2 ${djup === 0 ? "bg-muted/40" : ""}`}
              >
                <span
                  className="flex min-w-0 flex-1 items-center gap-2 font-sans text-sm"
                  style={{ paddingLeft: `${Math.max(0, djup - 1) * 1.5}rem` }}
                >
                  {djup > 0 && (
                    <span aria-hidden className="mb-2 h-3 w-3 shrink-0 rounded-bl-sm border-b-2 border-l-2 border-border" />
                  )}
                  <span className={`min-w-0 truncate ${djup === 0 ? "font-bold" : "font-medium"}`}>
                    {o.namn}
                  </span>
                </span>
                {chefer?.length ? (
                  <Badge className="border border-emerald-300 bg-emerald-50 font-sans text-emerald-900">
                    {chefer.map((c) => c.namn).join(", ")}
                  </Badge>
                ) : (
                  <Badge className="border border-amber-300 bg-amber-100 text-amber-900">
                    Saknar chef
                  </Badge>
                )}
                {vicePerEnhet.get(o.id)?.length ? (
                  <Badge variant="outline" className="font-sans">
                    Vice: {vicePerEnhet.get(o.id)!.join(", ")}
                  </Badge>
                ) : null}
                <LaggTillChef enhetId={o.id} enhetNamn={o.namn} ersatt={chefer ?? []} />
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
