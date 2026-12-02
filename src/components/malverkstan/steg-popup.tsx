import { useEffect, useState } from "react";
import { Info, Clock, Target, Users } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { STEG_PEDAGOGIK } from "@/components/malverkstan/steg-intro";
import { NivaVagledning } from "@/components/malverkstan/niva-vagledning";

type Intro = { syfte: string; gor: string[]; mal: string; tid: string };

const INTRO: Record<number, Intro> = {
  0: {
    syfte: "Ni samlar teamet och kommer igång tillsammans.",
    gor: [
      "Se till att alla som är med finns med i listan.",
      "Berätta att alla får skanna en QR-kod med mobilen i Nuläge, så att alla kan skriva egna svar.",
      "Prata kort om varför ni är här i dag och hur dagen ser ut.",
    ],
    mal: "Alla är med, vet vad dagen ska leda till och kan lämna egna svar.",
    tid: "Cirka 10 minuter",
  },
  2: {
    syfte: "Ni beskriver hur det faktiskt ser ut i dag, ärligt och konkret.",
    gor: [
      "Skriv först själva, var och en för sig, i några minuter.",
      "Titta sedan på svaren tillsammans och hitta mönster som påverkar enhetens uppdrag och bidrag till affärsmålen.",
      "Lägg det ni inte rår över i sidofrågan. Det blir inga mål.",
    ],
    mal: "En gemensam bild av enhetens styrkor och återkommande utmaningar, och hur de påverkar dem ni finns till för.",
    tid: "Cirka 20-30 minuter",
  },
  3: {
    syfte: "Ni lyfter blicken och beskriver hur det ska vara när året är slut.",
    gor: [
      "Beskriv vad som ska vara bättre i verksamheten, med enhetens uppdrag och affärsmålen som riktning.",
      "Fundera på hur ni skulle se, höra eller mäta att ni lyckats.",
      "Tänk på dem ni finns till för: hyresgäster eller enheten ni levererar till.",
    ],
    mal: "En tydlig bild av önskat läge, och uppslag till hur det kan mätas.",
    tid: "Cirka 20-30 minuter",
  },
  4: {
    syfte: "Ni jämför nuläget med önskat läge och sätter ord på vad som måste förändras.",
    gor: [
      "Lägg nuläge och önskat läge bredvid varandra.",
      "Prata om vad som är det största glappet.",
      "Bestäm vad ni slutar göra för att få plats med det nya.",
    ],
    mal: "Ni vet vilka förflyttningar som är viktigast att jobba med.",
    tid: "Cirka 20 minuter",
  },
  5: {
    syfte: "Ni kopplar förflyttningen till affärsplanen och det ni faktiskt kan påverka.",
    gor: [
      "Gå igenom affärsplanens mål som berör er enhet.",
      "Sortera bort det ni inte kan påverka.",
      "Välj de områden där er insats gör skillnad.",
    ],
    mal: "Fokus på det som ligger inom er kontroll och bidrar till Organisationen:s mål.",
    tid: "Cirka 15-20 minuter",
  },
  6: {
    syfte: "Ni låter hyresgästernas röst komma in innan målen formuleras.",
    gor: [
      "Titta på kundenkäten och områdesutvecklingsplanen för ert område.",
      "Peka ut vad som sticker ut, bra eller dåligt.",
      "Fråga er om det stämmer med det ni själva sett i dag.",
    ],
    mal: "Målen bygger på hur hyresgästerna faktiskt upplever det, inte bara på känsla.",
    tid: "Cirka 15-20 minuter",
  },
  1: {
    syfte: "Ni lyssnar in er på affärsplanen och på hur ett bra mål formuleras, innan arbetet börjar.",
    gor: [
      "Lyssna på podden tillsammans.",
      "Prata kort om vad ni tar med er.",
    ],
    mal: "Alla har samma bild av vad Organisationen vill och vad som gör ett mål bra, inför resten av dagen.",
    tid: "Cirka 10-15 minuter",
  },
  7: {
    syfte: "Ni formulerar verksamhetsmålen utifrån allt ni tagit fram under dagen.",
    gor: [
      "Utgå från förflyttningarna och det ni kan påverka.",
      "Formulera få och tydliga mål, hellre tre bra än tio halvbra.",
      "Låt Rodret ge feedback innan ni sparar.",
    ],
    mal: "Färdiga utkast till verksamhetsmål som chefen sedan arbetar vidare med.",
    tid: "Cirka 30-45 minuter",
  },
};

export function StegPopup({
  sessionId, steg, label,
}: { sessionId: string; steg: number; label: string }) {
  const [open, setOpen] = useState(false);
  const intro = INTRO[steg];

  useEffect(() => {
    const key = `malverkstan-intro-${sessionId}-${steg}`;
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, "1");
      setOpen(true);
    }
  }, [sessionId, steg]);

  if (!intro) return null;

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="print:hidden">
        <Info className="mr-1.5 h-4 w-4" />
        Om steget
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <p className="font-sans text-xs font-bold uppercase tracking-wider text-brand-red">
              Steg {steg}
            </p>
            <DialogTitle className="font-serif text-2xl">{label}</DialogTitle>
            <DialogDescription className="font-serif text-base text-foreground">
              {STEG_PEDAGOGIK[steg]?.varfor ?? intro.syfte}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {(steg === 2 || steg === 3) && <NivaVagledning />}
            <div>
              <h3 className="mb-2 flex items-center gap-2 font-sans text-sm font-semibold">
                <Users className="h-4 w-4 text-brand-red" /> Det här gör ni i gruppen
              </h3>
              <ol className="space-y-1.5 pl-1">
                {intro.gor.map((g, i) => (
                  <li key={i} className="flex gap-2 font-serif text-sm">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-bold">
                      {i + 1}
                    </span>
                    {g}
                  </li>
                ))}
              </ol>
            </div>
            <div className="rounded-md border border-border bg-muted/40 p-3">
              <h3 className="mb-1 flex items-center gap-2 font-sans text-sm font-semibold">
                <Target className="h-4 w-4 text-brand-red" /> Målet med steget
              </h3>
              <p className="font-serif text-sm">{intro.mal}</p>
            </div>
            <p className="flex items-center gap-2 font-sans text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" /> Cirka {STEG_PEDAGOGIK[steg]?.tid ?? intro.tid}
            </p>
          </div>

          <DialogFooter>
            <Button onClick={() => setOpen(false)}>Kör igång</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
