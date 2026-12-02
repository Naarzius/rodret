import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Building2,
  ChevronDown,
  Download,
  FileText,
  Lock,
  ShieldCheck,
  Target,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader, PageContent } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  useVerksamhetsar,
  AR_STATUS_LABEL,
  AR_STATUS_STIL,
  type Verksamhetsar,
} from "@/lib/verksamhetsar";
import { useArsversion, PERIOD_ORDNING, type ArkivMal } from "@/lib/arkiv";
import {
  hamtaArkiv,
  laddaNerArkiverad,
  raderaArkiverad,
  type ArkivRad,
} from "@/lib/rapport-arkiv";
import { MAL_STATUS_LABEL } from "@/lib/data";
import { usePermissions } from "@/hooks/use-permissions";

export const Route = createFileRoute("/_authenticated/arkiv")({
  component: ArkivSida,
  head: () => ({
    meta: [
      { title: "Arkiv – Rodret" },
      {
        name: "description",
        content:
          "Årsarkiv i Rodret: se hur ett verksamhetsår såg ut när det stängdes och hitta alla sparade rapporter samlade per år och period.",
      },
      { property: "og:title", content: "Arkiv – Rodret" },
      {
        property: "og:description",
        content: "Bläddra bland tidigare verksamhetsår och alla arkiverade rapporter.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function fmtDatum(v: string | null | undefined) {
  if (!v) return "—";
  return new Date(v).toLocaleDateString("sv-SE");
}

function ArkivSida() {
  const arQ = useVerksamhetsar();
  const arList: Verksamhetsar[] = useMemo(
    () => [...(arQ.data ?? [])].sort((a, b) => b.ar - a.ar),
    [arQ.data],
  );

  const [valtAr, setValtAr] = useState<number | null>(null);
  const ar = valtAr ?? arList[0]?.ar ?? new Date().getFullYear();
  const arRad = arList.find((v) => v.ar === ar);

  return (
    <>
      <PageHeader
        eyebrow="Historik"
        title="Arkiv"
        description="Välj ett år och se hur verksamheten såg ut då — mål, uppföljning, internkontroll och alla sparade rapporter."
      />
      <PageContent>
        {/* Årsväljare */}
        <div className="mb-6 flex flex-wrap gap-2">
          {arQ.isLoading && (
            <p className="font-serif text-sm text-muted-foreground">Laddar år…</p>
          )}
          {arList.map((v) => {
            const aktiv = v.ar === ar;
            return (
              <button
                key={v.ar}
                type="button"
                onClick={() => setValtAr(v.ar)}
                className={
                  "flex items-center gap-2 rounded-lg border px-4 py-2.5 text-left transition-colors " +
                  (aktiv
                    ? "border-brand-red bg-brand-red text-white"
                    : "border-border bg-card hover:border-brand-red/40")
                }
              >
                <span className="font-sans text-lg font-extrabold">{v.ar}</span>
                <span
                  className={
                    "rounded-full border px-2 py-0.5 text-[10px] font-semibold " +
                    (aktiv ? "border-white/40 bg-white/15 text-white" : AR_STATUS_STIL[v.status])
                  }
                >
                  {AR_STATUS_LABEL[v.status]}
                </span>
                {v.status === "stangt" && <Lock className="h-3.5 w-3.5" />}
              </button>
            );
          })}
        </div>

        {arRad?.status === "stangt" && (
          <Card className="mb-6 border-border/70 bg-muted/40">
            <CardContent className="flex flex-wrap items-center gap-x-6 gap-y-1 p-4 font-serif text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-2 font-semibold text-foreground">
                <Lock className="h-4 w-4" />
                Året är stängt och skrivskyddat
              </span>
              <span>Stängt {fmtDatum(arRad.stangd_at)}</span>
              {arRad.anteckning && <span>”{arRad.anteckning}”</span>}
            </CardContent>
          </Card>
        )}

        <ArsversionVy ar={ar} />
        <RapporterForAr ar={ar} />
      </PageContent>
    </>
  );
}

/* ── Ögonblicksbild av året ─────────────────────────────────────────────── */

function Kpi({
  ikon: Ikon,
  etikett,
  varde,
  under,
}: {
  ikon: typeof Target;
  etikett: string;
  varde: string | number;
  under?: string;
}) {
  return (
    <Card className="border-border/70">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Ikon className="h-4 w-4" />
          <span className="font-sans text-xs font-semibold uppercase tracking-wide">
            {etikett}
          </span>
        </div>
        <div className="mt-2 font-sans text-3xl font-extrabold text-foreground">{varde}</div>
        {under && <p className="mt-1 font-serif text-xs text-muted-foreground">{under}</p>}
      </CardContent>
    </Card>
  );
}

function ArsversionVy({ ar }: { ar: number }) {
  const q = useArsversion(ar);
  const [oppnaEnheter, setOppnaEnheter] = useState<Set<string>>(new Set());

  const perEnhet = useMemo(() => {
    const m = new Map<string, ArkivMal[]>();
    for (const mal of q.data?.mal ?? []) {
      const arr = m.get(mal.enhet_namn) ?? [];
      arr.push(mal);
      m.set(mal.enhet_namn, arr);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0], "sv"));
  }, [q.data]);

  if (q.isLoading) {
    return <p className="font-serif text-sm text-muted-foreground">Hämtar årets data…</p>;
  }
  if (q.isError) {
    return (
      <p className="font-serif text-sm text-destructive">
        Kunde inte hämta året: {q.error instanceof Error ? q.error.message : ""}
      </p>
    );
  }
  const v = q.data!;
  const inskickade = v.inlamningar.filter((i) => i.inskickad_at).length;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          ikon={Target}
          etikett="Verksamhetsmål"
          varde={v.mal.length}
          under={`${v.malPerStatus['godkand'] ?? 0} godkända · ${v.malPerStatus['utkast'] ?? 0} utkast`}
        />
        <Kpi
          ikon={Building2}
          etikett="Enheter med mål"
          varde={v.antalEnheterMedMal}
          under={`${inskickade} inlämnade periodrapporter`}
        />
        <Kpi
          ikon={ShieldCheck}
          etikett="Internkontroll"
          varde={v.ik.risker}
          under={`${v.ik.kontrollmoment} kontrollmoment · ${v.ik.avvikelser} avvikelser`}
        />
        <Kpi
          ikon={ShieldCheck}
          etikett="Åtgärder klara"
          varde={`${v.ik.atgarderKlara}/${v.ik.atgarderTotalt}`}
          under={`${v.ik.planer} internkontrollplaner`}
        />
      </div>

      {/* Uppföljning per period */}
      <Card className="mt-6 border-border/70">
        <CardContent className="p-6">
          <h2 className="mb-4 font-sans text-lg font-bold">Uppföljning per period</h2>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {PERIOD_ORDNING.map((p) => {
              const rad = v.uppfoljningarPerPeriod[p] ?? { totalt: 0, klara: 0 };
              const inl = v.inlamningar.filter((i) => i.period === p && i.inskickad_at).length;
              return (
                <div key={p} className="rounded-lg border border-border bg-card p-3">
                  <div className="font-sans text-sm font-bold">{p}</div>
                  <div className="mt-1 font-serif text-xs text-muted-foreground">
                    {rad.klara}/{rad.totalt} målkommentarer klara
                  </div>
                  <div className="font-serif text-xs text-muted-foreground">
                    {inl} enheter inlämnade
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Mål per enhet */}
      <Card className="mt-6 border-border/70">
        <CardContent className="p-6">
          <h2 className="mb-4 font-sans text-lg font-bold">Verksamhetsmål {ar}</h2>
          {perEnhet.length === 0 && (
            <p className="font-serif text-sm text-muted-foreground">
              Inga verksamhetsmål registrerade det här året.
            </p>
          )}
          <div className="space-y-2">
            {perEnhet.map(([enhet, malen]) => {
              const open = oppnaEnheter.has(enhet);
              return (
                <div key={enhet} className="rounded-lg border border-border">
                  <button
                    type="button"
                    onClick={() =>
                      setOppnaEnheter((s) => {
                        const n = new Set(s);
                        if (n.has(enhet)) n.delete(enhet);
                        else n.add(enhet);
                        return n;
                      })
                    }
                    className="flex w-full items-center gap-3 px-4 py-3 text-left"
                  >
                    <ChevronDown
                      className={"h-4 w-4 transition-transform " + (open ? "" : "-rotate-90")}
                    />
                    <span className="flex-1 font-sans text-sm font-semibold">{enhet}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                      {malen.length} mål
                    </span>
                  </button>
                  {open && (
                    <ul className="divide-y divide-border border-t border-border">
                      {malen.map((m) => (
                        <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                          <Link
                            to="/mal/$malId"
                            params={{ malId: m.id }}
                            className="flex-1 font-serif text-sm text-foreground hover:text-brand-red"
                          >
                            {m.titel}
                          </Link>
                          {m.malomrade && (
                            <span className="font-serif text-xs text-muted-foreground">
                              {m.malomrade}
                            </span>
                          )}
                          <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                            {MAL_STATUS_LABEL[m.status as keyof typeof MAL_STATUS_LABEL] ?? m.status}
                          </span>
                          {m.avslutad_at && (
                            <span className="rounded-full border border-brand-green/40 bg-brand-green/10 px-2 py-0.5 text-[10px] font-semibold text-brand-green">
                              Avslutat {fmtDatum(m.avslutad_at)}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </>
  );
}

/* ── Rapporter för året ─────────────────────────────────────────────────── */

function RapporterForAr({ ar }: { ar: number }) {
  const perm = usePermissions();
  const qc = useQueryClient();
  const arkiv = useQuery({ queryKey: ["rapport_arkiv"], queryFn: hamtaArkiv });

  const rows = (arkiv.data ?? []).filter((r) => r.ar === ar);
  const perPeriod = useMemo(() => {
    const m = new Map<string, ArkivRad[]>();
    for (const r of rows) {
      const arr = m.get(r.period) ?? [];
      arr.push(r);
      m.set(r.period, arr);
    }
    return m;
  }, [rows]);

  const laddaNer = async (r: ArkivRad) => {
    try {
      await laddaNerArkiverad(r);
    } catch (e) {
      toast.error("Kunde inte ladda ner", {
        description: e instanceof Error ? e.message : "",
      });
    }
  };

  const radera = async (r: ArkivRad) => {
    if (!confirm(`Radera "${r.titel}" ur arkivet?`)) return;
    try {
      await raderaArkiverad(r);
      toast.success("Rapport raderad");
      qc.invalidateQueries({ queryKey: ["rapport_arkiv"] });
    } catch (e) {
      toast.error("Kunde inte radera", {
        description: e instanceof Error ? e.message : "",
      });
    }
  };

  return (
    <Card className="mt-6 border-border/70">
      <CardContent className="p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Archive className="h-5 w-5 text-brand-red" />
          <h2 className="font-sans text-lg font-bold">Rapporter {ar}</h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
            {rows.length}
          </span>
          <div className="ml-auto">
            <Button asChild variant="outline" size="sm">
              <Link to="/rapport">
                <FileText className="mr-2 h-4 w-4" />
                Skapa ny rapport
              </Link>
            </Button>
          </div>
        </div>

        {arkiv.isLoading && (
          <p className="font-serif text-sm text-muted-foreground">Laddar…</p>
        )}
        {!arkiv.isLoading && rows.length === 0 && (
          <p className="font-serif text-sm text-muted-foreground">
            Inga rapporter arkiverade för {ar}. Skapa en rapport och klicka på ”Arkivera” för
            att spara ner den här.
          </p>
        )}

        <div className="space-y-4">
          {PERIOD_ORDNING.filter((p) => perPeriod.has(p)).map((p) => (
            <div key={p}>
              <div className="mb-2 font-sans text-sm font-bold text-muted-foreground">{p}</div>
              <ul className="divide-y divide-border rounded-lg border border-border">
                {(perPeriod.get(p) ?? []).map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                    <span className="flex-1 font-serif text-sm">{r.titel}</span>
                    <span className="font-serif text-xs text-muted-foreground">
                      {r.enhet_label}
                    </span>
                    <span className="font-serif text-xs text-muted-foreground">
                      {fmtDatum(r.created_at)}
                      {r.skapad_av_namn ? ` · ${r.skapad_av_namn}` : ""}
                    </span>
                    <Button variant="ghost" size="sm" onClick={() => laddaNer(r)}>
                      <Download className="h-4 w-4" />
                    </Button>
                    {perm.isAdmin && (
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Radera från arkivet"
                        onClick={() => radera(r)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
