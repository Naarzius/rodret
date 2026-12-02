import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, Compass, Eye, LogOut } from "lucide-react";
import orgLogo from "@/assets/org-logo.png.asset.json";

/**
 * Visas för nyinloggade konton som ännu inte fått någon roll eller
 * enhetsbehörighet. Medvetet opersonlig text – ingen namngiven person.
 */
export function ValkommenNyAnvandare({ namn, onSignOut }: { namn?: string; onSignOut: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <Card className="w-full max-w-lg border-border/70 shadow-sm">
        <CardContent className="p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-md bg-white p-1.5 ring-1 ring-border">
              <img src={orgLogo.url} alt="Organisationen" className="h-7 w-auto" />
            </div>
            <div className="leading-tight">
              <div className="font-sans text-xl font-extrabold tracking-tight text-brand-red">Rodret</div>
              <div className="font-hand text-sm text-muted-foreground -mt-0.5">Styr Organisationen mot målet</div>
            </div>
          </div>

          <h1 className="font-sans text-2xl font-bold">
            Välkommen{namn ? `, ${namn}` : ""}!
          </h1>
          <p className="mt-2 font-serif text-muted-foreground">
            Ditt konto är skapat och klart. Just nu har du grundbehörighet – rätt behörigheter
            tilldelas av verksamhetsstrateg eller systemansvarig utifrån din roll i organisationen.
          </p>

          <ul className="mt-6 space-y-3 text-sm">
            <li className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-red" />
              <span className="font-serif">
                <span className="font-sans font-semibold">Kontot är klart.</span>{" "}
                Du loggar in med ditt arbetskonto varje gång.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Eye className="mt-0.5 h-5 w-5 shrink-0 text-brand-red" />
              <span className="font-serif">
                <span className="font-sans font-semibold">Nästa steg:</span>{" "}
                du kopplas till din enhet och får de behörigheter som din roll kräver.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Compass className="mt-0.5 h-5 w-5 shrink-0 text-brand-red" />
              <span className="font-serif">
                <span className="font-sans font-semibold">Sedan öppnas Rodret.</span>{" "}
                Logga in igen när behörigheten är på plats, så möts du av din startsida.
              </span>
            </li>
          </ul>

          <div className="mt-8 flex flex-wrap gap-2">
            <Button onClick={() => window.location.reload()}>Uppdatera</Button>
            <Button variant="ghost" onClick={onSignOut}>
              <LogOut className="mr-2 h-4 w-4" />
              Logga ut
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
