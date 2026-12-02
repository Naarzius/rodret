import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { hamtaKundenkatVarden } from "@/lib/kundenkat.functions";
import { kpiVardenQuery } from "@/lib/hallbarhet-varden";

export function HamtaKundenkat({ className, variant = "outline" }: { className?: string; variant?: "outline" | "ghost" } = {}) {
  const fn = useServerFn(hamtaKundenkatVarden);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const kor = async () => {
    setBusy(true);
    try {
      const r = await fn();
      if (!r.ok) return void toast.error(r.fel);
      qc.invalidateQueries({ queryKey: kpiVardenQuery.queryKey });
      toast.success(`${r.uppdaterade} värden uppdaterades från ${r.omraden} förvaltningsområden.`,
        r.missade.length ? { description: `Gick inte att hämta: ${r.missade.join(", ")}` } : undefined);
    } catch {
      toast.error("Det gick inte att hämta från kundenkäten just nu.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button variant={variant} className={className} onClick={kor} disabled={busy}>
      <Download className="mr-1.5 h-4 w-4" /> {busy ? "Hämtar…" : "Hämta från kundenkäten"}
    </Button>
  );
}
