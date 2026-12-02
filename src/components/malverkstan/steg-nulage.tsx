import { OmradesprofilKort } from "@/components/omradesprofil-kort";
import { StegIntro } from "@/components/malverkstan/steg-intro";
import type { Gissningar } from "@/lib/malverkstan";
import { NulageTextKort } from "@/components/malverkstan/onskat-lage";
import { MomentFlode } from "@/components/malverkstan/moment-flode";

export function StegNulage({
  sessionId,
  enhetId,
  enhetNamn,
  kanRedigera = false,
  kompakt = false,
  nulageText = null,
  userId = null,
  onKlarSteg,
  klarStegLabel,
  oppnaFragor = [],
}: {
  sessionId: string;
  enhetId?: string;
  ar: number;
  enhetNamn: string;
  gissningar?: Gissningar;
  kanRedigera?: boolean;
  kompakt?: boolean;
  nulageText?: string | null;
  userId?: string | null;
  onKlarSteg?: () => void;
  klarStegLabel?: string;
  oppnaFragor?: string[];
}) {
  const textKort = (
    <>
    <OmradesprofilKort enhetId={enhetId} />
    <NulageTextKort
      sessionId={sessionId}
      enhetNamn={enhetNamn}
      varde={nulageText}
      kanRedigera={kanRedigera}
    />
    </>
  );

  if (kompakt) return <div className="space-y-5">{textKort}</div>;

  return (
    <div className="space-y-5">
      <StegIntro steg={2} />

      <p className="max-w-3xl font-serif text-sm leading-relaxed text-muted-foreground">
        Här beskriver ni var ni står idag. Ni gör det i tre delmoment: först skriver alla själva,
        sedan tittar ni på den samlade bilden tillsammans, och till sist skriver ni en gemensam
        text.
      </p>

      <MomentFlode
        sessionId={sessionId}
        typ="nulage"
        userId={userId}
        onKlarSteg={onKlarSteg}
        klarStegLabel={klarStegLabel}
        kanRedigera={kanRedigera}
        oppnaFragor={oppnaFragor}
      >
        {textKort}
      </MomentFlode>
    </div>
  );
}
