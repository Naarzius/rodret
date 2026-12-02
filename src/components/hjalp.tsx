import { Info, PlayCircle } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Hjalptext } from "@/lib/hjalptexter";
import { oppnaIntrofilm } from "@/components/introfilm";

export function Hjalp({ text }: { text: Hjalptext }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Hjälp"
          title="Hjälp: så gör du här" className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-brand-red/40 text-brand-red transition-colors hover:bg-brand-red/10 print:hidden"
        >
          <Info className="h-4 w-4" strokeWidth={2.5} />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-3">
        <p className="font-serif text-sm text-foreground">{text.vad}</p>
        <div>
          <p className="mb-1 font-sans text-xs font-bold uppercase tracking-wider text-muted-foreground">Så gör du</p>
          <ol className="list-decimal space-y-1 pl-4 font-serif text-sm">
            {text.steg.map((s, i) => <li key={i}>{s}</li>)}
          </ol>
        </div>
        {text.braAttVeta && (
          <p className="rounded-md bg-muted/50 p-2 font-serif text-xs text-muted-foreground">
            <span className="font-semibold">Bra att veta: </span>{text.braAttVeta}
          </p>
        )}
        {text.film !== undefined && (
          <button type="button" onClick={() => oppnaIntrofilm(text.film)} className="flex items-center gap-1.5 font-sans text-xs font-semibold text-brand-red hover:underline">
            <PlayCircle className="h-4 w-4" /> Se hur det går till i filmen
          </button>
        )}
      </PopoverContent>
    </Popover>
  );
}
