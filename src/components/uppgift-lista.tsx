import type React from "react";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCircle2, ListTodo, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { bjudInTeammedlem } from "@/lib/team-invite.functions";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { fetchProfiler } from "@/lib/data";
import {
  fetchUppgifterForMal,
  raderaUppgift,
  sattUppgiftKlar,
  skapaUppgift,
  skickaPaminnelse,
  type MalUppgift,
} from "@/lib/uppgifter";

const INGEN = "__ingen__";
const BJUD_IN = "__bjud_in__";

/** Enkel personväljare kopplad till riktiga användarkonton. */
export function PersonSelect({
  value,
  onChange,
  placeholder = "Ingen ansvarig",
  className,
  enhetId = null,
}: {
  value: string | null;
  onChange: (userId: string | null) => void;
  placeholder?: string;
  className?: string;
  /** Enhet som en nyinbjuden person får behörighet på. Krävs för inbjudan. */
  enhetId?: string | null;
}) {
  const qc = useQueryClient();
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const [oppen, setOppen] = useState(false);
  const [namn, setNamn] = useState("");
  const [epost, setEpost] = useState("");
  const [roll, setRoll] = useState<"enhetschef" | "medarbetare" | "lasare">("medarbetare");

  const bjudIn = useMutation({
    mutationFn: async () => {
      if (!enhetId) throw new Error("Ingen enhet vald");
      return await bjudInTeammedlem({
        data: { namn: namn.trim(), epost: epost.trim(), enhet_id: enhetId, roll, kan_redigera_mal: false },
      });
    },
    onSuccess: async (res: { user_id: string; inbjuden: boolean }) => {
      await qc.invalidateQueries({ queryKey: ["profiler"] });
      onChange(res.user_id);
      setOppen(false);
      setNamn("");
      setEpost("");
      toast.success(res.inbjuden ? "Inbjudan skickad" : "Personen är nu vald som ansvarig");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Kunde inte bjuda in"),
  });

  return (
    <>
      <Select
        value={value ?? INGEN}
        onValueChange={(v) => {
          if (v === BJUD_IN) {
            setOppen(true);
            return;
          }
          onChange(v === INGEN ? null : v);
        }}
      >
        <SelectTrigger className={className ?? "h-9 w-[190px] bg-white"}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={INGEN}>{placeholder}</SelectItem>
          {(profiler.data ?? []).map((p) => (
            <SelectItem key={p.id} value={p.id}>
              {p.namn || p.epost || "Namnlös"}
            </SelectItem>
          ))}
          {enhetId && <SelectItem value={BJUD_IN}>+ Bjud in ny person…</SelectItem>}
        </SelectContent>
      </Select>

      <Dialog open={oppen} onOpenChange={setOppen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bjud in ny person</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Namn</Label>
              <Input value={namn} onChange={(e) => setNamn(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>E-post</Label>
              <Input type="email" value={epost} onChange={(e) => setEpost(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Roll</Label>
              <Select value={roll} onValueChange={(v) => setRoll(v as typeof roll)}>
                <SelectTrigger className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="medarbetare">Medarbetare</SelectItem>
                  <SelectItem value="enhetschef">Enhetschef</SelectItem>
                  <SelectItem value="lasare">Läsare</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              className="w-full"
              disabled={!namn.trim() || !epost.trim() || bjudIn.isPending}
              onClick={() => bjudIn.mutate()}
            >
              Bjud in och välj som ansvarig
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}


export function usePersonNamn() {
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  return useMemo(() => {
    const m = new Map((profiler.data ?? []).map((p) => [p.id, p.namn || p.epost || "Okänd"]));
    return (id: string | null | undefined) => (id ? (m.get(id) ?? "Okänd") : null);
  }, [profiler.data]);
}

/**
 * Att göra-lista för ett mål eller en enskild aktivitet. Punkter med utsedd
 * ansvarig hamnar automatiskt på personens do-board, och chefen kan skicka
 * en påminnelse.
 */
export function UppgiftLista({
  malId,
  malTitel,
  aktivitetId = null,
  canEdit,
  rubrik = "Att göra",
  kompakt = false,
  undertext,
  doljTom = false,
  knappText,
  ram,
  extraKnapp,
}: {
  malId: string;
  malTitel: string;
  aktivitetId?: string | null;
  canEdit: boolean;
  rubrik?: string;
  kompakt?: boolean;
  undertext?: string;
  doljTom?: boolean;
  knappText?: string;
  ram?: string;
  extraKnapp?: React.ReactNode;
}) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const namnFor = usePersonNamn();

  const [nyText, setNyText] = useState("");
  const [nyDeadline, setNyDeadline] = useState("");
  const [nyAnsvarig, setNyAnsvarig] = useState<string | null>(null);
  const [visaForm, setVisaForm] = useState(false);

  const q = useQuery({
    queryKey: ["mal-uppgift", malId],
    queryFn: () => fetchUppgifterForMal(malId),
  });

  const uppgifter = useMemo(
    () => (q.data ?? []).filter((u) => (u.aktivitet_id ?? null) === aktivitetId),
    [q.data, aktivitetId],
  );

  const invalidera = () => {
    qc.invalidateQueries({ queryKey: ["mal-uppgift", malId] });
    qc.invalidateQueries({ queryKey: ["do-kort"] });
  };

  const skapa = useMutation({
    mutationFn: () =>
      skapaUppgift({
        mal_id: malId,
        aktivitet_id: aktivitetId,
        text: nyText.trim(),
        deadline: nyDeadline || null,
        ansvarig_user_id: nyAnsvarig,
        sortering: uppgifter.length,
        skapad_av: user?.id ?? null,
      }),
    onSuccess: () => {
      setNyText("");
      setNyDeadline("");
      setNyAnsvarig(null);
      setVisaForm(false);
      invalidera();
      toast.success("Punkten är tillagd");
    },
    onError: (e: Error) => toast.error("Kunde inte spara punkten", { description: e.message }),
  });

  const bocka = useMutation({
    mutationFn: (u: MalUppgift) => sattUppgiftKlar(u.id, !u.klar),
    onSuccess: invalidera,
    onError: (e: Error) => toast.error("Kunde inte uppdatera", { description: e.message }),
  });

  const tabort = useMutation({
    mutationFn: (id: string) => raderaUppgift(id),
    onSuccess: invalidera,
    onError: (e: Error) => toast.error("Kunde inte ta bort", { description: e.message }),
  });

  const paminn = useMutation({
    mutationFn: (u: MalUppgift) =>
      skickaPaminnelse({
        mottagareId: u.ansvarig_user_id as string,
        rubrik: `Påminnelse: ${u.text}`,
        meddelande: `Gäller målet "${malTitel}"${u.deadline ? ` · deadline ${u.deadline}` : ""}.`,
        malId,
        fransNamn: user?.user_metadata?.namn ?? user?.email ?? null,
      }),
    onSuccess: () => toast.success("Påminnelse skickad"),
    onError: (e: Error) => toast.error("Kunde inte skicka påminnelse", { description: e.message }),
  });

  if (doljTom && uppgifter.length === 0 && !visaForm) {
    if (!canEdit) return null;
    return (
      <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground" onClick={() => setVisaForm(true)}>
        <Plus className="mr-1 h-3.5 w-3.5" /> {knappText ?? "Lägg till punkt"}
      </Button>
    );
  }

  return (
    <div className={(kompakt ? "mt-2 space-y-1.5" : "space-y-2") + (ram ? ` ${ram}` : "")}>
      {!kompakt && (
        <div>
          <div className="flex items-center gap-2 font-sans text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <ListTodo className="h-4 w-4" />
            {rubrik}
          </div>
          {undertext && <p className="mt-0.5 font-serif text-xs text-muted-foreground">{undertext}</p>}
        </div>
      )}

      {!kompakt && uppgifter.length === 0 && !visaForm && (
        <p className="font-serif text-xs text-muted-foreground">
          {kompakt ? "Inga punkter ännu." : "Inga att göra-punkter ännu."}
        </p>
      )}

      <ul className="space-y-1">
        {uppgifter.map((u) => (
          <li key={u.id} className="flex items-start gap-2 rounded-md px-1 py-0.5 hover:bg-muted/40">
            <button
              onClick={() => canEdit || u.ansvarig_user_id === user?.id ? bocka.mutate(u) : undefined}
              disabled={!canEdit && u.ansvarig_user_id !== user?.id}
              className={
                "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-all " +
                (u.klar
                  ? "border-brand-green bg-brand-green text-white"
                  : "border-border bg-white hover:border-brand-green")
              }
            >
              {u.klar && <CheckCircle2 className="h-3 w-3" strokeWidth={3} />}
            </button>
            <div className="min-w-0 flex-1">
              <div className={"font-sans text-sm " + (u.klar ? "text-muted-foreground line-through" : "")}>
                {u.text}
              </div>
              <div className="flex flex-wrap gap-x-2 text-[11px] text-muted-foreground">
                {u.ansvarig_user_id && <span>{namnFor(u.ansvarig_user_id)}</span>}
                {u.deadline && <span>· deadline {new Date(u.deadline).toLocaleDateString("sv-SE")}</span>}
              </div>
            </div>
            {canEdit && u.ansvarig_user_id && !u.klar && (
              <button
                title="Skicka påminnelse"
                onClick={() => paminn.mutate(u)}
                disabled={paminn.isPending}
                className="mt-0.5 rounded p-1 text-muted-foreground hover:text-brand-teal"
              >
                <Bell className="h-3.5 w-3.5" />
              </button>
            )}
            {canEdit && (
              <button
                title="Ta bort punkten"
                onClick={() => tabort.mutate(u.id)}
                className="mt-0.5 rounded p-1 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </li>
        ))}
      </ul>

      {((canEdit && !visaForm) || extraKnapp) && (
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && !visaForm && (
            <Button size="sm" variant="outline" className="h-8 bg-card px-3 text-xs font-medium" onClick={() => setVisaForm(true)}>
              <ListTodo className="mr-1.5 h-3.5 w-3.5" /> {kompakt ? "Lägg till att göra-punkt" : "Lägg till punkt"}
            </Button>
          )}
          {extraKnapp}
        </div>
      )}

      {canEdit && visaForm && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/30 p-2">
          <Input
            autoFocus
            value={nyText}
            onChange={(e) => setNyText(e.target.value)}
            placeholder="Vad ska göras?"
            className="h-9 min-w-[200px] flex-1 bg-white"
            onKeyDown={(e) => {
              if (e.key === "Enter" && nyText.trim()) skapa.mutate();
            }}
          />
          <PersonSelect value={nyAnsvarig} onChange={setNyAnsvarig} />
          <Input
            type="date"
            value={nyDeadline}
            onChange={(e) => setNyDeadline(e.target.value)}
            className="h-9 w-[150px] bg-white"
          />
          <Button size="sm" disabled={!nyText.trim() || skapa.isPending} onClick={() => skapa.mutate()}>
            Spara
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setVisaForm(false)}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
