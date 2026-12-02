import { rikTextTillPlain } from "@/lib/rik-text";
import { matcharKortSok } from "@/lib/do-board-sok";
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  CalendarClock,
  Check,
  Flag,
  GripVertical,
  ListChecks,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Star,

  Trash2,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ChevronsUpDown, Info } from "lucide-react";
import { Pipen } from "@/components/do-board/pipen";
import { kanHanteraPipen } from "@/lib/pipen-regler";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useScope } from "@/lib/scope-context";
import { usePermissions } from "@/hooks/use-permissions";
import { descendantsOf, fetchTeam } from "@/lib/data";
import {
  PRIORITETER,
  bytKolumnnamn,
  deadlineTon,
  fetchCheckpunkter,
  fetchKolumner,
  fetchKort,
  fetchTilldeladeKort,
  flyttaKolumn,
  lankFor,
  raderaCheckpunkt,
  raderaKolumn,
  raderaKort,
  raderaBoard,
  sakerstallBoards,
  sakerstallKolumner,
  sattStandardBoard,
  skapaBoard,
  uppdateraBoard,
  fetchBoardDeltagare,
  sattBoardDeltagare,
  type DoBoardMeta,

  sattCheckpunkt,
  sattKlarKolumn,
  skapaCheckpunkt,
  skapaKolumn,
  skapaKort,
  synkaAutoKort,
  fetchBoards,
  uppdateraKort,
  type DoCheckpunkt,
  type DoKolumn,
  type DoKort,
  type Prioritet,
} from "@/lib/do-board";

/* ── Datahook ───────────────────────────────────────────────────────────── */

function useDoBoard(synka = true, aktivBoardId?: string | null) {
  const { user } = useAuth();
  const { orgs } = useScope();
  const perm = usePermissions();
  const qc = useQueryClient();
  // Följer "Visa som": admin ser då den personens boards (läsrätt via RLS).
  const userId = perm.isImpersonating ? perm.userId : (user?.id ?? perm.userId ?? null);
  const visaSom = perm.isImpersonating;

  /**
   * Do-boarden är alltid personlig – den följer INTE den globala scope-väljaren.
   * Autokort byggs bara från de enheter användaren själv är ansvarig för
   * (egna enheter + underliggande), oavsett om man är admin.
   */
  const personligaEnhetIds = useMemo(() => {
    const ut = new Set<string>();
    for (const id of perm.egnaEnhetIds) {
      for (const d of descendantsOf(id, orgs)) ut.add(d);
    }
    return ut;
  }, [perm.egnaEnhetIds, orgs]);

  /** Enheter man tillhör direkt – styr vilka delade enhetsboards man ser. */
  const teamEnhetIds = useMemo(() => [...new Set(perm.egnaEnhetIds)], [perm.egnaEnhetIds]);

  const boards = useQuery({
    queryKey: ["do-boards", userId, teamEnhetIds],
    queryFn: () => sakerstallBoards(userId!, teamEnhetIds),
    enabled: !!userId,
  });

  const favorit = useQuery({
    queryKey: ["do-board-favorit", userId],
    queryFn: async () => {
      const { data } = await supabase
        .from("do_board_favorit")
        .select("board_id")
        .eq("user_id", userId!)
        .maybeSingle();
      return (data?.board_id as string | undefined) ?? null;
    },
    enabled: !!userId,
  });
  const favoritId =
    favorit.data && boards.data?.some((b) => b.id === favorit.data) ? favorit.data : null;

  const standardBoard =
    boards.data?.find((b) => b.ar_standard) ?? boards.data?.[0] ?? null;
  const boardId =
    (aktivBoardId && boards.data?.some((b) => b.id === aktivBoardId) ? aktivBoardId : null) ??
    favoritId ??
    standardBoard?.id ??
    null;

  const kolumner = useQuery({
    queryKey: ["do-kolumner", userId, boardId],
    queryFn: () => sakerstallKolumner(userId!, boardId!),
    enabled: !!userId && !!boardId,
  });

  const kolumnIdLista = (kolumner.data ?? []).map((k) => k.id);

  const kort = useQuery({
    queryKey: ["do-kort", userId, boardId, kolumnIdLista],
    queryFn: () => fetchKort(userId!, kolumnIdLista),
    enabled: !!userId && kolumnIdLista.length > 0,
  });

  const kortIdLista = (kort.data ?? []).map((k) => k.id);

  const punkter = useQuery({
    queryKey: ["do-punkter", userId, kortIdLista],
    queryFn: () => fetchCheckpunkter(userId!, kortIdLista),
    enabled: !!userId && kortIdLista.length > 0,
  });


  // Synka systemgenererade kort en gång — alltid mot standardboarden.
  const [synkad, setSynkad] = useState(false);
  useEffect(() => {
    if (!synka || visaSom || synkad || !userId || !kort.data) return;
    if (!standardBoard || boardId !== standardBoard.id || !kolumner.data?.length) return;
    setSynkad(true);
    synkaAutoKort(userId, kolumner.data, kort.data, personligaEnhetIds)
      .then((andrat) => {
        if (andrat) qc.invalidateQueries({ queryKey: ["do-kort", userId] });
      })
      .catch(() => undefined);
  }, [synka, visaSom, synkad, userId, kolumner.data, kort.data, personligaEnhetIds, qc, boardId, standardBoard]);

  const invalidera = () => {
    qc.invalidateQueries({ queryKey: ["do-kort", userId] });
    qc.invalidateQueries({ queryKey: ["do-kolumner", userId] });
    qc.invalidateQueries({ queryKey: ["do-punkter", userId] });
    qc.invalidateQueries({ queryKey: ["do-boards", userId] });
    qc.invalidateQueries({ queryKey: ["do-tilldelade", userId] });
  };

  const kolumnIds = new Set((kolumner.data ?? []).map((k) => k.id));

  return {
    userId,
    boards: boards.data ?? [],
    favoritId,
    boardId,
    kolumner: kolumner.data ?? [],
    kort: (kort.data ?? []).filter((k) => kolumnIds.has(k.kolumn_id)),
    allaKort: kort.data ?? [],
    punkter: punkter.data ?? [],
    laddar: boards.isLoading || kolumner.isLoading || kort.isLoading,
    fel: (boards.error ?? kolumner.error ?? kort.error) as Error | null,
    invalidera,
  };
}


/* ── Deadline-etikett ───────────────────────────────────────────────────── */

function DeadlineBadge({ datum }: { datum: string | null }) {
  const ton = deadlineTon(datum);
  if (!datum || !ton) return null;
  const klass =
    ton === "forsenad"
      ? "bg-destructive/10 text-destructive border-destructive/30"
      : ton === "idag"
        ? "bg-primary/10 text-primary border-primary/30"
        : ton === "snart"
          ? "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30"
          : "bg-muted text-muted-foreground border-border";
  const text =
    ton === "forsenad" ? `Försenad · ${datum}` : ton === "idag" ? "Idag" : datum;
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px]", klass)}>
      <CalendarClock className="h-3 w-3" />
      {text}
    </span>
  );
}

/* ── Prioritet ──────────────────────────────────────────────────────────── */

function prioStil(p: Prioritet) {
  if (p === 1)
    return {
      kant: "border-l-4 border-l-destructive",
      badge: "bg-destructive/10 text-destructive border-destructive/30",
      punkt: "text-destructive",
    };
  if (p === 3)
    return {
      kant: "border-l-4 border-l-border",
      badge: "bg-muted text-muted-foreground border-border",
      punkt: "text-muted-foreground",
    };
  return {
    kant: "border-l-4 border-l-amber-500/70",
    badge: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30",
    punkt: "text-amber-600 dark:text-amber-400",
  };
}

function PrioBadge({ prioritet }: { prioritet: Prioritet }) {
  const stil = prioStil(prioritet);
  const etikett = PRIORITETER.find((p) => p.varde === prioritet)?.kort ?? "Normal";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        stil.badge,
      )}
    >
      <Flag className="h-3 w-3" />
      {etikett}
    </span>
  );
}

/* ── Kort ───────────────────────────────────────────────────────────────── */

function KortVy({
  kort,
  punkter,
  arKlar,
  onOppna,
  onFlytta,
  onTogglePunkt,
  onRadera,
  onSattPrio,
  teamNamn,
}: {
  kort: DoKort;
  punkter: DoCheckpunkt[];
  arKlar: boolean;
  teamNamn?: Map<string, string>;
  onOppna: () => void;
  onFlytta: () => void;
  onTogglePunkt: (id: string, klar: boolean) => void;
  onRadera: () => void;
  onSattPrio: (p: Prioritet) => void;
}) {
  const klara = punkter.filter((p) => p.klar).length;
  const lank = lankFor(kort.lank_typ, kort.lank_id);
  const stil = prioStil(kort.prioritet);

  return (
    <Card
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", kort.id);
        e.dataTransfer.effectAllowed = "move";
        onFlytta();
      }}
      className={cn(
        "group cursor-grab space-y-2 rounded-xl border border-border bg-card p-3 shadow-[0_1px_2px_rgba(0,0,0,0.06),0_4px_12px_-6px_rgba(0,0,0,0.15)] transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg active:cursor-grabbing",
        stil.kant,
        arKlar && "opacity-70",
      )}
    >
      <div className="flex items-start gap-2">
        <GripVertical className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground/50" />
        <button
          type="button"
          onClick={onOppna}
          className="flex-1 text-left text-sm font-medium leading-snug hover:underline"
        >
          {kort.titel}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-6 w-6 opacity-0 group-hover:opacity-100">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onOppna}>
              <Pencil className="mr-2 h-4 w-4" /> Öppna
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              Prioritet
            </DropdownMenuLabel>
            {PRIORITETER.map((p) => (
              <DropdownMenuItem key={p.varde} onClick={() => onSattPrio(p.varde)}>
                <Flag className={cn("mr-2 h-4 w-4", prioStil(p.varde).punkt)} />
                {p.etikett}
                {kort.prioritet === p.varde && <Check className="ml-auto h-4 w-4" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-destructive" onClick={onRadera}>
              <Trash2 className="mr-2 h-4 w-4" /> Ta bort
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {kort.beskrivning && (
        <p className="line-clamp-2 pl-6 text-xs text-muted-foreground">{rikTextTillPlain(kort.beskrivning)}</p>
      )}

      {punkter.length > 0 && (
        <div className="space-y-1 pl-6">
          {punkter.slice(0, 3).map((p) => (
            <label key={p.id} className="flex items-start gap-2 text-xs">
              <Checkbox
                checked={p.klar}
                onCheckedChange={(v) => onTogglePunkt(p.id, !!v)}
                className="mt-0.5 h-3.5 w-3.5"
              />
              <span className={cn(p.klar && "text-muted-foreground line-through")}>{p.text}</span>
            </label>
          ))}
          {punkter.length > 3 && (
            <p className="text-[11px] text-muted-foreground">+{punkter.length - 3} till</p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-1.5 pl-6">
        {kort.prioritet !== 2 && <PrioBadge prioritet={kort.prioritet} />}
        <DeadlineBadge datum={kort.deadline} />
        {punkter.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
            <ListChecks className="h-3 w-3" />
            {klara}/{punkter.length}
          </span>
        )}
        {kort.tilldelad_user_id && (
          <Badge variant="outline" className="gap-1 text-[11px]">
            <Users className="h-3 w-3" />
            {teamNamn?.get(kort.tilldelad_user_id) ?? "Tilldelad"}
          </Badge>
        )}
        {kort.kalla === "auto" && (
          <Badge variant="secondary" className="gap-1 text-[11px]">
            <Sparkles className="h-3 w-3" /> Automatiskt
          </Badge>
        )}
        {lank && (
          <Link to={lank as "/"} className="text-[11px] text-primary hover:underline">
            Öppna i verktyget →
          </Link>
        )}
      </div>
    </Card>
  );
}

/* ── Kortdialog ─────────────────────────────────────────────────────────── */

function KortDialog({
  kort,
  ny,
  punkter,
  userId,
  enhetId,
  onStang,
  onSparat,
}: {
  kort: DoKort | null;
  ny?: { kolumnId: string; sortering: number; titel?: string };
  punkter: DoCheckpunkt[];
  userId: string;
  enhetId?: string | null;
  onStang: () => void;
  onSparat: () => void;
}) {
  const [titel, setTitel] = useState(kort?.titel ?? ny?.titel ?? "");
  const [beskrivning, setBeskrivning] = useState(kort?.beskrivning ?? "");
  const [deadline, setDeadline] = useState(kort?.deadline ?? "");
  const [prioritet, setPrioritet] = useState<Prioritet>(kort?.prioritet ?? 2);
  const [ansvarig, setAnsvarig] = useState<string>(kort?.tilldelad_user_id ?? "ingen");
  const [nyPunkt, setNyPunkt] = useState("");
  const [lokalaPunkter, setLokalaPunkter] = useState<string[]>([]);

  const team = useQuery({
    queryKey: ["do-board-team", enhetId],
    queryFn: () => fetchTeam(enhetId!),
    enabled: !!enhetId,
  });

  const spara = useMutation({
    mutationFn: async () => {
      const falt = {
        beskrivning: beskrivning.trim() || null,
        deadline: deadline || null,
        prioritet,
        ...(enhetId ? { tilldelad_user_id: ansvarig === "ingen" ? null : ansvarig } : {}),
      };
      if (ny) {
        const id = await skapaKort(userId, {
          kolumn_id: ny.kolumnId,
          titel: titel.trim(),
          sortering: ny.sortering,
          ...falt,
        });
        for (const [i, t] of lokalaPunkter.entries()) {
          await skapaCheckpunkt(userId, id, t, i);
        }
        return;
      }
      await uppdateraKort(kort!.id, { titel: titel.trim() || kort!.titel, ...falt });
    },
    onSuccess: () => {
      toast.success(ny ? "Kortet är tillagt" : "Kortet sparat");
      onSparat();
      onStang();
    },
    onError: (e: unknown) => {
      const kod = (e as { code?: string })?.code;
      toast.error("Kunde inte spara kortet", {
        description:
          kod === "42501"
            ? "Du saknar behörighet att lägga till kort på den här boarden."
            : undefined,
      });
    },
  });

  const laggTillPunkt = useMutation({
    mutationFn: async () => {
      if (ny) {
        setLokalaPunkter((l) => [...l, nyPunkt.trim()]);
        return;
      }
      await skapaCheckpunkt(userId, kort!.id, nyPunkt.trim(), punkter.length);
    },
    onSuccess: () => {
      setNyPunkt("");
      if (!ny) onSparat();
    },
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onStang()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{ny ? "Nytt kort" : "Redigera kort"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="kort-titel">Titel</Label>
            <Input id="kort-titel" value={titel} onChange={(e) => setTitel(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kort-besk">Beskrivning</Label>
            <Textarea
              id="kort-besk"
              rows={3}
              value={beskrivning}
              onChange={(e) => setBeskrivning(e.target.value)}
              placeholder="Vad ska göras?"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="kort-deadline">Klar senast</Label>
            <Input
              id="kort-deadline"
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
            />
          </div>

          {enhetId && (
            <div className="space-y-1.5">
              <Label>Ansvarig i teamet</Label>
              <Select value={ansvarig} onValueChange={setAnsvarig}>
                <SelectTrigger>
                  <SelectValue placeholder="Ingen tilldelad" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ingen">Ingen tilldelad</SelectItem>
                  {(team.data ?? []).map((m) => (
                    <SelectItem key={m.user_id} value={m.user_id}>
                      {m.namn ?? m.epost ?? "Okänd"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Uppgiften dyker upp under ”Tilldelat mig” på personens egen do-board.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Prioritet</Label>
            <div className="flex flex-wrap gap-2">
              {PRIORITETER.map((p) => (
                <button
                  key={p.varde}
                  type="button"
                  onClick={() => setPrioritet(p.varde)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition",
                    prioritet === p.varde
                      ? prioStil(p.varde).badge
                      : "border-border bg-card text-muted-foreground hover:bg-accent",
                  )}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {p.etikett}
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Kort med hög prioritet visas överst i kolumnen.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Checklista</Label>
            {ny &&
              lokalaPunkter.map((t, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Checkbox checked={false} disabled />
                  <span className="flex-1 text-sm">{t}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setLokalaPunkter((l) => l.filter((_, j) => j !== i))}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            {punkter.map((p) => (
              <div key={p.id} className="flex items-center gap-2">
                <Checkbox
                  checked={p.klar}
                  onCheckedChange={async (v) => {
                    await sattCheckpunkt(p.id, !!v);
                    onSparat();
                  }}
                />
                <span className={cn("flex-1 text-sm", p.klar && "text-muted-foreground line-through")}>
                  {p.text}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={async () => {
                    await raderaCheckpunkt(p.id);
                    onSparat();
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
            <div className="flex gap-2">
              <Input
                value={nyPunkt}
                onChange={(e) => setNyPunkt(e.target.value)}
                placeholder="Lägg till delmoment…"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && nyPunkt.trim()) {
                    e.preventDefault();
                    laggTillPunkt.mutate();
                  }
                }}
              />
              <Button
                variant="secondary"
                disabled={!nyPunkt.trim()}
                onClick={() => laggTillPunkt.mutate()}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onStang}>
            Avbryt
          </Button>
          <Button onClick={() => spara.mutate()} disabled={spara.isPending || (!!ny && !titel.trim())}>
            {ny ? "Lägg till kort" : "Spara"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Kolumn ─────────────────────────────────────────────────────────────── */

/** Organisationen-paletten: varje kolumn får en egen accent, klar-kolumnen alltid grön. */
const KOLUMN_ACCENTER = [
  "var(--chart-1)",
  "var(--chart-4)",
  "var(--chart-2)",
  "var(--chart-5)",
];

function accentFor(index: number, arKlar: boolean) {
  return arKlar ? "var(--chart-3)" : KOLUMN_ACCENTER[index % KOLUMN_ACCENTER.length];
}

function Kolumn({
  kolumn,
  index,
  kort,
  punkterPerKort,
  userId,
  boardId,
  onDrop,
  onOppna,
  onUppdaterad,
  onDragKort,
  teamNamn,
  klarKolumnId,
  enhetId,
}: {
  kolumn: DoKolumn;
  index: number;
  kort: DoKort[];
  punkterPerKort: Map<string, DoCheckpunkt[]>;
  userId: string;
  boardId: string;
  onDrop: (kortId: string, kolumnId: string) => void;
  onOppna: (k: DoKort) => void;
  onUppdaterad: () => void;
  onDragKort: (id: string) => void;
  teamNamn?: Map<string, string>;
  klarKolumnId?: string;
  enhetId?: string | null;
}) {

  const [over, setOver] = useState(false);
  const [nyttKort, setNyttKort] = useState(false);
  const [byterNamn, setByterNamn] = useState(false);
  const [namn, setNamn] = useState(kolumn.namn);
  const accent = accentFor(index, kolumn.ar_klar);

  return (
    <div
      style={{ "--kol-accent": accent } as React.CSSProperties}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const id = e.dataTransfer.getData("text/plain");
        if (id) onDrop(id, kolumn.id);
      }}
      className={cn(
        "relative flex w-[320px] shrink-0 flex-col gap-3 overflow-hidden rounded-2xl border border-border/60 p-3 pt-4 shadow-sm transition",
        "bg-[linear-gradient(180deg,color-mix(in_oklab,var(--kol-accent)_12%,var(--card))_0%,var(--muted)_45%)]",
        "before:absolute before:inset-x-0 before:top-0 before:h-1 before:bg-[var(--kol-accent)]",
        over && "border-primary ring-2 ring-primary/40",
      )}
    >
      <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/85 px-2.5 py-1.5 shadow-sm backdrop-blur-sm">
        {!byterNamn && (
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ background: "var(--kol-accent)" }}
          />
        )}
        {byterNamn ? (
          <Input
            autoFocus
            value={namn}
            onChange={(e) => setNamn(e.target.value)}
            onBlur={async () => {
              setByterNamn(false);
              if (namn.trim() && namn !== kolumn.namn) {
                await bytKolumnnamn(kolumn.id, namn.trim());
                onUppdaterad();
              }
            }}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            className="h-8"
          />
        ) : (
          <button
            type="button"
            onClick={() => setByterNamn(true)}
            className="flex-1 text-left text-sm font-semibold"
          >
            {kolumn.namn}
          </button>
        )}
        <span
          className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
          style={{
            background: "color-mix(in oklab, var(--kol-accent) 16%, transparent)",
            color: "var(--kol-accent)",
          }}
        >
          {kort.length}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setByterNamn(true)}>
              <Pencil className="mr-2 h-4 w-4" /> Byt namn
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={async () => {
                await sattKlarKolumn(userId, boardId, kolumn.id);
                onUppdaterad();
              }}
            >
              <Check className="mr-2 h-4 w-4" /> Markera som klar-kolumn
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive"
              onClick={async () => {
                await raderaKolumn(kolumn.id);
                onUppdaterad();
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Ta bort kolumn
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex flex-col gap-2">
        {kort.map((k) => (
          <KortVy
            key={k.id}
            kort={k}
            punkter={punkterPerKort.get(k.id) ?? []}
            arKlar={kolumn.ar_klar}
            teamNamn={teamNamn}
            onOppna={() => onOppna(k)}
            onFlytta={() => onDragKort(k.id)}
            onTogglePunkt={async (id, klar) => {
              await sattCheckpunkt(id, klar);
              // Alla bockar i → kortet flyttas automatiskt till klar-kolumnen.
              const punkter = punkterPerKort.get(k.id) ?? [];
              const allaKlara =
                punkter.length > 0 &&
                punkter.every((p) => (p.id === id ? klar : p.klar));
              if (allaKlara && klarKolumnId && kolumn.id !== klarKolumnId) {
                await uppdateraKort(k.id, {
                  kolumn_id: klarKolumnId,
                  klar_at: new Date().toISOString(),
                });
              }
              onUppdaterad();
            }}
            onRadera={async () => {
              await raderaKort(k.id);
              onUppdaterad();
            }}
            onSattPrio={async (p) => {
              await uppdateraKort(k.id, { prioritet: p });
              onUppdaterad();
            }}
          />
        ))}
        {kort.length === 0 && (
          <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
            Släpp ett kort här
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={() => setNyttKort(true)}
        className="group flex items-center gap-3 rounded-xl border border-[color-mix(in_oklab,var(--kol-accent)_35%,transparent)] bg-card/80 px-3 py-2.5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-[var(--kol-accent)] hover:bg-card hover:shadow-md"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_oklab,var(--kol-accent)_15%,transparent)] text-[var(--kol-accent)] transition-all group-hover:rotate-90 group-hover:bg-[var(--kol-accent)] group-hover:text-background">
          <Plus className="h-4 w-4" strokeWidth={2.5} />
        </span>
        <span className="flex flex-col leading-tight">
          <span className="text-sm font-semibold text-foreground">Nytt kort</span>
          <span className="text-[11px] text-muted-foreground">Lägg till en uppgift</span>
        </span>
      </button>
      {nyttKort && (
        <KortDialog
          kort={null}
          ny={{ kolumnId: kolumn.id, sortering: kort.length }}
          punkter={[]}
          userId={userId}
          enhetId={enhetId}
          onStang={() => setNyttKort(false)}
          onSparat={onUppdaterad}
        />
      )}
    </div>
  );
}

/* ── Deltagare i gemensam board ─────────────────────────────────────────── */

function DeltagarVal({
  enhetId,
  helaTeamet,
  valda,
  egenId,
  onChange,
}: {
  enhetId: string;
  helaTeamet: boolean;
  valda: string[];
  egenId: string | null;
  onChange: (helaTeamet: boolean, valda: string[]) => void;
}) {
  const team = useQuery({ queryKey: ["team", enhetId], queryFn: () => fetchTeam(enhetId) });
  const medlemmar = (team.data ?? []).filter((m) => m.user_id !== egenId);
  const valdSet = new Set(valda);
  return (
    <div className="space-y-2">
      <Label>Vilka i teamet ska vara med?</Label>
      <div className="flex gap-2">
        <Button
          type="button"
          size="sm"
          variant={helaTeamet ? "default" : "outline"}
          onClick={() => onChange(true, [])}
        >
          <Users className="mr-1.5 h-4 w-4" /> Hela teamet
        </Button>
        <Button
          type="button"
          size="sm"
          variant={!helaTeamet ? "default" : "outline"}
          onClick={() => onChange(false, valda)}
        >
          Välj personer
        </Button>
      </div>
      {helaTeamet ? (
        <p className="text-xs text-muted-foreground">
          Alla i teamet är med, även de som kommer in i teamet senare.
        </p>
      ) : null}
      {helaTeamet && (
        <div className="rounded-md border border-border/70 p-2">
          <p className="pb-1 text-xs font-semibold text-muted-foreground">
            Med just nu ({(team.data ?? []).length})
          </p>
          {team.isLoading && <p className="text-xs text-muted-foreground">Hämtar teamet…</p>}
          {!team.isLoading && (team.data ?? []).length === 0 && (
            <p className="text-xs text-muted-foreground">Det finns ingen i teamet än.</p>
          )}
          <ul className="max-h-56 space-y-0.5 overflow-y-auto">
            {[...(team.data ?? [])]
              .sort((a, b) => (a.namn ?? a.epost ?? "").localeCompare(b.namn ?? b.epost ?? "", "sv"))
              .map((m) => (
                <li key={m.user_id} className="flex items-center gap-2 py-0.5 text-sm">
                  <Check className="h-3.5 w-3.5 text-primary" />
                  {m.namn ?? m.epost ?? "Okänd"}
                  {m.user_id === egenId && <span className="text-xs text-muted-foreground">(du)</span>}
                </li>
              ))}
          </ul>
        </div>
      )}
      {helaTeamet ? null : (
        <div className="space-y-1 rounded-md border border-border/70 p-2">
          {medlemmar.length === 0 && (
            <p className="text-xs text-muted-foreground">Det finns inga andra i teamet än.</p>
          )}
          {medlemmar.map((m) => (
            <label key={m.user_id} className="flex items-center gap-2 py-1 text-sm">
              <Checkbox
                checked={valdSet.has(m.user_id)}
                onCheckedChange={(c) =>
                  onChange(
                    false,
                    c ? [...valda, m.user_id] : valda.filter((v) => v !== m.user_id),
                  )
                }
              />
              {m.namn ?? m.epost ?? "Okänd"}
            </label>
          ))}
          <p className="pt-1 text-xs text-muted-foreground">
            Du som skapar boarden är alltid med. Nya i teamet läggs till för hand.
          </p>
        </div>
      )}
    </div>
  );
}

function DeltagarDialog({
  board,
  egenId,
  onStang,
  onSparat,
}: {
  board: DoBoardMeta;
  egenId: string | null;
  onStang: () => void;
  onSparat: () => void;
}) {
  const [hela, setHela] = useState(board.hela_teamet);
  const [valda, setValda] = useState<string[]>([]);
  const deltagare = useQuery({
    queryKey: ["do-board-deltagare", board.id],
    queryFn: () => fetchBoardDeltagare(board.id),
  });
  useEffect(() => {
    if (deltagare.data) setValda(deltagare.data);
  }, [deltagare.data]);
  const spara = useMutation({
    mutationFn: () => sattBoardDeltagare(board.id, hela, valda),
    onSuccess: () => {
      toast.success("Deltagarna är sparade.");
      onSparat();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onStang()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Deltagare i {board.namn}</DialogTitle>
        </DialogHeader>
        <DeltagarVal
          enhetId={board.enhet_id!}
          helaTeamet={hela}
          valda={valda}
          egenId={egenId}
          onChange={(h, v) => {
            setHela(h);
            setValda(v);
          }}
        />
        <DialogFooter>
          <Button variant="ghost" onClick={onStang}>
            Avbryt
          </Button>
          <Button disabled={spara.isPending} onClick={() => spara.mutate()}>
            Spara deltagare
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Boarden ────────────────────────────────────────────────────────────── */

export function DoBoard() {
  const [valdBoard, setValdBoard] = useState<string | null>(null);
  const perm = usePermissions();
  const { orgs } = useScope();
  const chefEnheter = useMemo(
    () =>
      orgs
        .filter((o) => perm.chefEnhetIds.has(o.id) && perm.egnaEnhetIds.includes(o.id))
        .sort((a, b) => a.namn.localeCompare(b.namn, "sv")),
    [orgs, perm.chefEnhetIds, perm.egnaEnhetIds],
  );
  const [nyBoardEnhet, setNyBoardEnhet] = useState<string>("personlig");
  const qc = useQueryClient();
  const { userId, boards, favoritId, boardId, kolumner, kort, punkter, laddar, fel, invalidera } =
    useDoBoard(true, valdBoard);
  const [oppetKort, setOppetKort] = useState<string | null>(null);
  const [nyBoardDialog, setNyBoardDialog] = useState(false);
  const [nyBoardNamn, setNyBoardNamn] = useState("");
  const [nyHelaTeamet, setNyHelaTeamet] = useState(true);
  const [nyDeltagare, setNyDeltagare] = useState<string[]>([]);
  const [deltagarDialog, setDeltagarDialog] = useState(false);
  const [valjarOppen, setValjarOppen] = useState(false);
  const [pipenOppen, setPipenOppen] = useState(false);
  const [bytNamnDialog, setBytNamnDialog] = useState(false);
  const [bytNamnVarde, setBytNamnVarde] = useState("");
  const [taBortDialog, setTaBortDialog] = useState(false);
  const [doljKlara, setDoljKlara] = useState(false);
  const [prioFilter, setPrioFilter] = useState<Prioritet | null>(null);
  const [kortsok, setKortsok] = useState({ boardId: "", text: "" });
  const soktext = kortsok.boardId === boardId ? kortsok.text : "";
  const soker = soktext.trim().length > 0;
  const [, setDragId] = useState<string | null>(null);

  const skapaNyBoard = async () => {
    if (!userId) return;
    const namn = nyBoardNamn.trim();
    if (!namn) return;
    const enhetId = nyBoardEnhet === "personlig" ? null : nyBoardEnhet;
    try {
      const id = await skapaBoard(
        userId,
        namn,
        boards.length,
        null,
        enhetId,
        enhetId ? { helaTeamet: nyHelaTeamet, userIds: nyDeltagare } : undefined,
      );
      setValdBoard(id);
    } catch (e) {
      toast.error((e as Error).message);
      return;
    }
    setNyBoardNamn("");
    setNyBoardEnhet("personlig");
    setNyHelaTeamet(true);
    setNyDeltagare([]);
    setNyBoardDialog(false);
    invalidera();
    toast.success(enhetId ? "Gemensam do-board skapad" : "Do-board skapad");
  };

  const aktivBoardForTeam = boards.find((b) => b.id === boardId) ?? null;
  const enhetIdsForBoards = [...new Set(boards.map((b) => b.enhet_id).filter(Boolean))] as string[];
  const enhetNamnQ = useQuery({
    queryKey: ["do-board-enhetsnamn", enhetIdsForBoards.sort().join(",")],
    enabled: enhetIdsForBoards.length > 0,
    queryFn: async () => {
      const { data } = await supabase.from("organisationsenhet").select("id, namn").in("id", enhetIdsForBoards);
      return new Map((data ?? []).map((e) => [e.id, e.namn]));
    },
  });
  const enhetNamn = (id: string | null) => (id ? enhetNamnQ.data?.get(id) : undefined);
  const teamQ = useQuery({
    queryKey: ["do-board-team", aktivBoardForTeam?.enhet_id],
    queryFn: () => fetchTeam(aktivBoardForTeam!.enhet_id!),
    enabled: !!aktivBoardForTeam?.enhet_id,
  });
  const teamNamn = useMemo(
    () => new Map((teamQ.data ?? []).map((m) => [m.user_id, m.namn ?? m.epost ?? "Okänd"])),
    [teamQ.data],
  );

  const tilldelade = useQuery({
    queryKey: ["do-tilldelade", userId],
    queryFn: () => fetchTilldeladeKort(userId!),
    enabled: !!userId,
  });

  const punkterPerKort = useMemo(() => {
    const m = new Map<string, DoCheckpunkt[]>();
    for (const p of punkter) {
      const arr = m.get(p.kort_id) ?? [];
      arr.push(p);
      m.set(p.kort_id, arr);
    }
    return m;
  }, [punkter]);

  if (!userId) return null;
  if (fel)
    return (
      <p className="text-sm text-destructive">
        Kunde inte ladda do-boarden: {fel.message}
      </p>
    );
  if (laddar) return <p className="text-sm text-muted-foreground">Laddar din do-board…</p>;
  if (!boardId)
    return <p className="text-sm text-muted-foreground">Ingen do-board hittades.</p>;

  const synligaKolumner = doljKlara ? kolumner.filter((k) => !k.ar_klar) : kolumner;
  const synligaKolumnIds = new Set(synligaKolumner.map((k) => k.id));
  const filtreradeKort = kort.filter((k) =>
    synligaKolumnIds.has(k.kolumn_id) &&
    (prioFilter === null || k.prioritet === prioFilter) &&
    matcharKortSok(k, punkterPerKort.get(k.id) ?? [], soktext),
  );
  const aktivt = kort.find((k) => k.id === oppetKort) ?? null;
  const aktivBoard = boards.find((b) => b.id === boardId) ?? null;

  const flytta = async (kortId: string, kolumnId: string) => {
    const k = kort.find((x) => x.id === kortId);
    if (!k || k.kolumn_id === kolumnId) return;
    const malKolumn = kolumner.find((c) => c.id === kolumnId);
    await uppdateraKort(kortId, {
      kolumn_id: kolumnId,
      klar_at: malKolumn?.ar_klar ? new Date().toISOString() : null,
    });
    invalidera();
  };

  return (
    <div className="space-y-4">
      {/* Boards – en per arbetsområde */}
      <div className="ml-6 flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
        <span className="block pl-1 text-xs font-semibold text-muted-foreground">Byt do-board</span>
        <Popover open={valjarOppen} onOpenChange={setValjarOppen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="flex min-w-[260px] items-center gap-3 rounded-xl border border-border bg-card px-4 py-2.5 text-left shadow-sm transition-colors hover:border-brand-red/40"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {aktivBoard?.enhet_id ? `Gemensam${enhetNamn(aktivBoard.enhet_id) ? " · " + enhetNamn(aktivBoard.enhet_id) : ""}` : "Personlig"}
                </span>
                <span className="flex items-center gap-1.5 truncate text-sm font-semibold">
                  {aktivBoard?.id === favoritId && <Star className="h-3.5 w-3.5 shrink-0 fill-current text-brand-red" />}
                  {aktivBoard?.namn}
                </span>
              </span>
              <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[300px] p-0">
            <Command>
              <CommandInput placeholder="Sök do-board…" />
              <CommandList>
                <CommandEmpty>Ingen do-board hittades.</CommandEmpty>
                {([
                  { titel: "Personliga", lista: boards.filter((b) => !b.enhet_id) },
                  { titel: "Gemensamma", lista: boards.filter((b) => !!b.enhet_id) },
                ] as const)
                  .filter((g) => g.lista.length > 0)
                  .map((grupp) => (
                    <CommandGroup key={grupp.titel} heading={grupp.titel}>
                      {[...grupp.lista]
                        .sort((a, b) => Number(b.id === favoritId) - Number(a.id === favoritId))
                        .map((b) => (
                          <CommandItem
                            key={b.id}
                            value={`${b.namn} ${enhetNamn(b.enhet_id) ?? ""} ${b.id}`}
                            onSelect={() => {
                              setValdBoard(b.id);
                              setValjarOppen(false);
                            }}
                          >
                            {b.id === favoritId ? (
                              <Star className="mr-2 h-3.5 w-3.5 fill-current text-brand-red" />
                            ) : (
                              <span className="mr-2 w-3.5" />
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="block truncate">{b.namn}</span>
                              {enhetNamn(b.enhet_id) && (
                                <span className="block truncate text-xs text-muted-foreground">{enhetNamn(b.enhet_id)}</span>
                              )}
                            </span>
                            {b.id === boardId && <Check className="h-4 w-4 text-brand-red" />}
                          </CommandItem>
                        ))}
                    </CommandGroup>
                  ))}
                <CommandSeparator />
                <CommandGroup>
                  <CommandItem
                    value="__ny_board__"
                    onSelect={() => {
                      setValjarOppen(false);
                      setNyBoardEnhet("personlig");
                      setNyBoardDialog(true);
                    }}
                  >
                    <Plus className="mr-2 h-4 w-4 text-brand-red" /> Ny do-board
                  </CommandItem>
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        </div>
        <button
          type="button"
          onClick={() => {
            setNyBoardEnhet("personlig");
            setNyBoardDialog(true);
          }}
          className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-brand-red/40 hover:text-brand-red"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-red/10 text-brand-red">
            <Plus className="h-3.5 w-3.5" />
          </span>
          Ny do-board
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 pl-6">
        <Button
          size="sm"
          className="bg-brand-red text-white shadow-sm hover:bg-brand-red/90"
          onClick={async () => {
            await skapaKolumn(userId, boardId, "Ny kolumn", kolumner.length);
            invalidera();
          }}
        >
          <Plus className="mr-1.5 h-4 w-4" /> Ny kolumn
        </Button>

        {aktivBoard && (
          <div className="flex items-center overflow-hidden rounded-md border border-brand-teal/40 bg-brand-teal/10 shadow-sm">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPipenOppen(true)}
              className="flex h-8 items-center gap-1.5 px-3 font-sans text-sm font-semibold text-brand-teal hover:bg-brand-teal/15"
            >
              <ListChecks className="h-4 w-4" /> Öppna Pipen
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Vad är Pipen?"
                  className="flex h-8 items-center border-l border-brand-teal/30 px-2 text-brand-teal hover:bg-brand-teal/15"
                >
                  <Info className="h-4 w-4" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="w-80 space-y-2 text-sm">
                <p className="font-sans font-bold">Vad är Pipen?</p>
                <p className="font-serif text-muted-foreground">
                  {aktivBoard.enhet_id
                    ? "Pipen visar den här boardens kort som en arbetslista. Den passar bra att gå igenom tillsammans på teamets möten."
                    : "Pipen visar dina privata kort som en arbetslista. Uppgifterna är fortfarande privata."}
                </p>
                <p className="font-serif text-muted-foreground">
                  {aktivBoard.enhet_id
                    ? "Här ser ni vem som är ansvarig, när det ska vara klart och vilket mål uppgiften hör till. Ni ser också vad som är nytt, klart eller försenat sedan förra mötet."
                    : "Här kan du arbeta med dina uppgifter, slutdatum, lägen och kommentarer."}
                </p>
                <p className="font-serif text-muted-foreground">
                  Det är samma kort som på boarden. Ändrar ni något i Pipen syns det direkt här.
                </p>
              </PopoverContent>
            </Popover>
          </div>
        )}

        <span className="mx-1 h-5 w-px bg-border" aria-hidden />

        <div className="flex items-center gap-1" role="group" aria-label="Filtrera på prioritet">
          <span className="text-xs text-muted-foreground">Prioritet:</span>
          <Button variant={prioFilter === null ? "secondary" : "ghost"} size="sm" onClick={() => setPrioFilter(null)}>Alla</Button>
          {PRIORITETER.map((p) => (
            <Button key={p.varde} variant={prioFilter === p.varde ? "secondary" : "ghost"} size="sm" onClick={() => setPrioFilter(p.varde)}>
              {p.kort}
            </Button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Sök kort i vald do-board"
            placeholder="Sök kort…"
            value={soktext}
            onChange={(e) => setKortsok({ boardId, text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Escape") setKortsok({ boardId, text: "" });
            }}
            className="h-9 pl-9 pr-9 [&::-webkit-search-cancel-button]:appearance-none"
          />
          {soktext && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Rensa kortsökning"
              title="Rensa sökning"
              onClick={() => setKortsok({ boardId, text: "" })}
              className="absolute right-0.5 top-1/2 h-8 w-8 -translate-y-1/2"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        <Button variant="ghost" size="sm" onClick={() => setDoljKlara((v) => !v)}>
          {doljKlara ? "Visa klarmarkerade" : "Dölj klarmarkerade"}
        </Button>

        {pipenOppen && aktivBoard && (
          <Pipen
            key={aktivBoard.id}
            board={aktivBoard}
            kolumner={kolumner}
            team={teamQ.data ?? []}
            userId={userId}
            arChef={kanHanteraPipen(
              aktivBoard.enhet_id,
              !!aktivBoard.enhet_id && (perm.chefEnhetIds.has(aktivBoard.enhet_id) || perm.isAdmin),
              perm.isImpersonating,
            )}
            onStang={() => setPipenOppen(false)}
            onAndrad={invalidera}
            redigeraKortDialog={({ kortId, onStang, onSparat }) => {
              const k = kort.find((x) => x.id === kortId);
              if (!k) return null;
              return (
                <KortDialog
                  kort={k}
                  punkter={punkterPerKort.get(k.id) ?? []}
                  userId={userId}
                  enhetId={aktivBoard.enhet_id ?? null}
                  onStang={onStang}
                  onSparat={() => {
                    invalidera();
                    onSparat();
                  }}
                />
              );
            }}
            nyttKortDialog={({ kolumnId, sortering, titel, onStang, onSparat }) => (
              <KortDialog
                kort={null}
                ny={{ kolumnId, sortering, titel }}
                punkter={[]}
                userId={userId}
                enhetId={aktivBoard.enhet_id ?? null}
                onStang={onStang}
                onSparat={() => {
                  invalidera();
                  onSparat();
                }}
              />
            )}
          />
        )}


        {aktivBoard?.enhet_id && perm.chefEnhetIds.has(aktivBoard.enhet_id) && (
          <Button variant="ghost" size="sm" onClick={() => setDeltagarDialog(true)}>
            <Users className="mr-1.5 h-4 w-4" /> Deltagare
            <span className="ml-1 text-xs text-muted-foreground">
              {aktivBoard.hela_teamet ? "(hela teamet)" : "(valda personer)"}
            </span>
          </Button>
        )}

        {aktivBoard && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm">
                <MoreHorizontal className="mr-1.5 h-4 w-4" /> Boardinställningar
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem
                onClick={() => {
                  setBytNamnVarde(aktivBoard.namn);
                  setBytNamnDialog(true);
                }}
              >
                <Pencil className="mr-2 h-4 w-4" /> Byt namn
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={async () => {
                  if (aktivBoard.id === favoritId) {
                    await supabase.from("do_board_favorit").delete().eq("user_id", userId!);
                  } else {
                    await supabase
                      .from("do_board_favorit")
                      .upsert({ user_id: userId!, board_id: aktivBoard.id });
                    if (!aktivBoard.enhet_id) await sattStandardBoard(userId, aktivBoard.id);
                  }
                  qc.invalidateQueries({ queryKey: ["do-board-favorit"] });
                  invalidera();
                }}
              >
                <Star className="mr-2 h-4 w-4" />
                {aktivBoard.id === favoritId ? "Ta bort som favorit" : "Gör till min favorit"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive"
                disabled={boards.length <= 1}
                onClick={() => setTaBortDialog(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" /> Ta bort board
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {soker && (
        <p className="pl-6 text-sm text-muted-foreground" role="status">
          {filtreradeKort.length === 0
            ? "Inga kort matchar din sökning med valda filter."
            : `${filtreradeKort.length} kort visas`}
        </p>
      )}

      {!soker && !aktivBoard?.enhet_id && (tilldelade.data ?? []).length > 0 && (
        <div className="ml-6 mb-4 rounded-2xl border border-primary/30 bg-primary/5 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <Users className="h-4 w-4 text-primary" />
            Tilldelat mig i teamet
          </div>
          <ul className="space-y-2">
            {(tilldelade.data ?? []).map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm"
              >
                <span className="font-medium">{t.titel}</span>
                <Badge variant="secondary" className="text-[11px]">
                  {t.board_namn}
                </Badge>
                <Select
                  value={t.kolumn_id}
                  onValueChange={async (v) => {
                    const mal = t.board_kolumner.find((c) => c.id === v);
                    await uppdateraKort(t.id, {
                      kolumn_id: v,
                      klar_at: mal?.ar_klar ? new Date().toISOString() : null,
                    });
                    qc.invalidateQueries({ queryKey: ["do-tilldelade", userId] });
                    invalidera();
                    if (mal?.ar_klar) toast.success("Klar – uppdaterad även på teamets board");
                  }}
                >
                  <SelectTrigger className="h-7 w-36 text-xs" aria-label="Läge">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {t.board_kolumner.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.namn}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {t.prioritet !== 2 && <PrioBadge prioritet={t.prioritet} />}
                <DeadlineBadge datum={t.deadline} />
                <button
                  type="button"
                  className="ml-auto text-xs text-primary hover:underline"
                  onClick={() => {
                    const b = boards.find((x) => x.namn === t.board_namn && x.enhet_id);
                    if (b) setValdBoard(b.id);
                  }}
                >
                  Öppna teamboard →
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="-mx-2 flex gap-4 overflow-x-auto px-2 pb-4 pl-6">
        {synligaKolumner.map((kolumn, i) => (
          <Kolumn
            key={kolumn.id}
            kolumn={kolumn}
            index={i}
            kort={filtreradeKort.filter((k) => k.kolumn_id === kolumn.id)}
            punkterPerKort={punkterPerKort}
            userId={userId}
            boardId={boardId}
            onDrop={flytta}
            onOppna={(k) => setOppetKort(k.id)}
            onUppdaterad={invalidera}
            onDragKort={setDragId}
            teamNamn={teamNamn}
            klarKolumnId={kolumner.find((c) => c.ar_klar)?.id}
            enhetId={aktivBoard?.enhet_id ?? null}
          />
        ))}

      </div>

      {aktivt && (
        <KortDialog
          kort={aktivt}
          punkter={punkterPerKort.get(aktivt.id) ?? []}
          userId={userId}
          enhetId={aktivBoard?.enhet_id ?? null}
          onStang={() => setOppetKort(null)}
          onSparat={invalidera}
        />
      )}

      <Dialog open={nyBoardDialog} onOpenChange={setNyBoardDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Skapa ny do-board</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="ny-board-namn">Namn</Label>
            <Input
              id="ny-board-namn"
              autoFocus
              value={nyBoardNamn}
              onChange={(e) => setNyBoardNamn(e.target.value)}
              placeholder="Exempel: Processarbete"
              onKeyDown={(e) => {
                if (e.key === "Enter" && nyBoardNamn.trim()) {
                  e.preventDefault();
                  void skapaNyBoard();
                }
              }}
            />
          </div>
          {chefEnheter.length > 0 && (
            <div className="space-y-2">
              <Label>Vem ska se boarden?</Label>
              <Select value={nyBoardEnhet} onValueChange={setNyBoardEnhet}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="personlig">Bara jag (personlig)</SelectItem>
                  {chefEnheter.map((o) => (
                    <SelectItem key={o.id} value={o.id}>
                      Gemensam för {o.namn}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {nyBoardEnhet !== "personlig" && (
            <DeltagarVal
              enhetId={nyBoardEnhet}
              helaTeamet={nyHelaTeamet}
              valda={nyDeltagare}
              egenId={userId}
              onChange={(h, v) => {
                setNyHelaTeamet(h);
                setNyDeltagare(v);
              }}
            />
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setNyBoardDialog(false)}>
              Avbryt
            </Button>
            <Button
              className="bg-brand-red text-white shadow-sm hover:bg-brand-red/90"
              disabled={!nyBoardNamn.trim()}
              onClick={() => void skapaNyBoard()}
            >
              Skapa do-board
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {aktivBoard?.enhet_id && deltagarDialog && (
        <DeltagarDialog
          board={aktivBoard}
          egenId={userId}
          onStang={() => setDeltagarDialog(false)}
          onSparat={() => {
            setDeltagarDialog(false);
            invalidera();
          }}
        />
      )}

      <Dialog open={bytNamnDialog} onOpenChange={setBytNamnDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Byt namn på boarden</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="byt-board-namn">Namn</Label>
            <Input
              id="byt-board-namn"
              autoFocus
              value={bytNamnVarde}
              onChange={(e) => setBytNamnVarde(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setBytNamnDialog(false)}>
              Avbryt
            </Button>
            <Button
              disabled={!bytNamnVarde.trim() || !aktivBoard}
              onClick={async () => {
                if (!aktivBoard) return;
                await uppdateraBoard(aktivBoard.id, { namn: bytNamnVarde.trim() });
                setBytNamnDialog(false);
                invalidera();
                toast.success("Namnet uppdaterat");
              }}
            >
              Spara
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={taBortDialog} onOpenChange={setTaBortDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ta bort do-board</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Vill du ta bort ”{aktivBoard?.namn}” med alla kolumner och kort? Detta kan inte ångras.
          </p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTaBortDialog(false)}>
              Avbryt
            </Button>
            <Button
              variant="destructive"
              disabled={!aktivBoard || boards.length <= 1}
              onClick={async () => {
                if (!aktivBoard) return;
                await raderaBoard(aktivBoard.id);
                setValdBoard(null);
                setTaBortDialog(false);
                invalidera();
                toast.success("Do-boarden togs bort");
              }}
            >
              Ta bort
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ── Widget för Hem ─────────────────────────────────────────────────────── */

export function DoBoardWidget() {
  const { kolumner, kort, laddar } = useDoBoard(false);

  const klarKolumnId = kolumner.find((k) => k.ar_klar)?.id;
  const oppna = kort.filter((k) => k.kolumn_id !== klarKolumnId);
  const naramast = [...oppna]
    .sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"))
    .slice(0, 4);
  const klara = kort.length - oppna.length;

  return (
    <Card className="space-y-3 p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">Min do-board</h2>
          <p className="text-xs text-muted-foreground">
            {laddar ? "Laddar…" : `${oppna.length} öppna · ${klara} klara`}
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link to="/do-board">Öppna boarden</Link>
        </Button>
      </div>

      <div className="space-y-2">
        {naramast.map((k) => (
          <Link
            key={k.id}
            to="/do-board"
            className="flex items-center justify-between gap-3 rounded-lg border p-2.5 text-sm transition hover:bg-accent"
          >
            <span className="line-clamp-1">{k.titel}</span>
            <DeadlineBadge datum={k.deadline} />
          </Link>
        ))}
        {!laddar && naramast.length === 0 && (
          <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
            Inget att göra just nu — snyggt jobbat!
          </p>
        )}
      </div>
    </Card>
  );
}
