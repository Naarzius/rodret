import { Pencil, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { rikTextTillPlain } from "@/lib/rik-text";

export function Maloverblick({ titel, beskrivning, malomrade, affarsmal, onAndra }: {
  titel: string;
  beskrivning: string;
  malomrade?: string;
  affarsmal?: string;
  onAndra?: () => void;
}) {
  return (
    <section aria-label="Målet ni arbetar med" className="mb-5 border-y border-border bg-card px-4 py-4 sm:px-6 lg:sticky lg:top-0 lg:z-10">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 sm:flex sm:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-2">
          <Target aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-muted-foreground">Målet ni arbetar med</p>
            <h2 className="break-words font-sans text-base font-bold">{rikTextTillPlain(titel) || "Titel saknas ännu"}</h2>
          </div>
        </div>
        {onAndra && <Button type="button" variant="outline" size="sm" className="h-auto min-h-11 max-w-28 shrink-0 whitespace-normal sm:max-w-none" onClick={onAndra}>
          <Pencil aria-hidden="true" className="mr-1.5 h-3.5 w-3.5" /> Ändra målet
        </Button>}
      </div>
      <div className="mt-3 max-h-[35dvh] space-y-3 overflow-y-auto overscroll-contain pr-2 text-sm">
        <dl className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="min-w-0"><dt className="text-xs text-muted-foreground">Målområde</dt><dd className="break-words font-semibold">{rikTextTillPlain(malomrade) || "Inte valt ännu"}</dd></div>
          <div className="min-w-0"><dt className="text-xs text-muted-foreground">Affärsmål</dt><dd className="break-words font-semibold">{rikTextTillPlain(affarsmal) || "Inte valt ännu"}</dd></div>
        </dl>
        <div>
          <p className="mb-1 text-xs font-semibold text-muted-foreground">Målformulering och beskrivning</p>
          <p className="whitespace-pre-wrap break-words font-serif leading-relaxed">{rikTextTillPlain(beskrivning) || "Ingen målbeskrivning angiven ännu."}</p>
        </div>
      </div>
    </section>
  );
}