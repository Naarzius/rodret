import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TrafikljusBadge } from "@/components/trafikljus";
import type {
  Affarsplansmal,
  Malomrade,
  Organisationsenhet,
  Uppfoljning,
  Verksamhetsmal,
} from "@/lib/data";
import { sorteraHierarkiskt } from "@/lib/org-tree";

/**
 * Läsbar överblick över verksamhetsmål i utfällbara nivåer:
 * Målområde → Affärsmål → Enhet → Verksamhetsmål.
 * Allt är hopfällt från start så att inte layouten blir rörig.
 */
export function MalOverblick({
  mal,
  omraden,
  affars,
  orgs,
  uppfoljningar,
  onOpen,
  rubrik = "Underenheternas mål",
  beskrivning = "Läsbar överblick — du följer målen men arbetar inte i dem.",
  inbaddad = false,
}: {
  mal: Verksamhetsmal[];
  omraden: Malomrade[];
  affars: Affarsplansmal[];
  orgs: Organisationsenhet[];
  uppfoljningar: Map<string, Uppfoljning>;
  onOpen: (id: string) => void;
  rubrik?: string;
  beskrivning?: string;
  /** Visas inuti en annan ruta: utan egen rubrik och ram, alltid utfälld. */
  inbaddad?: boolean;
}) {
  const [oppen, setOppen] = useState(false);
  const affarsById = useMemo(() => new Map(affars.map((a) => [a.id, a])), [affars]);
  const orgById = useMemo(() => new Map(orgs.map((o) => [o.id, o])), [orgs]);

  // omrade -> affärsmål -> enhet -> mål
  const trad = useMemo(() => {
    const map = new Map<string | null, Map<string | null, Map<string, Verksamhetsmal[]>>>();
    for (const m of mal) {
      const a = m.affarsplansmal_id ? affarsById.get(m.affarsplansmal_id) ?? null : null;
      const oid = a?.malomrade_id ?? null;
      const aid = a?.id ?? null;
      let niva2 = map.get(oid);
      if (!niva2) {
        niva2 = new Map();
        map.set(oid, niva2);
      }
      let niva3 = niva2.get(aid);
      if (!niva3) {
        niva3 = new Map();
        niva2.set(aid, niva3);
      }
      const list = niva3.get(m.enhet_id) ?? [];
      list.push(m);
      niva3.set(m.enhet_id, list);
    }
    return map;
  }, [mal, affarsById]);

  if (mal.length === 0) return null;

  const omradenSorted: (Malomrade | null)[] = [
    ...omraden.filter((o) => trad.has(o.id)),
    ...(trad.has(null) ? [null] : []),
  ];

  const antalIOmrade = (oid: string | null) => {
    let n = 0;
    for (const perEnhet of trad.get(oid)?.values() ?? []) {
      for (const list of perEnhet.values()) n += list.length;
    }
    return n;
  };

  const visa = inbaddad || oppen;
  return (
    <section className={inbaddad ? "" : "mb-8 overflow-hidden rounded-2xl border border-border bg-card"}>
      {!inbaddad && <button
        type="button"
        onClick={() => setOppen((v) => !v)}
        aria-expanded={oppen}
        className="flex w-full flex-wrap items-start gap-3 px-4 py-3 text-left transition hover:bg-muted/40"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-brand-teal">
          <Layers className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-sans text-base font-bold leading-tight">
            {rubrik} <span className="text-muted-foreground">· {mal.length}</span>
          </h2>
          <p className="mt-0.5 font-serif text-sm text-muted-foreground">{beskrivning}</p>
        </div>

        <ChevronDown
          className={`mt-1 h-5 w-5 shrink-0 text-muted-foreground transition-transform ${oppen ? "rotate-180" : ""}`}
        />
      </button>}

      {visa && <div className={"divide-y divide-border" + (inbaddad ? "" : " border-t-2 border-border")}>
        {omradenSorted.map((o) => {
          const oid = o?.id ?? null;
          const perAffars = trad.get(oid)!;
          const affarsSorted: (Affarsplansmal | null)[] = [
            ...affars
              .filter((a) => a.malomrade_id === oid && perAffars.has(a.id))
              .sort((a, b) => a.sortering - b.sortering),
            ...(perAffars.has(null) ? [null] : []),
          ];
          return (
            <Fold
              key={oid ?? "__utan"}
              niva={0}
              titel={o?.titel ?? "Utan målområde"}
              etikett="Målområde"
              farg={o?.farg ?? "#94a3b8"}
              antal={`${antalIOmrade(oid)} mål`}
            >
              {affarsSorted.map((a) => {
                const aid = a?.id ?? null;
                const perEnhet = perAffars.get(aid)!;
                const enheter = sorteraHierarkiskt(
                  [...perEnhet.keys()]
                    .map((id) => orgById.get(id))
                    .filter((x): x is Organisationsenhet => !!x),
                );
                let n = 0;
                for (const l of perEnhet.values()) n += l.length;
                return (
                  <Fold
                    key={aid ?? "__utan"}
                    niva={1}
                    titel={a?.titel ?? "Utan affärsmål"}
                    etikett="Affärsmål"
                    antal={`${n} mål · ${enheter.length} enheter`}
                  >
                    {enheter.map((e) => {
                      const list = [...(perEnhet.get(e.id) ?? [])].sort((x, y) =>
                        x.titel.localeCompare(y.titel, "sv"),
                      );
                      return (
                        <Fold
                          key={e.id}
                          niva={2}
                          titel={e.namn}
                          etikett="Enhet"
                          antal={`${list.length} mål`}
                        >
                          <ul className="space-y-1.5 py-1">
                            {list.map((m) => {
                              const u = uppfoljningar.get(m.id);
                              return (
                                <li key={m.id}>
                                  <button
                                    onClick={() => onOpen(m.id)}
                                    className="flex w-full flex-wrap items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-left hover:border-brand-teal/40 hover:bg-muted/40"
                                  >
                                    <span className="min-w-0 flex-1 font-sans text-sm font-semibold">
                                      {m.titel}
                                    </span>
                                    {m.fordelat_fran_mal_id && (
                                      <Badge variant="secondary" className="text-[11px]">
                                        Övergripande
                                      </Badge>
                                    )}
                                    {m.agare && (
                                      <span className="font-serif text-xs text-muted-foreground">
                                        {m.agare}
                                      </span>
                                    )}
                                    {u ? (
                                      <TrafikljusBadge status={u.status} />
                                    ) : (
                                      <span className="font-serif text-xs text-muted-foreground">
                                        Ingen uppföljning
                                      </span>
                                    )}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </Fold>
                      );
                    })}
                  </Fold>
                );
              })}
            </Fold>
          );
        })}
      </div>}
    </section>
  );
}

function Fold({
  niva,
  titel,
  etikett,
  antal,
  farg,
  children,
}: {
  niva: 0 | 1 | 2;
  titel: string;
  etikett: string;
  antal: string;
  farg?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const padd = 12 + niva * 18;
  return (
    <div className={niva === 0 ? "border-b border-border last:border-b-0" : ""}>
      <button
        onClick={() => setOpen((s) => !s)}
        className="flex w-full items-center gap-2 py-2.5 pr-4 text-left hover:bg-muted/40"
        style={{ paddingLeft: padd }}
      >
        {open ? (
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
        ) : (
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        )}
        {farg && <span className="h-3 w-3 shrink-0 rounded" style={{ backgroundColor: farg }} />}
        <span className="shrink-0 font-sans text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {etikett}
        </span>
        <span
          className={
            "min-w-0 flex-1 truncate font-sans " +
            (niva === 0 ? "text-base font-extrabold" : niva === 1 ? "text-sm font-bold" : "text-sm font-semibold")
          }
        >
          {titel}
        </span>
        <span className="shrink-0 font-serif text-xs text-muted-foreground">{antal}</span>
      </button>
      {open && <div style={{ paddingLeft: padd }} className="pb-2 pr-3">{children}</div>}
    </div>
  );
}
