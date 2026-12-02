import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Pencil, Plus, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useScope } from "@/lib/scope-context";
import { usePermissions } from "@/hooks/use-permissions";
import { skapaSignatarUrl } from "@/lib/systemdokument";
import type { HallbarhetsOmrade } from "@/lib/hallbarhet";
import { bytStyrandeFil, giltighet, styrandeDokumentQuery, type StyrandeDokument, type StyrandeKrav } from "@/lib/styrande-dokument";
import { KaptenenAnalys } from "./kaptenen-analys";
import { KravDialog } from "./krav-dialog";

type Mal = { id: string; titel: string; enhet_id: string; hallbarhetsomrade_id: string | null; hallbarhetsomrade2_id: string | null; organisationsenhet: { namn: string } | null };

export function StyrandeDokumentVy({ omraden, mal, ar }: { omraden: HallbarhetsOmrade[]; mal: Mal[]; ar: number }) {
  const { scope, scopedEnhetIds, scopeLabel } = useScope();
  const { arHallbarhetsansvarig: kanRedigera } = usePermissions();
  const q = useQuery(styrandeDokumentQuery);
  const [redigera, setRedigera] = useState<{ dok: string; krav: StyrandeKrav | null } | null>(null);
  const malen = scope.mode === "org" ? mal : mal.filter((m) => scopedEnhetIds.has(m.enhet_id));
  const bidrar = (k: StyrandeKrav) => k.hallbarhetsomrade_id
    ? malen.filter((m) => m.hallbarhetsomrade_id === k.hallbarhetsomrade_id || m.hallbarhetsomrade2_id === k.hallbarhetsomrade_id)
    : [];
  const omrNamn = new Map(omraden.map((o) => [o.id, o.namn]));

  return (
    <div className="space-y-6">
      <KaptenenAnalys ar={ar} enhetId={scope.mode === "enhet" ? scope.enhetId : null} scopeLabel={scopeLabel} />
      <div className="space-y-3">
        {(q.data ?? []).map((d) => (
          <DokumentRad key={d.id} d={d} bidrar={bidrar} omrNamn={omrNamn} kanRedigera={kanRedigera}
            onRedigera={(krav) => setRedigera({ dok: d.id, krav })} />
        ))}
      </div>
      {redigera && <KravDialog dokumentId={redigera.dok} krav={redigera.krav} omraden={omraden} onClose={() => setRedigera(null)} />}
    </div>
  );
}

function DokumentRad({ d, bidrar, omrNamn, kanRedigera, onRedigera }: {
  d: StyrandeDokument; bidrar: (k: StyrandeKrav) => Mal[]; omrNamn: Map<string, string>;
  kanRedigera: boolean; onRedigera: (k: StyrandeKrav | null) => void;
}) {
  const [oppen, setOppen] = useState(false);
  const tackta = d.krav.filter((k) => bidrar(k).length > 0).length;
  const g = giltighet(d);
  const qc = useQueryClient();
  const filRef = useRef<HTMLInputElement>(null);
  const [laddar, setLaddar] = useState(false);
  async function byt(f: File | undefined) {
    if (!f) return;
    setLaddar(true);
    try {
      await bytStyrandeFil(d, f);
      await qc.invalidateQueries({ queryKey: ["styrande-dokument"] });
      await qc.invalidateQueries({ queryKey: ["systemdokument"] });
      toast.success("Den nya versionen är sparad. Gå igenom kraven så att de stämmer med det nya dokumentet.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Det gick inte att ladda upp filen");
    } finally {
      setLaddar(false);
      if (filRef.current) filRef.current.value = "";
    }
  }
  async function oppna() {
    if (!d.systemdokument) return;
    window.open(await skapaSignatarUrl(d.systemdokument.fil_path), "_blank");
  }
  return (
    <div className="rounded-lg border border-border bg-card shadow-sm">
      <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => setOppen(!oppen)}>
        {oppen ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-sans font-bold">
            {d.namn}
            {d.utkast && <span className="rounded-full bg-status-yellow-bg px-2 py-0.5 text-[11px] font-semibold text-foreground">Utkast</span>}
            {!d.systemdokument && <span className="rounded-full border border-dashed border-destructive/60 px-2 py-0.5 text-[11px] font-semibold text-destructive">Originalet saknas i Rodret</span>}
          </p>
          <p className="text-xs text-muted-foreground">{[d.utgivare, d.typ, g].filter(Boolean).join(" · ")}</p>
        </div>
        <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-xs font-semibold">
          {tackta} av {d.krav.length} krav har mål
        </span>
      </button>
      {oppen && (
        <div className="space-y-2 border-t border-border p-4">
          {d.systemdokument ? (
            <p className="text-xs text-muted-foreground">Original: {d.systemdokument.filnamn} (version {d.systemdokument.version}, uppladdad {d.systemdokument.uppladdad_at.slice(0, 10)}). Äldre versioner sparas under Administration → Dokument.</p>
          ) : (
            <p className="rounded-md border border-dashed border-destructive/50 p-2 text-xs text-muted-foreground">Originaldokumentet finns inte i Rodret. Kraven nedan är en sammanfattning som inte är kontrollerad mot originalet. Ladda upp dokumentet så kan kraven stämmas av.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {d.systemdokument && <Button size="sm" variant="outline" onClick={oppna}>Öppna dokumentet</Button>}
            {kanRedigera && (
              <>
                <input ref={filRef} type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={(e) => byt(e.target.files?.[0])} />
                <Button size="sm" variant="outline" disabled={laddar} onClick={() => filRef.current?.click()}>
                  <Upload className="mr-1 h-4 w-4" />{laddar ? "Laddar upp..." : d.systemdokument ? "Byt till ny version" : "Ladda upp originalet"}
                </Button>
              </>
            )}
            {kanRedigera && <Button size="sm" variant="outline" onClick={() => onRedigera(null)}><Plus className="mr-1 h-4 w-4" />Lägg till krav</Button>}
          </div>
          <ul className="divide-y divide-border/60">
            {d.krav.map((k) => <KravRad key={k.id} k={k} mal={bidrar(k)} omrade={k.hallbarhetsomrade_id ? omrNamn.get(k.hallbarhetsomrade_id) : undefined}
              kanRedigera={kanRedigera} onRedigera={() => onRedigera(k)} />)}
          </ul>
        </div>
      )}
    </div>
  );
}

function KravRad({ k, mal, omrade, kanRedigera, onRedigera }: { k: StyrandeKrav; mal: Mal[]; omrade?: string; kanRedigera: boolean; onRedigera: () => void }) {
  const [visa, setVisa] = useState(false);
  const tackt = mal.length > 0;
  return (
    <li className="py-3">
      <div className="flex items-start gap-3">
        <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", tackt ? "bg-status-green" : "bg-muted-foreground/40")} />
        <button className="min-w-0 flex-1 text-left" onClick={() => setVisa(!visa)}>
          <p className="text-sm">{k.nyckel && <span className="font-semibold">{k.nyckel}: </span>}{k.text}</p>
          {k.citat && <p className="mt-1 border-l-2 border-border pl-2 font-serif text-xs italic text-muted-foreground">Ur dokumentet: "{k.citat}"</p>}
          <p className="mt-1 text-xs text-muted-foreground">
            {[k.malvarde, k.malar && `till ${k.malar}`, omrade, tackt ? `${mal.length} mål bidrar` : "Inget mål bidrar"].filter(Boolean).join(" · ")}
          </p>
        </button>
        {kanRedigera && <Button size="icon" variant="ghost" className="h-7 w-7" onClick={onRedigera} aria-label="Ändra krav"><Pencil className="h-3.5 w-3.5" /></Button>}
      </div>
      {visa && (
        <div className="ml-5 mt-2">
          {!omrade && <p className="text-xs text-muted-foreground">Kravet är inte kopplat till något hållbarhetsområde.</p>}
          {omrade && !tackt && <p className="text-xs text-muted-foreground">Inget verksamhetsmål bidrar till det här området valt år.</p>}
          <ul className="space-y-1">
            {mal.map((m) => (
              <li key={m.id} className="flex justify-between gap-3 text-sm">
                <Link to="/mal/$malId" params={{ malId: m.id }} className="hover:text-primary hover:underline">{m.titel}</Link>
                <span className="shrink-0 text-xs text-muted-foreground">{m.organisationsenhet?.namn}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}
