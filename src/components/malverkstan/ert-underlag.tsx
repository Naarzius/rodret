import { useQuery } from "@tanstack/react-query";
import { ChevronDown, FileText, Download } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { RikTextVisning } from "@/components/rik-text";
import { Button } from "@/components/ui/button";
import { skapaUnderlagsfiler, laddaUnderlagsfil } from "@/lib/verkstadsunderlag-export";
import {
  fetchInspel, FRAGOR, PAVERKAN_LABEL,
  type Planeringssession, type Planeringsforslag, type Planeringstolkning,
} from "@/lib/malverkstan";

type Affars = { id: string; titel: string };

function Del({ titel, antal, children, oppen }: { titel: string; antal?: number; children: ReactNode; oppen?: boolean }) {
  return (
    <details open={oppen} className="group rounded-lg border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 font-sans text-sm font-bold">
        <span>
          {titel}
          {antal !== undefined && <span className="ml-1 font-normal text-muted-foreground">({antal})</span>}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-border px-3 py-3 font-sans text-sm">{children}</div>
    </details>
  );
}

const Tomt = ({ text }: { text: string }) => <p className="text-muted-foreground">{text}</p>;

/** Allt gruppen skrev och sa i de tidigare stegen, i läsläge bredvid målformuläret. */
export function ErtUnderlag({
  session,
  forflyttning,
  tolkningar,
  affarsmal,
  visaOriginalsvar = false,
}: {
  session: Planeringssession;
  forflyttning: Planeringsforslag[];
  tolkningar: Planeringstolkning[];
  affarsmal: Affars[];
  visaOriginalsvar?: boolean;
}) {
  const inspel = useQuery({
    queryKey: ["malverkstan-inspel", session.id],
    queryFn: () => fetchInspel(session.id),
  });
  const [filer, setFiler] = useState<Awaited<ReturnType<typeof skapaUnderlagsfiler>> | null>(null);
  const [exportfel, setExportfel] = useState(false);
  const [forsok, setForsok] = useState(0);
  useEffect(() => {
    if (!visaOriginalsvar || !inspel.isSuccess) return;
    let avbruten = false;
    setFiler(null); setExportfel(false);
    void skapaUnderlagsfiler({ session, inspel: inspel.data, forflyttning, tolkningar, affarsmal })
      .then((res) => { if (!avbruten) setFiler(res); })
      .catch(() => { if (!avbruten) setExportfel(true); });
    return () => { avbruten = true; };
  }, [visaOriginalsvar, inspel.isSuccess, inspel.data, session, forflyttning, tolkningar, affarsmal, forsok]);
  const titelFor = (id: string) => affarsmal.find((a) => a.id === id)?.titel ?? "Affärsmål";
  const ifyllda = tolkningar.filter(
    (t) => t.paverkan || t.var_paverkar_vi || t.vad_gor_vi_redan || t.vad_behover_forandras || t.varfor_inte,
  );

  const inspelLista = (typ: "nulage" | "onskat") => {
    if (inspel.isPending) return <Tomt text="Hämtar gruppens originalsvar…" />;
    if (inspel.isError) return (
      <div role="alert" className="space-y-2">
        <p>Gruppens originalsvar kunde inte hämtas. Försök igen.</p>
        <Button variant="outline" size="sm" onClick={() => void inspel.refetch()}>Försök igen</Button>
      </div>
    );
    const lista = (inspel.data ?? []).filter((i) => i.typ === typ);
    if (lista.length === 0) return <Tomt text="Inga inspel." />;
    const nyckelAv = (n: string | null) => (n ?? "").split(":").pop() ?? "";
    const fragor = FRAGOR[typ];
    const ovriga = lista.filter((i) => !fragor.some((f) => f.nyckel === nyckelAv(i.pastaende_nyckel)));
    return (
      <div className="space-y-3">
        {[...fragor.map((f) => ({ fraga: f.fraga, svar: lista.filter((i) => nyckelAv(i.pastaende_nyckel) === f.nyckel) })),
          { fraga: "Övrigt", svar: ovriga }]
          .filter((g) => g.svar.length > 0)
          .map((g) => (
            <div key={g.fraga}>
              <div className="font-semibold">{g.fraga}</div>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
                {g.svar.map((s) => <li key={s.id} className="whitespace-pre-wrap">{s.text}</li>)}
              </ul>
            </div>
          ))}
      </div>
    );
  };

  return (
    <div className="space-y-2">
      {visaOriginalsvar && (
        <div className="space-y-2 border-b border-border pb-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" disabled={!filer} onClick={() => filer && laddaUnderlagsfil(filer.word, `${filer.namn}.docx`)}>
              <FileText className="h-4 w-4" /> Word – allt underlag
            </Button>
            <Button variant="outline" size="sm" disabled={!filer} onClick={() => filer && laddaUnderlagsfil(filer.pdf, `${filer.namn}.pdf`)}>
              <Download className="h-4 w-4" /> PDF – allt underlag
            </Button>
          </div>
          {!filer && !exportfel && <p role="status" className="text-xs text-muted-foreground">Förbereder dokument med hela gruppens underlag…</p>}
          {exportfel && <div role="alert" className="text-sm"><p>Dokumentet kunde inte förberedas. Försök igen.</p><Button variant="link" className="h-auto p-0" onClick={() => setForsok((n) => n + 1)}>Försök igen</Button></div>}
        </div>
      )}
      <div className="font-sans text-lg font-bold text-brand-red">{visaOriginalsvar ? "Hela gruppens underlag" : "Ert underlag"}</div>
      <p className="font-sans text-xs text-muted-foreground">
        Allt ni skrev i de tidigare stegen. Klicka för att läsa.
      </p>
      <Del titel="Nuläge" oppen={visaOriginalsvar ? true : undefined}>
        <div className="font-semibold">Gemensam sammanfattning</div>
        {session.nulage_text ? <RikTextVisning text={session.nulage_text} /> : <Tomt text="Ingen sammanfattning skriven." />}
        <div className="pt-1 font-semibold text-muted-foreground">Allas inspel</div>
        {inspelLista("nulage")}
      </Del>
      <Del titel="Önskat läge" oppen={visaOriginalsvar ? true : undefined}>
        <div className="font-semibold">Gemensam sammanfattning</div>
        {session.onskat_lage ? <RikTextVisning text={session.onskat_lage} /> : <Tomt text="Ingen sammanfattning skriven." />}
        <div className="pt-1 font-semibold text-muted-foreground">Allas inspel</div>
        {inspelLista("onskat")}
      </Del>
      <Del titel="Förflyttningen" antal={forflyttning.length}>
        {forflyttning.length === 0 && !session.slutar_vi_gora && <Tomt text="Inget sparat." />}
        {forflyttning.map((f) => (
          <div key={f.id}>
            <div className="font-semibold">{f.titel}</div>
            {f.motivering && <RikTextVisning text={f.motivering} className="text-muted-foreground" />}
          </div>
        ))}
        {session.slutar_vi_gora && (
          <div>
            <div className="font-semibold">Det här slutar vi göra</div>
            <RikTextVisning text={session.slutar_vi_gora} className="text-muted-foreground" />
          </div>
        )}
      </Del>
      <Del titel="Vad kan vi påverka?" antal={ifyllda.length}>
        {ifyllda.length === 0 && <Tomt text="Inget ifyllt." />}
        {ifyllda.map((t) => (
          <div key={t.id} className="rounded-md bg-muted/40 p-2">
            <div className="font-semibold">{titelFor(t.affarsplansmal_id)}</div>
            {t.paverkan && <div className="text-xs font-semibold text-brand-red">{PAVERKAN_LABEL[t.paverkan]}</div>}
            {[t.var_paverkar_vi, t.vad_gor_vi_redan, t.vad_behover_forandras, t.varfor_inte]
              .filter(Boolean)
              .map((txt, i) => <RikTextVisning key={i} text={txt} className="mt-1 text-muted-foreground" />)}
          </div>
        ))}
      </Del>
      <Del titel="Vad säger hyresgästerna?" antal={(session.hyresgast_fokus ?? []).length}>
        {(session.hyresgast_fokus ?? []).length === 0 && <Tomt text="Inga punkter valda." />}
        {(session.hyresgast_fokus ?? []).map((h, i) => (
          <div key={i}>
            <div className="font-semibold">{h.titel}</div>
            <p className="text-muted-foreground">{h.varfor}</p>
          </div>
        ))}
      </Del>
    </div>
  );
}
