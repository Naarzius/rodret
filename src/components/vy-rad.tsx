import { Building2, Globe2 } from "lucide-react";
import { useScope } from "@/lib/scope-context";

/** Visar vilken enhet sidan följer. Valet görs bara i "Vy för" i vänstermenyn. */
export function VyRad({ className = "mb-6" }: { className?: string }) {
  const { scope, scopeLabel } = useScope();
  const Ikon = scope.mode === "org" ? Globe2 : Building2;
  return (
    <button
      type="button"
      onClick={() => document.getElementById("scope-picker-knapp")?.click()}
      className={`${className} inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-left font-sans text-sm shadow-sm transition-colors hover:border-brand-teal/50`}
      title="Byt enhet i rutan Vy för längst upp till vänster"
    >
      <Ikon className="h-4 w-4 text-brand-teal" />
      <span className="text-muted-foreground">Visar:</span>
      <span className="font-semibold">{scopeLabel}</span>
      <span className="text-xs font-semibold text-brand-teal">Byt</span>
    </button>
  );
}
