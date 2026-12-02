import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as XLSX from "xlsx";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Download, MessageSquare, PencilLine, Plus, Sparkles, Target } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import type { DoBoardMeta, DoKolumn } from "@/lib/do-board";

type Medlem = { user_id: string; namn: string | null; epost: string | null };

type PipKort = {
  id: string;
  kolumn_id: string;
  titel: string;
  kategori: string | null;
  deadline: string | null;
  tilldelad_user_id: string | null;
  lank_typ: string | null;
  lank_id: string | null;
  klar_at: string | null;
  created_at: string;
  sortering: number;
  prioritet: number;
};

type Vy = "alla" | "person" | "mal" | "forsenat";
const INGEN = "__ingen__";
const ALLA = "__alla__";
const PRIO: { v: number; t: string; plupp: string }[] = [
  { v: 1, t: "Hög", plupp: "bg-status-red" },
  { v: 2, t: "Normal", plupp: "bg-status-yellow" },
  { v: 3, t: "Låg", plupp: "bg-status-green" },
];
function Plupp({ prio }: { prio: number }) {
  const p = PRIO.find((x) => x.v === prio) ?? PRIO[1];
  return <span aria-hidden className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full", p.plupp)} />;
}

function idag() {
  return new Date().toISOString().slice(0, 10);
}

export function Pipen({
  board,
  kolumner,
  team,
  userId,
  arChef,
  onStang,
  onAndrad,
  nyttKortDialog,
  redigeraKortDialog,
}: {
  board: DoBoardMeta;
  kolumner: DoKolumn[];
  team: Medlem[];
  userId: string;
  arChef: boolean;
  onStang: () => void;
  onAndrad: () => void;
  nyttKortDialog?: (p: {
    kolumnId: string;
    sortering: number;
    titel: string;
    onStang: () => void;
    onSparat: () => void;
  }) => ReactNode;
  redigeraKortDialog?: (p: { kortId: string; onStang: () => void; onSparat: () => void }) => ReactNode;
}) {
  const [redigeraId, setRedigeraId] = useState<string | null>(null);
  const [detaljerOppen, setDetaljerOppen] = useState(false);
  const qc = useQueryClient();
  const privat = board.enhet_id === null;
  const [vy, setVy] = useState<Vy>("alla");
  const [sok, setSok] = useState("");
  const [fPrio, setFPrio] = useState(ALLA);
  const [fTyp, setFTyp] = useState(ALLA);
  const [fLage, setFLage] = useState(ALLA);
  const [fAnsvarig, setFAnsvarig] = useState(ALLA);
  const [nyPrio, setNyPrio] = useState("2");
  const [motesLage, setMotesLage] = useState(false);
  const [kommentarKort, setKommentarKort] = useState<PipKort | null>(null);
  const [nyTitel, setNyTitel] = useState("");
  const [nyAnsvarig, setNyAnsvarig] = useState(INGEN);
  const [nyDeadline, setNyDeadline] = useState("");
  const [nyMal, setNyMal] = useState(INGEN);
  const [nyKategori, setNyKategori] = useState("");

  const kolumnIds = kolumner.map((k) => k.id);
  const klarKolumn = kolumner.find((k) => k.ar_klar);
  const forstaKolumn = [...kolumner].sort((a, b) => a.sortering - b.sortering).find((k) => !k.ar_klar);
  const namn = useMemo(
    () => new Map(team.map((m) => [m.user_id, m.namn ?? m.epost ?? "Okänd"])),
    [team],
  );

  const kortQ = useQuery({
    queryKey: ["pipen-kort", board.id, kolumnIds.join(",")],
    enabled: kolumnIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("do_kort")
        .select("id, kolumn_id, titel, kategori, deadline, tilldelad_user_id, lank_typ, lank_id, klar_at, created_at, sortering, prioritet")
        .in("kolumn_id", kolumnIds)
        .order("deadline", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as PipKort[];
    },
  });

  const malQ = useQuery({
    queryKey: ["pipen-mal", board.enhet_id],
    enabled: !!board.enhet_id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("verksamhetsmal")
        .select("id, titel, ar")
        .eq("enhet_id", board.enhet_id ?? "")
        .order("ar", { ascending: false })
        .order("titel");
      if (error) throw error;
      const rader = data ?? [];
      const senaste = rader[0]?.ar;
      return rader.filter((r) => r.ar === senaste);
    },
  });

  const motesQ = useQuery({
    queryKey: ["pipen-mote", board.id],
    queryFn: async () => {
      const { data } = await supabase.from("do_board").select("senaste_mote_at").eq("id", board.id).maybeSingle();
      return (data?.senaste_mote_at as string | null) ?? null;
    },
  });

  const kommentarAntalQ = useQuery({
    queryKey: ["pipen-kommentarantal", board.id, (kortQ.data ?? []).length],
    enabled: (kortQ.data ?? []).length > 0,
    queryFn: async () => {
      const { data } = await supabase
        .from("do_kort_kommentar")
        .select("kort_id, text, forfattare_namn, created_at")
        .in("kort_id", (kortQ.data ?? []).map((k) => k.id))
        .order("created_at", { ascending: false });
      const m = new Map<string, { antal: number; senaste: string; forfattare: string | null }>();
      for (const r of data ?? []) {
        const f = m.get(r.kort_id);
        if (f) f.antal++;
        else m.set(r.kort_id, { antal: 1, senaste: r.text, forfattare: r.forfattare_namn });
      }
      return m;
    },
  });

  const kategorier = useMemo(() => {
    const s = new Set<string>(["Uppdrag", "Löpande", "Utveckling", "Rapportering", "Analys"]);
    for (const k of kortQ.data ?? []) if (k.kategori) s.add(k.kategori);
    return [...s].sort((a, b) => a.localeCompare(b, "sv"));
  }, [kortQ.data]);

  const malNamn = useMemo(() => new Map((malQ.data ?? []).map((m) => [m.id, m.titel])), [malQ.data]);
  const kolumnNamn = useMemo(() => new Map(kolumner.map((k) => [k.id, k])), [kolumner]);

  const uppdatera = async (k: PipKort, patch: Partial<PipKort>) => {
    const { error } = await supabase.from("do_kort").update(patch).eq("id", k.id);
    if (error) {
      toast.error("Kunde inte spara: " + error.message);
      return;
    }
    qc.invalidateQueries({ queryKey: ["pipen-kort", board.id] });
    onAndrad();
  };

  const skapa = useMutation({
    mutationFn: async () => {
      const titel = nyTitel.trim();
      if (!titel || !forstaKolumn) return;
      const ansvarig = privat || nyAnsvarig === INGEN ? null : nyAnsvarig;
      const { error } = await supabase.from("do_kort").insert({
        user_id: userId,
        kalla: "egen",
        kolumn_id: forstaKolumn.id,
        titel,
        kategori: nyKategori.trim() || null,
        prioritet: Number(nyPrio),
        deadline: nyDeadline || null,
        tilldelad_user_id: ansvarig,
        lank_typ: nyMal === INGEN ? null : "mal",
        lank_id: nyMal === INGEN ? null : nyMal,
        sortering: (kortQ.data ?? []).length,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setNyTitel("");
      setNyAnsvarig(INGEN);
      setNyDeadline("");
      setNyMal(INGEN);
      setNyPrio("2");
      setNyKategori("");
      setNyKategori("");
      qc.invalidateQueries({ queryKey: ["pipen-kort", board.id] });
      onAndrad();
      toast.success("Uppgiften är tillagd");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const avslutaMote = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("do_board")
        .update({ senaste_mote_at: new Date().toISOString() })
        .eq("id", board.id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["pipen-mote", board.id] });
      toast.success("Mötet är avslutat. Nästa gång räknas allt från nu.");
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const [doljKlara, setDoljKlara] = useState(false);
  const alla = kortQ.data ?? [];
  const ar = (k: PipKort) => !!kolumnNamn.get(k.kolumn_id)?.ar_klar;
  const forsenad = (k: PipKort) => !!k.deadline && k.deadline < idag() && !ar(k);

  const antalKlara = alla.filter((k) => ar(k)).length;
  const filtrerade = alla.filter((k) => {
    if (doljKlara && fLage === ALLA && ar(k)) return false;
    if (sok && !k.titel.toLowerCase().includes(sok.toLowerCase())) return false;
    if (fPrio !== ALLA && String(k.prioritet ?? 2) !== fPrio) return false;
    if (fTyp !== ALLA && (k.kategori ?? INGEN) !== fTyp) return false;
    if (fLage !== ALLA && k.kolumn_id !== fLage) return false;
    if (fAnsvarig !== ALLA && (k.tilldelad_user_id ?? INGEN) !== fAnsvarig) return false;
    if (vy === "forsenat") return forsenad(k);
    return true;
  });

  const grupper: { titel: string | null; rader: PipKort[] }[] = useMemo(() => {
    if (vy === "person") {
      const m = new Map<string, PipKort[]>();
      for (const k of filtrerade) {
        const nyckel = k.tilldelad_user_id ? namn.get(k.tilldelad_user_id) ?? "Okänd" : "Ingen ansvarig";
        m.set(nyckel, [...(m.get(nyckel) ?? []), k]);
      }
      return [...m.entries()].sort(([a], [b]) => a.localeCompare(b, "sv")).map(([titel, rader]) => ({ titel, rader }));
    }
    if (vy === "mal") {
      const m = new Map<string, PipKort[]>();
      for (const k of filtrerade) {
        const nyckel = k.lank_typ === "mal" && k.lank_id ? malNamn.get(k.lank_id) ?? "Mål från annat år" : "Inget mål";
        m.set(nyckel, [...(m.get(nyckel) ?? []), k]);
      }
      return [...m.entries()].map(([titel, rader]) => ({ titel, rader }));
    }
    return [{ titel: null, rader: filtrerade }];
  }, [vy, filtrerade, namn, malNamn]);

  const ejKlara = alla.filter((k) => !ar(k));
  const medMal = ejKlara.filter((k) => k.lank_typ === "mal" && k.lank_id).length;
  const andel = ejKlara.length ? Math.round((medMal / ejKlara.length) * 100) : 0;
  const malMedKort = new Set(ejKlara.filter((k) => k.lank_typ === "mal").map((k) => k.lank_id));
  const malUtan = (malQ.data ?? []).filter((m) => !malMedKort.has(m.id));

  const senaste = motesQ.data;
  const nytt = senaste ? alla.filter((k) => k.created_at > senaste) : alla;
  const klartSedan = senaste ? alla.filter((k) => k.klar_at && k.klar_at > senaste) : alla.filter((k) => ar(k));
  const forsenade = alla.filter(forsenad);

  const exportera = () => {
    const rader = alla.map((k) => ({
      "Typ av uppgift": k.kategori ?? "",
      Uppgift: k.titel,
      Ansvarig: k.tilldelad_user_id ? namn.get(k.tilldelad_user_id) ?? "" : "",
      Deadline: k.deadline ?? "",
      Läge: kolumnNamn.get(k.kolumn_id)?.namn ?? "",
      Mål: k.lank_typ === "mal" && k.lank_id ? malNamn.get(k.lank_id) ?? "" : "",
      "Senaste kommentar": kommentarAntalQ.data?.get(k.id)?.senaste ?? "",
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rader), "Pipen");
    XLSX.writeFile(wb, `Pipen-${board.namn}-${idag()}.xlsx`);
  };

  const kanAndra = (k: PipKort) => arChef || k.tilldelad_user_id === userId;

  return (
    <Dialog open onOpenChange={(o) => !o && onStang()}>
      <DialogContent className="flex h-[95vh] w-[96vw] max-w-[96vw] flex-col gap-4 overflow-hidden p-0 sm:max-w-[96vw]">
        <DialogHeader className="border-b border-border px-6 pb-4 pt-6">
          <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <p className="font-hand text-lg text-brand-red">{privat ? "Min privata arbetslista" : "Teamets arbetslista"}</p>
              <DialogTitle className="break-words text-2xl font-bold">
                Pipen
                {board.namn.trim().toLowerCase() !== "pipen" && (
                  <span className="ml-2 text-base font-normal text-muted-foreground">för {board.namn}</span>
                )}
              </DialogTitle>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              {!privat && <Button variant={motesLage ? "default" : "outline"} size="sm" onClick={() => setMotesLage((v) => !v)}>
                <Sparkles className="mr-1.5 h-4 w-4" /> Mötesläge
              </Button>}
              <Button variant="outline" size="sm" onClick={exportera}>
                <Download className="mr-1.5 h-4 w-4" /> Excel
              </Button>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 pb-6">
          {motesLage && (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {senaste
                  ? `Sedan förra mötet ${new Date(senaste).toLocaleDateString("sv-SE")}`
                  : "Inget möte är avslutat än, så allt räknas."}
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <MotesRuta ikon={<Plus className="h-4 w-4" />} titel="Nytt" rader={nytt} ton="bla" />
                <MotesRuta ikon={<CheckCircle2 className="h-4 w-4" />} titel="Klart" rader={klartSedan} ton="gron" />
                <MotesRuta ikon={<AlertTriangle className="h-4 w-4" />} titel="Försenat" rader={forsenade} ton="rod" />
              </div>
              {arChef && (
                <div className="flex justify-end">
                  <Button size="sm" variant="outline" disabled={avslutaMote.isPending} onClick={() => avslutaMote.mutate()}>
                    Avsluta mötet
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {([
              ["alla", "Alla"],
              ["person", "Per person"],
              ["mal", "Per mål"],
              ["forsenat", `Försenat (${forsenade.length})`],
            ] as [Vy, string][]).filter(([v]) => !privat || v === "alla" || v === "forsenat").map(([v, t]) => (
              <Button key={v} size="sm" variant={vy === v ? "default" : "ghost"} onClick={() => setVy(v)}>
                {t}
              </Button>
            ))}
            <FilterVal etikett="Prio" varde={fPrio} onAndra={setFPrio} val={PRIO.map((p) => ({ v: String(p.v), t: p.t, prio: p.v }))} />
            <FilterVal etikett="Typ" varde={fTyp} onAndra={setFTyp} val={[{ v: INGEN, t: "Ingen typ" }, ...kategorier.map((c) => ({ v: c, t: c }))]} />
            <FilterVal etikett="Läge" varde={fLage} onAndra={setFLage} val={kolumner.map((c) => ({ v: c.id, t: c.namn }))} />
            {!privat && <FilterVal etikett="Ansvarig" varde={fAnsvarig} onAndra={setFAnsvarig} val={[{ v: INGEN, t: "Ingen" }, ...team.map((m) => ({ v: m.user_id, t: namn.get(m.user_id) ?? "Okänd" }))]} />}
            <Button size="sm" variant={doljKlara ? "default" : "outline"} onClick={() => setDoljKlara((d) => !d)} aria-pressed={doljKlara}>
              {doljKlara ? `Visa klara (${antalKlara})` : "Dölj klara"}
            </Button>
            {(fPrio !== ALLA || fTyp !== ALLA || fLage !== ALLA || fAnsvarig !== ALLA) && (
              <Button size="sm" variant="ghost" onClick={() => { setFPrio(ALLA); setFTyp(ALLA); setFLage(ALLA); setFAnsvarig(ALLA); }}>Rensa filter</Button>
            )}
            <Input
              value={sok}
              onChange={(e) => setSok(e.target.value)}
              placeholder="Sök uppgift…"
              className="ml-auto h-9 w-56"
            />
          </div>

          <datalist id="pipen-kategorier">
            {kategorier.map((c) => <option key={c} value={c} />)}
          </datalist>
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full min-w-[1500px] table-fixed text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="w-40 px-3 py-2 font-semibold">Typ av uppgift</th>
                  <th className="w-[22rem] px-3 py-2 font-semibold">Uppgift</th>
                  <th className="w-32 px-3 py-2 font-semibold">Prio</th>
                  {!privat && <th className="w-52 px-3 py-2 font-semibold">Ansvarig</th>}
                  <th className="w-40 px-3 py-2 font-semibold">Deadline</th>
                  <th className="w-36 px-3 py-2 font-semibold">Läge</th>
                  <th className="w-64 px-3 py-2 font-semibold">Mål</th>
                  <th className="min-w-[22rem] px-3 py-2 font-semibold">Senaste kommentar</th>
                </tr>
              </thead>
              <tbody>
                {kortQ.isLoading && (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">Laddar…</td>
                  </tr>
                )}
                {!kortQ.isLoading && filtrerade.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">
                      Inga uppgifter här än.
                    </td>
                  </tr>
                )}
                {grupper.map((g) => (
                  <GruppRader
                    key={g.titel ?? "alla"}
                    titel={g.titel}
                    rader={g.rader}
                    render={(k) => (
                      <tr key={k.id} className={cn("border-t border-border align-middle", ar(k) && "opacity-60")}>
                        <td className="px-3 py-1.5">
                          {arChef ? (
                            <TypVal
                              varde={k.kategori ?? ""}
                              kategorier={kategorier}
                              onAndra={(t) => {
                                const v = t.trim() || null;
                                if (v !== k.kategori) uppdatera(k, { kategori: v });
                              }}
                            />
                          ) : (
                            <span className="text-muted-foreground">{k.kategori ?? "–"}</span>
                          )}
                        </td>
                        <td className="group relative px-3 py-1.5 pr-9">
                          {arChef ? (
                            <Input
                              defaultValue={k.titel}
                              title={k.titel}
                              className="h-8 border-transparent bg-transparent px-1 font-medium hover:border-border"
                              onBlur={(e) => {
                                const v = e.target.value.trim();
                                if (v && v !== k.titel) uppdatera(k, { titel: v });
                              }}
                            />
                          ) : (
                            <button type="button" className="text-left font-medium hover:underline" onClick={() => redigeraKortDialog && setRedigeraId(k.id)}>{k.titel}</button>
                          )}
                          {redigeraKortDialog && (
                            <Button type="button" variant="ghost" size="icon" aria-label="Öppna och redigera" title="Öppna och redigera" className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 text-primary hover:bg-primary/10" onClick={() => setRedigeraId(k.id)}>
                              <PencilLine className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </td>
                        <td className="px-3 py-1.5">
                          <PrioVal disabled={!kanAndra(k)} varde={k.prioritet ?? 2} onAndra={(v) => uppdatera(k, { prioritet: v })} />
                        </td>
                        {!privat && <td className="px-3 py-1.5">
                          <Select
                            disabled={!arChef}
                            value={k.tilldelad_user_id ?? INGEN}
                            onValueChange={(v) => uppdatera(k, { tilldelad_user_id: v === INGEN ? null : v })}
                          >
                            <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value={INGEN}>Ingen</SelectItem>
                              {team.map((m) => (
                                <SelectItem key={m.user_id} value={m.user_id}>{namn.get(m.user_id)}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>}
                        <td className="px-3 py-1.5">
                          <Input
                            type="date"
                            disabled={!arChef}
                            defaultValue={k.deadline ?? ""}
                            className={cn("h-8", forsenad(k) && "border-destructive text-destructive")}
                            onBlur={(e) => {
                              const v = e.target.value || null;
                              if (v !== k.deadline) uppdatera(k, { deadline: v });
                            }}
                          />
                        </td>
                        <td className="px-3 py-1.5">
                          <Select
                            disabled={!kanAndra(k)}
                            value={k.kolumn_id}
                            onValueChange={(v) =>
                              uppdatera(k, {
                                kolumn_id: v,
                                klar_at: kolumnNamn.get(v)?.ar_klar ? new Date().toISOString() : null,
                              })
                            }
                          >
                            <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {kolumner.map((c) => (
                                <SelectItem key={c.id} value={c.id}>{c.namn}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="px-3 py-1.5">
                          {k.lank_typ && k.lank_typ !== "mal" ? (
                            <span className="text-xs text-muted-foreground">Kopplad automatiskt</span>
                          ) : (
                            <Select
                              disabled={privat || !arChef}
                              value={k.lank_id ?? INGEN}
                              onValueChange={(v) =>
                                uppdatera(k, { lank_typ: v === INGEN ? null : "mal", lank_id: v === INGEN ? null : v })
                              }
                            >
                              <SelectTrigger className="h-8"><SelectValue placeholder="Inget mål" /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value={INGEN}>Inget mål</SelectItem>
                                {(malQ.data ?? []).map((m) => (
                                  <SelectItem key={m.id} value={m.id}>{m.titel}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </td>
                        <td className="px-3 py-1.5">
                          {(() => {
                            const info = kommentarAntalQ.data?.get(k.id);
                            return (
                              <button
                                type="button"
                                onClick={() => setKommentarKort(k)}
                                className="flex w-full items-start gap-2 rounded-md px-2 py-1 text-left hover:bg-muted/60"
                              >
                                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                                {info ? (
                                  <span className="min-w-0 text-sm leading-snug">
                                    <span className="line-clamp-2">{info.senaste}</span>
                                    <span className="text-muted-foreground">
                                      {info.forfattare ? `${info.forfattare} · ` : ""}
                                      {info.antal > 1 ? `${info.antal} kommentarer` : "1 kommentar"}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-sm text-muted-foreground">Skriv kommentar</span>
                                )}
                              </button>
                            );
                          })()}
                        </td>
                      </tr>
                    )}
                  />
                ))}
              </tbody>
              {arChef && (
                <tfoot>
                  <tr className="border-t-2 border-border bg-muted/30">
                    <td className="px-3 py-2">
                      <TypVal varde={nyKategori} kategorier={kategorier} onAndra={setNyKategori} />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        value={nyTitel}
                        onChange={(e) => setNyTitel(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && skapa.mutate()}
                        placeholder="+ Ny uppgift…"
                        className="h-8"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <PrioVal varde={Number(nyPrio)} onAndra={(v) => setNyPrio(String(v))} />
                    </td>
                    {!privat && <td className="px-3 py-2">
                      <Select value={nyAnsvarig} onValueChange={setNyAnsvarig}>
                        <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value={INGEN}>Ingen</SelectItem>
                          {team.map((m) => (
                            <SelectItem key={m.user_id} value={m.user_id}>{namn.get(m.user_id)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>}
                    <td className="px-3 py-2">
                      <Input type="date" value={nyDeadline} onChange={(e) => setNyDeadline(e.target.value)} className="h-8" />
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{forstaKolumn?.namn}</td>
                    <td className="px-3 py-2">
                      <Select disabled={privat} value={nyMal} onValueChange={setNyMal}>
                        <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value={INGEN}>Inget mål</SelectItem>
                          {(malQ.data ?? []).map((m) => (
                            <SelectItem key={m.id} value={m.id}>{m.titel}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="flex justify-end gap-2 px-3 py-2">
                      {nyttKortDialog && forstaKolumn && (
                        <Button size="sm" variant="outline" onClick={() => setDetaljerOppen(true)}>
                          <Plus className="mr-1 h-3.5 w-3.5" /> Med beskrivning…
                        </Button>
                      )}
                      <Button size="sm" disabled={!nyTitel.trim() || skapa.isPending} onClick={() => skapa.mutate()}>
                        Lägg till
                      </Button>
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {!privat && <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
            <span className="flex items-center gap-2">
              <Target className="h-4 w-4 text-brand-red" />
              <strong>{andel} %</strong> av det som är kvar att göra hör till ett mål
            </span>
            {malUtan.length > 0 ? (
              <span className="text-muted-foreground">
                {malUtan.length === 1 ? "1 mål saknar" : `${malUtan.length} mål saknar`} uppgifter:{" "}
                {malUtan.slice(0, 3).map((m) => m.titel).join(", ")}
                {malUtan.length > 3 && " …"}
              </span>
            ) : (
              (malQ.data ?? []).length > 0 && <span className="text-muted-foreground">Alla mål har minst en uppgift.</span>
            )}
            {!klarKolumn && null}
          </div>}
        </div>

        {detaljerOppen && nyttKortDialog && forstaKolumn &&
          nyttKortDialog({
            kolumnId: forstaKolumn.id,
            sortering: (kortQ.data ?? []).length,
            titel: nyTitel,
            onStang: () => setDetaljerOppen(false),
            onSparat: () => {
              setNyTitel("");
              qc.invalidateQueries({ queryKey: ["pipen-kort", board.id] });
            },
          })}

        {redigeraId && redigeraKortDialog &&
          redigeraKortDialog({
            kortId: redigeraId,
            onStang: () => setRedigeraId(null),
            onSparat: () => qc.invalidateQueries({ queryKey: ["pipen-kort", board.id] }),
          })}

        {kommentarKort && (
          <KommentarDialog kort={kommentarKort} userId={userId} onStang={() => setKommentarKort(null)} boardId={board.id} />
        )}
      </DialogContent>
    </Dialog>
  );
}

const EGEN = "__egen__";
const INGEN_TYP = "__ingen_typ__";

function TypVal({ varde, kategorier, onAndra }: { varde: string; kategorier: string[]; onAndra: (v: string) => void }) {
  const [egen, setEgen] = useState(false);
  const [text, setText] = useState(varde);
  if (egen) {
    return (
      <Input
        autoFocus
        value={text}
        placeholder="Skriv egen typ"
        className="h-8"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setEgen(false);
        }}
        onBlur={() => {
          setEgen(false);
          if (text.trim()) onAndra(text.trim());
        }}
      />
    );
  }
  const val = Array.from(new Set([...kategorier, ...(varde ? [varde] : [])]));
  return (
    <Select
      value={varde || INGEN_TYP}
      onValueChange={(v) => {
        if (v === EGEN) { setText(""); setEgen(true); return; }
        onAndra(v === INGEN_TYP ? "" : v);
      }}
    >
      <SelectTrigger className="h-8"><SelectValue placeholder="Välj typ" /></SelectTrigger>
      <SelectContent>
        <SelectItem value={INGEN_TYP}>Ingen typ</SelectItem>
        {val.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
        <SelectItem value={EGEN}>+ Egen typ…</SelectItem>
      </SelectContent>
    </Select>
  );
}

function GruppRader({
  titel,
  rader,
  render,
}: {
  titel: string | null;
  rader: PipKort[];
  render: (k: PipKort) => React.ReactNode;
}) {
  return (
    <>
      {titel && (
        <tr className="border-t border-border bg-muted/30">
          <td colSpan={8} className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {titel} <span className="font-normal">({rader.length})</span>
          </td>
        </tr>
      )}
      {rader.map(render)}
    </>
  );
}

function MotesRuta({
  ikon,
  titel,
  rader,
  ton,
}: {
  ikon: React.ReactNode;
  titel: string;
  rader: PipKort[];
  ton: "bla" | "gron" | "rod";
}) {
  const farg = {
    bla: "border-l-primary",
    gron: "border-l-[hsl(var(--success,142_60%_35%))]",
    rod: "border-l-destructive",
  }[ton];
  return (
    <div className={cn("rounded-xl border border-border border-l-4 bg-card p-3", farg)}>
      <div className="mb-1.5 flex items-center gap-2 text-sm font-semibold">
        {ikon} {titel}
        <Badge variant="secondary" className="ml-auto">{rader.length}</Badge>
      </div>
      <ul className="space-y-0.5 text-sm text-muted-foreground">
        {rader.slice(0, 5).map((k) => (
          <li key={k.id} className="truncate">{k.titel}</li>
        ))}
        {rader.length > 5 && <li className="text-xs">och {rader.length - 5} till</li>}
        {rader.length === 0 && <li className="text-xs">Inget</li>}
      </ul>
    </div>
  );
}

function KommentarDialog({
  kort,
  userId,
  boardId,
  onStang,
}: {
  kort: PipKort;
  userId: string;
  boardId: string;
  onStang: () => void;
}) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const q = useQuery({
    queryKey: ["do-kort-kommentar", kort.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("do_kort_kommentar")
        .select("id, user_id, forfattare_namn, text, created_at")
        .eq("kort_id", kort.id)
        .order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });
  const skicka = useMutation({
    mutationFn: async () => {
      const { data: p } = await supabase.from("profiles").select("namn, epost").eq("id", userId).maybeSingle();
      const { error } = await supabase.from("do_kort_kommentar").insert({
        kort_id: kort.id,
        user_id: userId,
        forfattare_namn: p?.namn ?? p?.epost ?? null,
        text: text.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setText("");
      qc.invalidateQueries({ queryKey: ["do-kort-kommentar", kort.id] });
      qc.invalidateQueries({ queryKey: ["pipen-kommentarantal", boardId] });
    },
    onError: (e) => toast.error((e as Error).message),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onStang()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{kort.titel}</DialogTitle>
        </DialogHeader>
        <div className="max-h-[50vh] space-y-3 overflow-y-auto">
          {(q.data ?? []).length === 0 && (
            <p className="text-sm text-muted-foreground">Inga kommentarer än.</p>
          )}
          {(q.data ?? []).map((c) => (
            <div key={c.id} className="rounded-lg border border-border bg-muted/30 p-3">
              <p className="mb-1 text-xs text-muted-foreground">
                <strong className="text-foreground">{c.forfattare_namn ?? "Okänd"}</strong> ·{" "}
                {new Date(c.created_at).toLocaleDateString("sv-SE")}
              </p>
              <p className="whitespace-pre-wrap text-sm">{c.text}</p>
            </div>
          ))}
        </div>
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Skriv en kommentar…" rows={3} />
        <div className="flex justify-end">
          <Button disabled={!text.trim() || skicka.isPending} onClick={() => skicka.mutate()}>
            Spara kommentar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PrioVal({ varde, onAndra, disabled }: { varde: number; onAndra: (v: number) => void; disabled?: boolean }) {
  return (
    <Select disabled={disabled} value={String(varde)} onValueChange={(v) => onAndra(Number(v))}>
      <SelectTrigger className="h-8" aria-label="Prioritet"><SelectValue /></SelectTrigger>
      <SelectContent>
        {PRIO.map((p) => (
          <SelectItem key={p.v} value={String(p.v)}>
            <span className="flex items-center gap-2"><Plupp prio={p.v} />{p.t}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function FilterVal({ etikett, varde, onAndra, val }: { etikett: string; varde: string; onAndra: (v: string) => void; val: { v: string; t: string; prio?: number }[] }) {
  return (
    <Select value={varde} onValueChange={onAndra}>
      <SelectTrigger className={cn("h-9 w-auto min-w-36 gap-2", varde !== ALLA && "border-primary")} aria-label={`Filtrera på ${etikett.toLowerCase()}`}>
        <span className="text-muted-foreground">{etikett}:</span> <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALLA}>Alla</SelectItem>
        {val.map((o) => (
          <SelectItem key={o.v} value={o.v}>
            <span className="flex items-center gap-2">{o.prio && <Plupp prio={o.prio} />}{o.t}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
