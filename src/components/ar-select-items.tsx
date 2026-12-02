import { SelectItem } from "@/components/ui/select";
import { useVerksamhetsar, arEtikett } from "@/lib/verksamhetsar";
import { usePermissions } from "@/hooks/use-permissions";

const FALLBACK = [new Date().getFullYear()];

/**
 * Datadriven årslista för alla årsväljare i verktyget.
 * Stängda år visas bara för administratörer och granskare (för att läsa historik).
 * Med `oppnaAr` visas bara år som går att skriva i (planering/aktivt).
 */
export function ArSelectItems({ oppnaAr = false }: { oppnaAr?: boolean } = {}) {
  const q = useVerksamhetsar();
  const perm = usePermissions();
  const visaStangda = !oppnaAr && (perm.isAdmin || perm.isGranskare);
  const ar = (q.data ?? []).filter((v) => v.status !== "stangt" || visaStangda);
  if (ar.length === 0) {
    return (
      <>
        {FALLBACK.map((y) => (
          <SelectItem key={y} value={String(y)}>
            {y}
          </SelectItem>
        ))}
      </>
    );
  }
  return (
    <>
      {ar.map((v) => (
        <SelectItem key={v.ar} value={String(v.ar)}>
          {arEtikett(v.ar, v.status)}
        </SelectItem>
      ))}
    </>
  );
}
