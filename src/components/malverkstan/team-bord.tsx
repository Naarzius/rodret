/**
 * Visar de närvarande deltagarna som kvadratiska profilkort med namn och titel under.
 */

type Person = { id: string; namn: string; roll?: string | null };

function initialer(namn: string) {
  const delar = namn.trim().split(/\s+/).filter(Boolean);
  if (delar.length === 0) return "?";
  if (delar.length === 1) return delar[0].slice(0, 2).toUpperCase();
  return (delar[0][0] + delar[delar.length - 1][0]).toUpperCase();
}

export function TeamBord({ personer }: { personer: Person[] }) {
  if (personer.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-8 text-center font-serif text-sm text-muted-foreground">
        Ingen är med ännu. Kryssa i vilka som deltar, så dyker de upp här.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
      {personer.map((p) => (
        <div
          key={p.id}
          className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-lg border border-brand-red/25 bg-brand-red/10 p-2 text-center shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-shadow hover:shadow-md"
          title={p.roll ? `${p.namn}, ${p.roll}` : p.namn}
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-foreground/20 bg-foreground/10 font-sans text-[11px] font-semibold tracking-wide text-foreground">
            {initialer(p.namn)}
          </div>
          <div className="w-full">
            <div className="truncate font-sans text-[11px] font-semibold leading-tight text-foreground">
              {p.namn}
            </div>
            {p.roll && (
              <div className="mt-0.5 line-clamp-2 font-serif text-[10px] leading-tight text-foreground/70">
                {p.roll}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>

  );
}

