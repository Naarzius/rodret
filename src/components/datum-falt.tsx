import { useEffect, useState } from "react";
import { CalendarIcon } from "lucide-react";
import { sv } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function tolka(text: string): string | null {
  const siffror = text.replace(/\D/g, "");
  if (siffror.length !== 8) return null;
  const iso = `${siffror.slice(0, 4)}-${siffror.slice(4, 6)}-${siffror.slice(6, 8)}`;
  const d = new Date(`${iso}T00:00:00`);
  if (isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))).toISOString().slice(0, 10)) return null;
  return iso;
}

function tillIso(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Datumfält där man både kan skriva datumet (ÅÅÅÅ-MM-DD) och välja i en kalender. */
export function DatumFalt({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  const [text, setText] = useState(value);
  const [oppen, setOppen] = useState(false);
  const [fel, setFel] = useState(false);
  useEffect(() => { setText(value); setFel(false); }, [value]);

  const m = ISO.exec(value);
  const valt = m ? new Date(+m[1], +m[2] - 1, +m[3]) : undefined;

  const andra = (t: string) => {
    // Lägg in bindestreck automatiskt medan man skriver siffror.
    const s = t.replace(/[^\d]/g, "").slice(0, 8);
    const formaterad = s.length > 6 ? `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6)}` : s.length > 4 ? `${s.slice(0, 4)}-${s.slice(4)}` : s;
    setText(formaterad);
    setFel(false);
    if (!s) { onChange(""); return; }
    const iso = tolka(s);
    if (iso) onChange(iso);
  };

  return (
    <div className={cn("relative", className)}>
      <Input
        inputMode="numeric"
        placeholder="ÅÅÅÅ-MM-DD"
        value={text}
        onChange={(e) => andra(e.target.value)}
        onBlur={() => { if (text && !tolka(text)) setFel(true); }}
        className={cn("pr-10", fel && "border-destructive")}
        aria-invalid={fel}
      />
      <Popover open={oppen} onOpenChange={setOppen}>
        <PopoverTrigger asChild>
          <button type="button" aria-label="Välj datum i kalendern"
            className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground">
            <CalendarIcon className="h-4 w-4" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar mode="single" locale={sv} weekStartsOn={1} selected={valt} defaultMonth={valt}
            onSelect={(d) => { if (d) { onChange(tillIso(d)); setOppen(false); } }}
            initialFocus className="pointer-events-auto p-3" />
        </PopoverContent>
      </Popover>
      {fel && <p className="mt-1 text-xs text-destructive">Skriv datumet som ÅÅÅÅ-MM-DD, till exempel 2027-05-31.</p>}
    </div>
  );
}
