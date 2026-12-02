import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { RikTextVisning } from "@/components/rik-text";
import {
  fetchAffarsplanForAr, fetchDeltagare, fetchForslag, fetchInspel, FRAGOR,
  type Planeringssession,
} from "@/lib/malverkstan";
import { CheckCircle2, Copy, Printer, Scissors, Users } from "lucide-react";

export function AvslutningMalverkstad({
  session,
  enhetNamn,
  onVisaHela,
  kanRedigera = false,
}: {
  session: Planeringssession;
  enhetNamn: string;
  onVisaHela: () => void;
  kanRedigera?: boolean;
}) {
  const forslag = useQuery({
    queryKey: ["malverkstan-forslag", session.id],
    queryFn: () => fetchForslag(session.id),
  });
  const deltagare = useQuery({
    queryKey: ["malverkstan-deltagare", session.id],
    queryFn: () => fetchDeltagare(session.id),
  });
  const plan = useQuery({
    queryKey: ["malverkstan-affarsplan", session.ar],
    queryFn: () => fetchAffarsplanForAr(session.ar),
  });
  const inspel = useQuery({
    queryKey: ["malverkstan-inspel", session.id],
    queryFn: () => fetchInspel(session.id),
    enabled: kanRedigera,
  });

  const sidoNycklar = FRAGOR.nulage.filter((f) => f.sidofraga).map((f) => f.nyckel);
  const utanfor = (inspel.data ?? []).filter(
    (i) => i.typ === "nulage" && !!i.pastaende_nyckel && sidoNycklar.includes(i.pastaende_nyckel),
  );

  const affarsById = new Map((plan.data?.mal ?? []).map((a) => [a.id, a.titel]));
  const overforda = (forslag.data ?? []).filter((f) => f.overford_mal_id);
  const narvarande = (deltagare.data ?? []).filter((d) => d.narvarande);

  const kopiera = async () => {
    const rader = [
      `${session.titel}`,
      `${enhetNamn} · planering för ${session.ar}`,
      "",
      "Mål vi landade i:",
      ...overforda.map(
        (f) =>
          `- ${f.titel}${f.affarsplansmal_id ? ` (affärsmål: ${affarsById.get(f.affarsplansmal_id) ?? "okänt"})` : ""}`,
      ),
      "",
      session.slutar_vi_gora ? `Vad vi slutar göra: ${session.slutar_vi_gora}` : "",
      "",
      `Med i rummet: ${narvarande.map((d) => d.namn).join(", ")}`,
    ].filter((r) => r !== undefined);
    try {
      await navigator.clipboard.writeText(rader.join("\n"));
      toast.success("Texten är kopierad, klistra in den där du vill");
    } catch {
      toast.error("Kunde inte kopiera texten");
    }
  };

  return (
    <div className="space-y-5">
      <Card className="border-status-green/40 bg-status-green-bg">
        <CardContent className="p-6">
          <div className="flex items-center gap-2 font-sans text-lg font-bold text-status-green">
            <CheckCircle2 className="h-5 w-5" />
            Ni är klara
          </div>
          <p className="mt-1 max-w-3xl font-serif text-sm leading-relaxed">
            {overforda.length} {overforda.length === 1 ? "mål" : "mål"} från dagen ligger nu som
            utkast på {enhetNamn} för {session.ar}.
            {session.overford_at
              ? ` Överfördes ${new Date(session.overford_at).toLocaleDateString("sv-SE")}.`
              : ""}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 print:hidden">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-4 w-4" />
              Skriv ut sammanfattningen
            </Button>
            <Button variant="outline" onClick={kopiera}>
              <Copy className="mr-1.5 h-4 w-4" />
              Kopiera som text
            </Button>
            <Button variant="ghost" onClick={onVisaHela}>
              Visa hela målverkstaden igen
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/70">
        <CardContent className="p-6">
          <h3 className="font-sans text-base font-bold">Målen ni landade i</h3>
          {overforda.length === 0 ? (
            <p className="mt-2 font-serif text-sm text-muted-foreground">
              Inga mål fördes över från den här dagen.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {overforda.map((f) => (
                <div key={f.id} className="rounded-lg border border-border bg-card p-4">
                  <div className="font-sans font-bold">{f.titel}</div>
                  <div className="font-hand text-sm text-muted-foreground">
                    {f.affarsplansmal_id
                      ? `Kopplat till: ${affarsById.get(f.affarsplansmal_id) ?? "affärsmål"}`
                      : "Enhetens egen prioritering"}
                  </div>
                  {f.hur_vet_vi && (
                    <div className="mt-2 rounded-md bg-muted/40 p-2 font-serif text-sm">
                      <span className="font-hand text-muted-foreground">
                        Så vet vi att vi lyckats:{" "}
                      </span>
                      <RikTextVisning text={f.hur_vet_vi} />
                    </div>
                  )}
                  {f.overford_mal_id && (
                    <Link
                      to="/mal/$malId"
                      params={{ malId: f.overford_mal_id }}
                      className="mt-2 inline-block font-sans text-sm font-semibold text-brand-red print:hidden"
                    >
                      Öppna målet
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {session.slutar_vi_gora && (
        <Card className="border-border/70">
          <CardContent className="p-6">
            <div className="flex items-center gap-2">
              <Scissors className="h-4 w-4 text-brand-red" />
              <h3 className="font-sans text-base font-bold">Vad ni slutar göra</h3>
            </div>
            <div className="mt-2 font-serif text-sm">
              <RikTextVisning text={session.slutar_vi_gora} />
            </div>
          </CardContent>
        </Card>
      )}

      {narvarande.length > 0 && (
      <Card className="border-border/70">
        <CardContent className="p-6">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-brand-red" />
            <h3 className="font-sans text-base font-bold">Med i rummet</h3>
          </div>
          <p className="mt-2 font-serif text-sm text-muted-foreground">
            {narvarande.length > 0
              ? narvarande.map((d) => d.namn + (d.roll ? ` (${d.roll})` : "")).join(", ")
              : "Inga deltagare registrerades."}
          </p>
        </CardContent>
      </Card>
      )}

      <Card className="border-border/70">
        <CardContent className="p-6">
          <h3 className="font-sans text-base font-bold">Nästa steg</h3>
          <ol className="mt-2 list-decimal space-y-1 pl-5 font-serif text-sm text-muted-foreground">
            <li>Öppna varje mål och lägg till nyckeltal, aktiviteter och ansvariga.</li>
            <li>Skicka in målen för granskning när de känns färdiga.</li>
            <li>Följ upp dem vid varje period under {session.ar}.</li>
          </ol>
          <Link
            to="/mal"
            className="mt-3 inline-block font-sans text-sm font-semibold text-brand-red print:hidden"
          >
            Gå till Planera verksamheten
          </Link>
        </CardContent>
      </Card>
          {kanRedigera && utanfor.length > 0 && (
        <Card className="border-border/70">
          <CardContent className="p-6">
            <h3 className="font-sans text-base font-bold">Det ni inte rår över</h3>
            <ul className="mt-2 list-disc space-y-1 pl-5 font-serif text-sm">
              {utanfor.map((i) => (
                <li key={i.id}>{i.text}</li>
              ))}
            </ul>
            <p className="mt-3 font-serif text-sm text-muted-foreground">
              Skicka gärna vidare till verksamhetsutveckling. Återkommer samma sak hos flera enheter
              är det något att ta tag i centralt.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
