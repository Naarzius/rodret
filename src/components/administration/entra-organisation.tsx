import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, Building2, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { granskaEntraOrganisation, type EntraGranskning } from "@/lib/entra-organisation.functions";

export function EntraOrganisation() {
  const granska = useServerFn(granskaEntraOrganisation);
  const [resultat, setResultat] = useState<EntraGranskning | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sok, setSok] = useState("");
  async function kontrollera() {
    setBusy(true); setError(""); setResultat(null);
    try { setResultat(await granska()); }
    catch { setError("Kontrollen kunde inte genomföras. Kontrollera att du är inloggad som administratör och försök igen."); }
    finally { setBusy(false); }
  }
  const personer = resultat?.personer ?? [];
  const visade = personer.filter((p) => `${p.displayName ?? ""} ${p.mail ?? ""} ${p.department ?? ""}`.toLocaleLowerCase("sv").includes(sok.toLocaleLowerCase("sv")));
  return (
    <Card className="mb-6 border-border/70">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <div className="flex items-center gap-2"><Building2 className="h-5 w-5 text-brand-red" /><CardTitle className="text-lg">Organisation från Entra</CardTitle></div>
        <span className="text-sm font-semibold text-muted-foreground">Inte aktiverad</span>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-3 border-l-2 border-brand-red bg-muted/40 p-4">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-red" />
          <div className="min-w-0 text-sm"><p className="font-semibold">Befintlig organisation och behörigheter är oförändrade</p><p className="mt-1 text-muted-foreground">Automatisk uppdatering inväntar IT:s läsgodkännande och bekräftelse av organisationskälla och enheternas identiteter.</p></div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{resultat ? `Senaste kontroll: ${new Date(resultat.kontrollerad).toLocaleString("sv-SE")}` : "Ingen kontroll genomförd i den här vyn."}</p>
          <Button variant="outline" disabled={busy} onClick={kontrollera}><RefreshCw className={busy ? "animate-spin" : ""} />{busy ? "Kontrollerar Microsoft…" : "Kontrollera Microsoft-åtkomst"}</Button>
        </div>
        {(error || resultat) && <div role="status" className="flex items-start gap-2 rounded-md border border-border p-3 text-sm">{resultat?.status !== "klar" && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-brand-red" />}<p className="min-w-0 break-words">{error || resultat?.meddelande}</p></div>}
        {resultat?.status === "klar" && <>
          <dl className="grid gap-4 border-y border-border py-4 sm:grid-cols-3">
            {[["Hämtade konton", personer.length], ["Möjlig namnmatchning", personer.filter((p) => p.status === "kandidat").length], ["Behöver kontrolleras", personer.filter((p) => p.status === "kontrollera").length]].map(([label, value]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="mt-1 text-xl font-semibold">{value}</dd></div>)}
          </dl>
          <Input aria-label="Sök i Entras personlista" placeholder="Sök namn, e-post eller avdelning" value={sok} onChange={(e) => setSok(e.target.value)} />
          <div className="max-h-96 overflow-auto rounded-md border border-border">
            <table className="w-full text-left text-sm"><thead className="sticky top-0 bg-muted"><tr><th className="p-3">Person</th><th className="p-3">Avdelning i Entra</th><th className="p-3">Kontroll</th></tr></thead><tbody className="divide-y divide-border">
              {visade.map((p) => <tr key={p.id}><td className="p-3"><p>{p.displayName || "Namn saknas"}</p><p className="break-all text-xs text-muted-foreground">{p.mail || p.userPrincipalName}</p></td><td className="p-3">{p.department || "Saknas"}</td><td className="p-3 text-muted-foreground">{p.anledning}</td></tr>)}
              {!visade.length && <tr><td colSpan={3} className="p-4 text-muted-foreground">Inga personer att visa.</td></tr>}
            </tbody></table>
          </div>
        </>}
      </CardContent>
    </Card>
  );
}