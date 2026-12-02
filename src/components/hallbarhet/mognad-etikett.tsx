import type { Mognad } from "@/lib/hallbarhet";
import { MOGNAD_ETIKETT, MOGNAD_FARG } from "@/lib/hallbarhet-etiketter";
import { cn } from "@/lib/utils";

export function MognadEtikett({ mognad, className }: { mognad: Mognad; className?: string }) {
  const f = MOGNAD_FARG[mognad];
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 font-sans text-[10px] font-semibold", f.ram, f.bg, f.text, className)}>
      {MOGNAD_ETIKETT[mognad]}
    </span>
  );
}
