import { useState } from "react";
import { Download, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { fetchVerksamhetsmal, fetchOrganisationsenheter, fetchAffarsplansmal, fetchMalomraden, fetchProfiler } from "@/lib/data";
import { planmal, type Planunderlag } from "@/lib/enhetsplan";
import { useScope } from "@/lib/scope-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArSelectItems } from "@/components/ar-select-items";
import { PERIODER, PERIOD_LABEL, type Period } from "@/lib/types";

export function EnhetsplanExport({ enhetId, namn, ar: startAr }: { enhetId: string; namn: string; ar: number }) {
  const { scopedEnhetIds, loading } = useScope();
  const [open, setOpen] = useState(false);
  const [ar, setAr] = useState(startAr);
  const [under, setUnder] = useState(false);
  const [period, setPeriod] = useState<Period | null>(null);
  const [format, setFormat] = useState<"word" | "pdf">("word");
  const [busy, setBusy] = useState(false);
  const [fil, setFil] = useState<{ blob: Blob; namn: string; antal: number; nyckel: string; hamta: (blob: Blob, namn: string) => Promise<void> } | null>(null);
  const key = JSON.stringify([enhetId, namn, ar, under, period, format, [...scopedEnhetIds].sort()]);
  const aktuellFil = fil?.nyckel === key ? fil : null;
  const ext = format === "word" ? "docx" : "pdf";
  const standardnamn = `Verksamhetsplan_${namn.replace(/[^\p{L}\p{N}]+/gu, "_")}_${ar}${period ? `_${period}` : ""}`;
  const [filnamn, setFilnamn] = useState("");
  const valtNamn = `${(filnamn.trim() || standardnamn).replace(/\.(docx|pdf)$/i, "").replace(/[\\/:*?"<>|]+/g, "_")}.${ext}`;
  const prepare = async () => {
    // Open the save dialog synchronously in the click so the browser keeps user activation.
    type Picker = (o: unknown) => Promise<{ createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }> }>;
    const picker = (window as unknown as { showSaveFilePicker?: Picker }).showSaveFilePicker;
    let handlePromise: ReturnType<Picker> | null = null;
    if (picker && !/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) {
      handlePromise = picker({ suggestedName: valtNamn, types: [format === "word"
        ? { description: "Word-dokument", accept: { "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"] } }
        : { description: "PDF-dokument", accept: { "application/pdf": [".pdf"] } }] });
    }
    let handle: Awaited<ReturnType<Picker>> | null = null;
    if (handlePromise) {
      try { handle = await handlePromise; } catch (e) { if ((e as DOMException).name === "AbortError") return; handle = null; }
    }
    setBusy(true); setFil(null);
    try {
      const val = { enhetId, ar, underenheter: under, grenIds: new Set(scopedEnhetIds), period };
      const mal = planmal(await fetchVerksamhetsmal(ar), val);
      const budget = await supabase.from("ekonomikommentar").select("enhet_id, ar, kommentar, klarmarkerad_at, updated_at").eq("ar", ar).eq("period", "Budget").in("enhet_id", under ? [...scopedEnhetIds] : [enhetId]);
      if (budget.error) throw budget.error;
      const budgetkommentarer = planmal(budget.data ?? [], val).filter((b) => b.kommentar?.trim());
      if (!mal.length && !budgetkommentarer.length) { toast.info("Inga mål eller budgetkommentarer att exportera för den valda enheten och året."); return; }
      const ids = mal.map((m) => m.id);
      // Each chunk uses the ordinary authenticated client; errors abort the whole export.
      const chunks = Array.from({ length: Math.ceil(ids.length / 80) }, (_, i) => ids.slice(i * 80, (i + 1) * 80));
      const [orgs, affars, omraden, profiler, del, hallbarhet, grupper] = await Promise.all([
        fetchOrganisationsenheter(), fetchAffarsplansmal(ar), fetchMalomraden(ar), fetchProfiler(),
        supabase.from("delomrade").select("id, namn"),
        supabase.from("hallbarhetsomrade").select("id, namn"),
        Promise.all(chunks.map(async (chunk) => {
          const [ansvar, matt, aktiviteter, uppf] = await Promise.all([
            supabase.from("mal_ansvarig").select("*").in("mal_id", chunk),
            supabase.from("matt").select("*").in("mal_id", chunk).order("sortering"),
            supabase.from("aktivitet").select("*").in("mal_id", chunk).order("created_at"),
            period ? supabase.from("uppfoljning").select("*").in("mal_id", chunk).eq("ar", ar).eq("period", period) : Promise.resolve({ data: [], error: null }),
          ]);
          for (const res of [ansvar, matt, aktiviteter, uppf]) if (res.error) throw res.error;
          const mattIds = (matt.data ?? []).map((m) => m.id);
          const varden = period && mattIds.length ? await supabase.from("mattvarde").select("*").in("matt_id", mattIds).eq("ar", ar).eq("period", period) : { data: [], error: null };
          if (varden.error) throw varden.error;
          return { ansvar: ansvar.data ?? [], matt: matt.data ?? [], aktiviteter: aktiviteter.data ?? [], uppfoljningar: uppf.data ?? [], varden: varden.data ?? [] };
        })),
      ]);
      if (del.error) throw del.error;
      if (hallbarhet.error) throw hallbarhet.error;
      const underlag: Planunderlag = { namn, ar, period, underenheter: under, mal, orgs, affars, omraden, profiler,
        delomraden: del.data ?? [], hallbarhet: (hallbarhet.data ?? []).map((h) => ({ id: h.id, titel: h.namn })),
        ansvar: grupper.flatMap((g) => g.ansvar), matt: grupper.flatMap((g) => g.matt), aktiviteter: grupper.flatMap((g) => g.aktiviteter),
        uppfoljningar: grupper.flatMap((g) => g.uppfoljningar), varden: grupper.flatMap((g) => g.varden),
        budgetkommentarer,
      };
      const { skapaPlanfil, hamtaPlanfil } = await import("@/lib/enhetsplan-export");
      const blob = await skapaPlanfil(underlag, format);
      if (handle) {
        const w = await handle.createWritable(); await w.write(blob); await w.close();
        toast.success("Planen är sparad", { description: `${mal.length} mål exporterades.` });
        return;
      }
      setFil({ blob, namn: valtNamn, antal: mal.length, nyckel: key, hamta: hamtaPlanfil });
      await hamtaPlanfil(blob, valtNamn);
    } catch (e) { toast.error("Kunde inte skapa verksamhetsplanen", { description: e instanceof Error ? e.message : "Försök igen. Ingen plan har ändrats." }); }
    finally { setBusy(false); }
  };
  return <>
    <Button variant="outline" disabled={loading || !scopedEnhetIds.has(enhetId)} onClick={() => { setAr(startAr); setFil(null); setFilnamn(""); setOpen(true); }}>
      <Download className="mr-1.5 h-4 w-4" />Exportera enhetens plan
    </Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>Exportera enhetens plan</DialogTitle><DialogDescription>{namn}</DialogDescription></DialogHeader>
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2"><Label htmlFor="plan-ar">År</Label><Select value={String(ar)} onValueChange={(v) => setAr(Number(v))} disabled={busy}><SelectTrigger id="plan-ar"><SelectValue /></SelectTrigger><SelectContent><ArSelectItems /></SelectContent></Select></div>
            <div className="space-y-2"><Label htmlFor="plan-format">Filformat</Label><Select value={format} onValueChange={(v) => { if (v === "word" || v === "pdf") setFormat(v); }} disabled={busy}><SelectTrigger id="plan-format"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="word">Word</SelectItem><SelectItem value="pdf">PDF</SelectItem></SelectContent></Select></div>
          </div>
          <div className="space-y-2"><Label htmlFor="plan-namn">Filnamn</Label><div className="flex items-center gap-2"><input id="plan-namn" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={filnamn} placeholder={standardnamn} disabled={busy} onChange={(e) => setFilnamn(e.target.value)} /><span className="text-sm text-muted-foreground">.{ext}</span></div><p className="text-xs text-muted-foreground">Du väljer var filen sparas när du exporterar.</p></div>
          <p className="text-sm text-muted-foreground">Sparade budgetkommentarer följer med i planen. Osparad text tas inte med.</p>
          {scopedEnhetIds.size > 1 && <div className="flex items-center gap-2"><Checkbox id="plan-under" checked={under} disabled={busy} onCheckedChange={(v) => setUnder(v === true)} /><Label htmlFor="plan-under">Ta med underenheternas mål och budgetkommentarer</Label></div>}
          <div className="flex items-center gap-2"><Checkbox id="plan-uppf" checked={period !== null} disabled={busy} onCheckedChange={(v) => setPeriod(v === true ? "T1" : null)} /><Label htmlFor="plan-uppf">Ta med perioduppföljning och nyckeltalens utfall</Label></div>
          {period && <div className="space-y-2"><Label htmlFor="plan-period">Uppföljningsperiod</Label><Select value={period} onValueChange={(v) => setPeriod(v as Period)} disabled={busy}><SelectTrigger id="plan-period"><SelectValue /></SelectTrigger><SelectContent>{PERIODER.filter((p) => p !== "Budget").map((p) => <SelectItem key={p} value={p}>{PERIOD_LABEL[p]}</SelectItem>)}</SelectContent></Select></div>}
          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>Stäng</Button>
            {aktuellFil ? <Button onClick={() => void aktuellFil.hamta(aktuellFil.blob, aktuellFil.namn)}><Download className="mr-2 h-4 w-4" />Hämta igen · {aktuellFil.antal} mål</Button> : <Button disabled={busy} onClick={prepare}>{busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileText className="mr-2 h-4 w-4" />}{busy ? "Skapar dokument…" : `Exportera ${format === "word" ? "Word" : "PDF"}`}</Button>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  </>;
}