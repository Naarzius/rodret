import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StegIntro } from "@/components/malverkstan/steg-intro";
import { PoddStund } from "@/components/malverkstan/podd-stund";
import { fetchAktivtDokument, skapaSignatarUrl } from "@/lib/systemdokument";
import { FileText } from "lucide-react";

/** Eget steg: lyssna tillsammans innan ni börjar arbeta med affärsmålen. */
export function StegPodd() {
  const dokument = useQuery({
    queryKey: ["systemdokument-aktivt", "affarsplan"],
    queryFn: () => fetchAktivtDokument("affarsplan"),
  });

  const oppnaDokument = async () => {
    if (!dokument.data) return;
    try {
      const url = await skapaSignatarUrl(dokument.data.fil_path);
      window.open(url, "_blank", "noopener");
    } catch (e) {
      toast.error("Kunde inte öppna affärsplanen", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  return (
    <div>
      <StegIntro steg={1} />
      <div className="mb-6 rounded-2xl border border-border bg-muted/30 p-6 sm:p-8">
        <h2 className="font-sans text-2xl font-bold leading-tight sm:text-3xl">
          Nu lyssnar vi in oss tillsammans
        </h2>
        <p className="mt-2 max-w-2xl font-serif text-base leading-relaxed sm:text-lg">
          Lyssna tillsammans på två korta avsnitt. Sätt på högtalarna, ta en fika och lyssna, ni
          behöver inte anteckna något.
        </p>

        <ol className="mt-5 grid gap-3 sm:grid-cols-3">
          {[
            {
              n: 1,
              t: "Spela avsnitt 1",
              b: "Vad Affärsplan 2027-2029 säger och vart Organisationen är på väg.",
            },
            {
              n: 2,
              t: "Spela avsnitt 2",
              b: "Så formulerar ni mål som håller, med klimat och social hållbarhet.",
            },
            {
              n: 3,
              t: "Prata en runda",
              b: "Vad fastnade ni för? Säg en sak var innan ni går vidare.",
            },
          ].map((s) => (
            <li key={s.n} className="rounded-xl bg-white p-4">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-red font-sans text-xs font-bold text-white">
                {s.n}
              </span>
              <div className="mt-2 font-sans text-base font-semibold leading-tight">{s.t}</div>
              <p className="mt-1 font-serif text-sm leading-relaxed text-muted-foreground">{s.b}</p>
            </li>
          ))}
        </ol>

        <div className="mt-5 rounded-xl border border-brand-red/20 bg-brand-red/5 p-4">
          <div className="font-sans text-sm font-bold text-brand-red">Varför gör vi det här?</div>
          <p className="mt-1 max-w-2xl font-serif text-sm leading-relaxed">
            Ni har redan jobbat med affärsmålen, avsnitt 1 är en påminnelse om helheten. Avsnitt 2
            ger er tips på hur ett bra mål formuleras. Direkt efter stunden skriver ni era egna mål,
            med samma bild av vad Organisationen vill och vad som gör ett mål bra.
          </p>
        </div>
      </div>

      <PoddStund />

      {dokument.data && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
          <FileText className="h-4 w-4 text-brand-red" />
          <div className="min-w-0 flex-1">
            <div className="font-sans text-sm font-semibold">{dokument.data.titel}</div>
            {dokument.data.ar && (
              <div className="font-hand text-xs text-muted-foreground">{dokument.data.ar}</div>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={oppnaDokument}>
            Öppna Organisationen:s affärsplan
          </Button>
        </div>
      )}
    </div>
  );
}
