import { Link } from "@tanstack/react-router";
import { TrafikljusDot } from "@/components/trafikljus";
import { TRAFIKLJUS_LABEL, type Trafikljus } from "@/lib/types";
import type { Organisationsenhet, Verksamhetsmal } from "@/lib/data";

/** Underenheternas mål i läsläge, när vald nivå saknar egna mål. */
export function UnderenheternasMalLasning({
  nivaNamn,
  mal,
  affLista,
  orgById,
  uppfMap,
}: {
  nivaNamn: string;
  mal: Verksamhetsmal[];
  affLista: { id: string; titel: string }[];
  orgById: Map<string, Organisationsenhet>;
  uppfMap: Map<string, { status: Trafikljus; kommentar: string | null; klarmarkerad_at: string | null }>;
}) {
  const grupper = new Map<string, Verksamhetsmal[]>();
  for (const m of mal) {
    const key = m.affarsplansmal_id ?? "__ingen__";
    grupper.set(key, [...(grupper.get(key) ?? []), m]);
  }
  const ordning = [
    ...affLista.filter((a) => grupper.has(a.id)).map((a) => a.id),
    ...(grupper.has("__ingen__") ? ["__ingen__"] : []),
  ];
  const affById = new Map(affLista.map((a) => [a.id, a]));
  const enhetNamn = (id: string) => orgById.get(id)?.namn ?? "—";

  return (
    <div className="space-y-6">
      <p className="rounded-lg bg-card px-4 py-3 font-sans text-sm text-foreground/80 shadow-sm ring-1 ring-border">
        <strong className="text-foreground">{nivaNamn}</strong> har inga egna mål. Här ser du underenheternas{" "}
        <strong className="text-foreground">{mal.length}</strong> mål. Varje enhet rapporterar själv på sina mål.
      </p>
      {ordning.map((key) => {
        const gruppMal = [...(grupper.get(key) ?? [])].sort((a, b) =>
          enhetNamn(a.enhet_id).localeCompare(enhetNamn(b.enhet_id), "sv"),
        );
        const aff = key === "__ingen__" ? null : affById.get(key);
        const klara = gruppMal.filter((m) => !!m.avslutad_at || !!uppfMap.get(m.id)?.klarmarkerad_at).length;
        return (
          <section key={key} className="overflow-hidden rounded-2xl border-2 border-brand-teal/25 bg-brand-teal/[0.03] shadow-sm">
            <header className="flex flex-wrap items-center gap-3 border-b-2 border-brand-teal/25 bg-brand-teal/[0.08] px-5 py-3">
              <span className="rounded-full bg-brand-teal px-2.5 py-0.5 font-sans text-[11px] font-bold uppercase tracking-wider text-primary-foreground">
                Affärsmål
              </span>
              <h3 className="font-sans text-lg font-bold text-brand-ink">{aff ? aff.titel : "Ej kopplat till affärsmål"}</h3>
              <span className="ml-auto rounded-full bg-brand-green/15 px-2.5 py-1 font-sans text-[11px] font-bold text-brand-green">
                {klara}/{gruppMal.length} klara
              </span>
            </header>
            <div className="space-y-2 p-4">
              {gruppMal.map((m) => {
                const u = uppfMap.get(m.id);
                const status: Trafikljus = u?.status ?? "ingen";
                return (
                  <Link
                    key={m.id}
                    to="/mal/$malId"
                    params={{ malId: m.id }}
                    className="block rounded-lg border border-border bg-card p-3 shadow-sm transition-shadow hover:shadow-md"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <TrafikljusDot status={status} />
                      <span className="font-sans font-semibold text-foreground">{m.titel}</span>
                      <span className="rounded-full bg-muted px-2 py-0.5 font-sans text-[11px] font-medium text-muted-foreground">
                        {enhetNamn(m.enhet_id)}
                      </span>
                      <span className="ml-auto font-sans text-xs text-muted-foreground">
                        {m.avslutad_at ? "Avslutat" : u?.klarmarkerad_at ? "Klarmarkerat" : TRAFIKLJUS_LABEL[status]}
                      </span>
                    </div>
                    {u?.kommentar && (
                      <p className="mt-1.5 line-clamp-2 pl-5 font-sans text-sm text-foreground/75">
                        {u.kommentar.replace(/<[^>]+>/g, " ")}
                      </p>
                    )}
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
