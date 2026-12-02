import { FramtidsbildKort } from "@/components/framtidsbild-kort";
import { StegIntro } from "@/components/malverkstan/steg-intro";
import { OnskatLageKort, NulageTextKort } from "@/components/malverkstan/onskat-lage";
import { MomentFlode } from "@/components/malverkstan/moment-flode";

/** Eget steg: vart vill ni vara om ett år, med nuläget som referens bredvid. */
export function StegOnskat({
  sessionId,
  enhetId,
  ar,
  enhetNamn,
  kanRedigera = false,
  onskatLage = null,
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
  kanRedigera?: boolean;
  onskatLage?: string | null;
  nulageText?: string | null;
  userId?: string | null;
  onKlarSteg?: () => void;
  klarStegLabel?: string;
  oppnaFragor?: string[];
}) {
  return (
    <div className="space-y-5">
      <StegIntro steg={3} />

      <p className="max-w-3xl font-serif text-sm leading-relaxed text-muted-foreground">
        Nu blickar ni framåt, i samma tre delmoment: alla skriver själva, ni tittar på den samlade
        bilden, och skriver sedan en gemensam text om önskat läge.
      </p>

      {enhetId && (
        <FramtidsbildKort enhetId={enhetId} enhetNamn={enhetNamn} ar={ar} lasOnly />
      )}

      <MomentFlode
        sessionId={sessionId}
        typ="onskat"
        userId={userId}
        onKlarSteg={onKlarSteg}
        klarStegLabel={klarStegLabel}
        kanRedigera={kanRedigera}
        oppnaFragor={oppnaFragor}
      >
        <OnskatLageKort
          sessionId={sessionId}
          ar={ar}
          enhetNamn={enhetNamn}
          varde={onskatLage}
          kanRedigera={kanRedigera}
        />
      </MomentFlode>

      <details className="rounded-xl border border-border bg-muted/30 p-4">
        <summary className="cursor-pointer font-sans text-sm font-bold">
          Påminn mig om nuläget vi skrev
        </summary>
        <div className="mt-3">
          <NulageTextKort
            sessionId={sessionId}
            enhetNamn={enhetNamn}
            varde={nulageText}
            kanRedigera={false}
          />
        </div>
      </details>
    </div>
  );
}
