import { rikTextTillPlain } from "@/lib/rik-text";
import { EnhetTreeSelect } from "@/components/enhet-tree-select";
import { sorteraHierarkiskt } from "@/lib/org-tree";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  fetchAffarsplanGrupp,
  fetchAllaBehorigheter,
  fetchAllaRoller,
  fetchOrganisationsenheter,
  fetchProfiler,
  addAffarsplanMedlem,
  removeAffarsplanMedlem,
  type Organisationsenhet,
  type EnhetRoll,
  type SystemRoll,
} from "@/lib/data";
import { inviteUser, setSystemRoll, raderaAnvandare } from "@/lib/anvandare.functions";
import { useAuth } from "@/hooks/use-auth";
import { TestanvandareCard } from "@/components/administration/testanvandare-card";
import { VisaSomKnapp } from "@/components/administration/visa-som-knapp";
import { AndraNamn } from "@/components/administration/andra-namn";
import { usePermissions } from "@/hooks/use-permissions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, X, ShieldCheck, Mail, UserPlus, Users, Info, Search, ChevronRight, AlertTriangle, Crown, Trash2 } from "lucide-react";

/* ── Roll-konfiguration ─────────────────────────────────────────────────── */

type SystemRollDef = {
  key: SystemRoll | "affarsplan";
  label: string;
  beskrivning: string;
  badgeClass: string;
};

const SYSTEM_ROLLER: SystemRollDef[] = [
  { key: "admin", label: "Admin", beskrivning: "Full teknisk åtkomst till alla moduler och inställningar.", badgeClass: "bg-brand-red text-white" },
  { key: "affarsplan", label: "Målgranskare", beskrivning: "Granskar och godkänner verksamhetsmål (fyra-ögon-principen).", badgeClass: "bg-amber-500 text-white" },
  { key: "controller", label: "Controller", beskrivning: "Läser hela Organisationen för uppföljning, ekonomi och rapporter. Kan skicka påminnelser.", badgeClass: "bg-sky-600 text-white" },
  { key: "ledning", label: "Ledning", beskrivning: "Läsåtkomst till hela Organisationen – för VD, styrelse och ledningsgrupp.", badgeClass: "bg-slate-700 text-white" },
  { key: "internkontroll_ansvarig", label: "Internkontrollansvarig", beskrivning: "Äger risker, kontrollmoment och uppföljning av internkontroll.", badgeClass: "bg-violet-600 text-white" },
  { key: "hallbarhet_ansvarig", label: "Hållbarhetsansvarig", beskrivning: "Hanterar hållbarhetsområden, nyckeltal och mätvärden.", badgeClass: "bg-emerald-600 text-white" },
];

const ENHET_ROLLER: { value: EnhetRoll; label: string; kort: string }[] = [
  { value: "enhetschef", label: "Enhetschef", kort: "Kan skapa mål, kommentera och skicka in perioden." },
  { value: "vice_chef", label: "Vice chef", kort: "Samma behörighet som enhetschefen." },
  { value: "medarbetare", label: "Medarbetare", kort: "Kan uppdatera mätvärden och kommentera – kan ej skicka in." },
  { value: "lasare", label: "Läsare", kort: "Endast läsbehörighet på enhetens data." },
];

/* ── Root ───────────────────────────────────────────────────────────────── */

export function AnvandareSection() {
  const perm = usePermissions();
  const qc = useQueryClient();
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const beh = useQuery({ queryKey: ["behorigheter-alla"], queryFn: fetchAllaBehorigheter });
  const roller = useQuery({ queryKey: ["roller"], queryFn: fetchAllaRoller });
  const grupp = useQuery({ queryKey: ["affarsplan-grupp"], queryFn: fetchAffarsplanGrupp });

  const orgById = useMemo(
    () => new Map((orgs.data ?? []).map((o) => [o.id, o])),
    [orgs.data],
  );

  const removeBeh = async (id: string) => {
    const { error } = await supabase.from("enhet_behorighet").delete().eq("id", id);
    if (error) return toast.error("Kunde inte ta bort", { description: error.message });
    toast.success("Behörighet borttagen");
    qc.invalidateQueries({ queryKey: ["behorigheter-alla"] });
  };

  const rollerByUser = useMemo(() => {
    const map = new Map<string, Set<SystemRoll>>();
    for (const r of roller.data ?? []) {
      if (!map.has(r.user_id)) map.set(r.user_id, new Set());
      map.get(r.user_id)!.add(r.role);
    }
    return map;
  }, [roller.data]);

  const gruppIds = useMemo(
    () => new Set((grupp.data ?? []).map((g) => g.user_id)),
    [grupp.data],
  );

  const [sok, setSok] = useState("");
  const [filter, setFilter] = useState<"alla" | "chefer" | "utan" | "system" | "flerachefer">("alla");
  const [oppen, setOppen] = useState<Set<string>>(new Set());

  const toggleRad = (id: string) =>
    setOppen((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const behByUser = useMemo(() => {
    const map = new Map<string, typeof beh.data>();
    for (const b of beh.data ?? []) {
      if (!map.has(b.user_id)) map.set(b.user_id, []);
      map.get(b.user_id)!.push(b);
    }
    return map;
  }, [beh.data]);

  /** enhet_id → antal enhetschefer på enheten. */
  const chefsAntalPerEnhet = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of beh.data ?? []) {
      if (b.roll !== "enhetschef") continue;
      map.set(b.enhet_id, (map.get(b.enhet_id) ?? 0) + 1);
    }
    return map;
  }, [beh.data]);

  const enheterMedFleraChefer = useMemo(
    () => new Set([...chefsAntalPerEnhet].filter(([, n]) => n > 1).map(([id]) => id)),
    [chefsAntalPerEnhet],
  );

  /** Sätter en behörighet som huvudansvarig och nollställer övriga på enheten. */
  const setHuvudansvarig = async (behId: string, enhetId: string) => {
    const { error: rensa } = await supabase
      .from("enhet_behorighet")
      .update({ huvudansvarig: false })
      .eq("enhet_id", enhetId)
      .eq("huvudansvarig", true);
    if (rensa) return toast.error("Kunde inte uppdatera", { description: rensa.message });
    const { error } = await supabase
      .from("enhet_behorighet")
      .update({ huvudansvarig: true })
      .eq("id", behId);
    if (error) return toast.error("Kunde inte uppdatera", { description: error.message });
    toast.success("Huvudansvarig chef uppdaterad");
    qc.invalidateQueries({ queryKey: ["behorigheter-alla"] });
  };

  const lista = useMemo(() => {
    const q = sok.trim().toLowerCase();
    return (profiler.data ?? [])
      .filter((p) => {
        const mina = behByUser.get(p.id) ?? [];
        const roller = rollerByUser.get(p.id) ?? new Set<SystemRoll>();
        if (filter === "utan" && (mina.length > 0 || roller.size > 0 || gruppIds.has(p.id))) return false;
        if (filter === "chefer" && !mina.some((m) => m.roll === "enhetschef" || m.roll === "vice_chef")) return false;
        if (filter === "system" && roller.size === 0 && !gruppIds.has(p.id)) return false;
        if (
          filter === "flerachefer" &&
          !mina.some((m) => m.roll === "enhetschef" && enheterMedFleraChefer.has(m.enhet_id))
        )
          return false;
        if (!q) return true;
        const enhetsNamn = mina
          .map((m) => orgById.get(m.enhet_id)?.namn ?? "")
          .join(" ");
        return `${p.namn ?? ""} ${p.epost ?? ""} ${enhetsNamn}`.toLowerCase().includes(q);
      })
      .sort((a, b) => (a.namn ?? a.epost ?? "").localeCompare(b.namn ?? b.epost ?? "", "sv"));
  }, [profiler.data, behByUser, rollerByUser, gruppIds, orgById, sok, filter, enheterMedFleraChefer]);

  const utanBehorighet = (profiler.data ?? []).filter(
    (p) =>
      (behByUser.get(p.id) ?? []).length === 0 &&
      (rollerByUser.get(p.id)?.size ?? 0) === 0 &&
      !gruppIds.has(p.id),
  ).length;

  return (
    <div className="space-y-6">
      <InviteCard />
      {perm.isAdmin && <TestanvandareCard />}
      <RollLegend />
      <Card className="border-border/70">
        <CardHeader className="space-y-3 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-brand-red" />
              <CardTitle className="text-lg">Användare & behörigheter</CardTitle>
            </div>
            <span className="text-xs text-muted-foreground">
              {lista.length} av {profiler.data?.length ?? 0} visas
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={sok}
                onChange={(e) => setSok(e.target.value)}
                placeholder="Sök namn, e-post eller enhet…"
                className="h-8 pl-8 text-sm"
              />
            </div>
            {([
              { key: "alla", label: "Alla" },
              { key: "chefer", label: "Chefer" },
              { key: "system", label: "Med systemroll" },
              { key: "utan", label: `Utan behörighet${utanBehorighet ? ` (${utanBehorighet})` : ""}` },
              {
                key: "flerachefer",
                label: `Enheter med flera chefer${enheterMedFleraChefer.size ? ` (${enheterMedFleraChefer.size})` : ""}`,
              },
            ] as const).map((f) => (
              <Button
                key={f.key}
                size="sm"
                variant={filter === f.key ? "default" : "outline"}
                className="h-8 text-xs"
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-border border-t border-border">
            {lista.length === 0 && (
              <p className="px-4 py-6 font-serif text-sm text-muted-foreground">
                Ingen användare matchar filtret.
              </p>
            )}
            {lista.map((p) => {
              const mina = behByUser.get(p.id) ?? [];
              const userRoller = rollerByUser.get(p.id) ?? new Set<SystemRoll>();
              const isAdmin = userRoller.has("admin");
              const iGrupp = gruppIds.has(p.id);
              const expanderad = oppen.has(p.id);
              const aktivaRollDefs = SYSTEM_ROLLER.filter((r) =>
                r.key === "affarsplan" ? iGrupp : userRoller.has(r.key),
              );
              return (
                <div key={p.id} className="bg-card">
                  {/* Kompakt rad */}
                  <div className="flex items-center gap-3 px-3 py-2 hover:bg-muted/40">
                    <button
                      onClick={() => toggleRad(p.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      aria-expanded={expanderad}
                    >
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanderad ? "rotate-90" : ""}`}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-sm font-semibold">
                            {p.namn ?? p.epost}
                          </span>
                          {p.id === perm.userId && (
                            <Badge variant="outline" className="h-4 px-1 text-[10px]">Du</Badge>
                          )}
                          {aktivaRollDefs.map((r) => (
                            <Badge key={r.key} className={`${r.badgeClass} h-4 px-1.5 text-[10px]`}>
                              {r.label}
                            </Badge>
                          ))}
                          {mina.some((m) => m.roll === "enhetschef" && enheterMedFleraChefer.has(m.enhet_id)) && (
                            <span
                              className="flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700"
                              title="Delar enhet med en annan chef"
                            >
                              <AlertTriangle className="h-3 w-3" /> Delad enhet
                            </span>
                          )}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {p.epost}
                        </span>
                      </span>
                      {(() => {
                        const rank = (r: string) => (r === "enhetschef" ? 0 : r === "vice_chef" ? 1 : r === "medarbetare" ? 2 : 3);
                        const etikett = (r: string) =>
                          r === "enhetschef" ? "Enhetschef" : r === "vice_chef" ? "Vice chef" : r === "medarbetare" ? "Redigerare" : "Läsare";
                        const hogsta = [...mina].sort((a, b) => rank(a.roll) - rank(b.roll))[0];
                        const plats =
                          mina.length === 0
                            ? isAdmin ? "Full åtkomst" : "Inga enheter"
                            : mina.length === 1
                              ? orgById.get(mina[0].enhet_id)?.namn ?? "1 enhet"
                              : `${mina.length} enheter`;
                        const chef = hogsta && rank(hogsta.roll) <= 1;
                        return (
                          <span className="hidden w-56 shrink-0 truncate text-left text-xs text-muted-foreground sm:block">
                            {hogsta && (
                              <span className={chef ? "font-semibold text-foreground" : ""}>
                                {etikett(hogsta.roll)} ·{" "}
                              </span>
                            )}
                            {plats}
                          </span>
                        );
                      })()}
                    </button>
                    <div className="flex shrink-0 items-center justify-end gap-1">
                      {perm.isAdmin && <AndraNamn userId={p.id} namn={p.namn ?? null} epost={p.epost ?? null} />}
                      <div className="w-24 flex justify-end">
                        <VisaSomKnapp userId={p.id} namn={p.namn ?? null} epost={p.epost ?? null} />
                      </div>
                      <RollHanterare
                        userId={p.id}
                        currentUserId={perm.userId ?? null}
                        aktivaRoller={userRoller}
                        iGrupp={iGrupp}
                        onDone={() => {
                          qc.invalidateQueries({ queryKey: ["roller"] });
                          qc.invalidateQueries({ queryKey: ["affarsplan-grupp"] });
                        }}
                      />
                    </div>
                  </div>

                  {/* Expanderad detalj */}
                  {expanderad && (
                    <div className="border-t border-border/60 bg-muted/20 px-4 py-3 pl-10">
                      <TaBortAnvandare userId={p.id} namn={p.namn || p.epost || "personen"} />
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Enhetsbehörigheter
                        </span>
                        <BehorighetAdd
                          userId={p.id}
                          existing={new Set(mina.map((m) => m.enhet_id))}
                          orgs={orgs.data ?? []}
                          chefsAntalPerEnhet={chefsAntalPerEnhet}
                          onDone={() => qc.invalidateQueries({ queryKey: ["behorigheter-alla"] })}
                        />
                      </div>
                      {mina.length === 0 ? (
                        <p className="font-serif text-xs text-muted-foreground">
                          Inga enhetsbehörigheter{isAdmin && " (admin har full åtkomst ändå)"}.
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {mina.map((m) => {
                            const org = orgById.get(m.enhet_id);
                            const arChef = m.roll === "enhetschef";
                            const delad = arChef && enheterMedFleraChefer.has(m.enhet_id);
                            return (
                              <div
                                key={m.id}
                                className="flex items-center gap-1.5 rounded-md border border-border bg-card py-1 pl-2 pr-1"
                              >
                                <ShieldCheck className="h-3 w-3 text-brand-red" />
                                <span className="text-xs font-medium">{org?.namn ?? "Okänd enhet"}</span>
                                {arChef && m.huvudansvarig && (
                                  <Badge className="h-4 gap-1 bg-brand-teal px-1.5 text-[10px] text-white">
                                    <Crown className="h-2.5 w-2.5" /> Huvudansvarig
                                  </Badge>
                                )}
                                {arChef && !m.huvudansvarig && delad && (
                                  <button
                                    onClick={() => setHuvudansvarig(m.id, m.enhet_id)}
                                    title="Gör till huvudansvarig chef för enheten"
                                    className="flex h-4 items-center gap-1 rounded border border-border px-1.5 text-[10px] font-medium text-muted-foreground hover:text-brand-teal"
                                  >
                                    <Crown className="h-2.5 w-2.5" /> Vice
                                  </button>
                                )}
                                <EnhetRollDropdown
                                  behId={m.id}
                                  current={m.roll}
                                  onDone={() => qc.invalidateQueries({ queryKey: ["behorigheter-alla"] })}
                                />
                                <button
                                  onClick={() => removeBeh(m.id)}
                                  className="rounded p-0.5 hover:bg-muted"
                                  title="Ta bort"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}


/* ── Roll-legend ────────────────────────────────────────────────────────── */

function RollLegend() {
  return (
    <Card className="overflow-hidden border-border/70 bg-card shadow-sm">
      <CardHeader className="border-b border-border bg-gradient-to-r from-brand-teal/10 via-card to-card pb-3">
        <div className="flex items-center gap-2.5">
          <span className="h-5 w-1.5 rounded-full bg-brand-teal" />
          <Info className="h-4 w-4 text-brand-teal" />
          <CardTitle className="text-lg font-extrabold tracking-tight">Behörighetsmodell</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-5">
        <div>
          <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Systemroller
          </div>
          <ul className="space-y-1.5">
            {SYSTEM_ROLLER.map((r) => (
              <li key={r.key} className="flex items-start gap-2 text-sm">
                <Badge className={`${r.badgeClass} text-xs shrink-0 mt-0.5`}>{r.label}</Badge>
                <span className="font-serif text-muted-foreground">{rikTextTillPlain(r.beskrivning)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Nivå per enhet
          </div>
          <ul className="space-y-1.5">
            {ENHET_ROLLER.map((r) => (
              <li key={r.value} className="flex items-start gap-2 text-sm">
                <Badge variant="outline" className="text-xs shrink-0 mt-0.5">{r.label}</Badge>
                <span className="font-serif text-muted-foreground">{r.kort}</span>
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

/* ── Bjud in ────────────────────────────────────────────────────────────── */

function InviteCard() {
  const [open, setOpen] = useState(false);
  const [epost, setEpost] = useState("");
  const [namn, setNamn] = useState("");
  const [busy, setBusy] = useState(false);
  const inviteFn = useServerFn(inviteUser);
  const qc = useQueryClient();

  const send = async () => {
    if (!epost.trim() || !namn.trim()) {
      toast.error("Fyll i namn och e-post");
      return;
    }
    setBusy(true);
    try {
      const r = await inviteFn({ data: { epost: epost.trim(), namn: namn.trim() } });
      toast.success(r.fanns ? "Personen finns redan i Rodret" : "Användaren är tillagd", {
        description: `${namn.trim()} kan logga in med sitt Microsoft-konto. Ge behörighet i listan nedan.`,
      });
      setEpost(""); setNamn(""); setOpen(false);
      qc.invalidateQueries({ queryKey: ["profiler"] });
    } catch (e) {
      toast.error("Kunde inte skicka inbjudan", {
        description: e instanceof Error ? e.message : "Försök igen om en stund",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="border-border/70">
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-brand-red" />
          <CardTitle className="text-lg">Bjud in ny användare</CardTitle>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <UserPlus className="mr-1.5 h-4 w-4" /> Lägg till användare
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Lägg till användare</DialogTitle>
              <DialogDescription>
                Inget mejl skickas. Personen loggar in med sitt Microsoft-konto på samma Organisationen-adress.
                Ge behörigheter i listan efter att kontot skapats.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Namn</Label>
                <Input value={namn} onChange={(e) => setNamn(e.target.value)} placeholder="Anna Andersson" />
              </div>
              <div>
                <Label>E-post</Label>
                <Input value={epost} onChange={(e) => setEpost(e.target.value)} placeholder="person-c63a05ba@example.invalid" />
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Avbryt</Button>
              <Button onClick={send} disabled={busy}>
                {busy ? "Lägger till…" : "Lägg till"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent>
        <p className="font-serif text-sm text-muted-foreground">
          Lägg till personer som inte hör till ett team, till exempel verksamhetsstrateger.
          Inget mejl skickas – personen loggar in med sitt Microsoft-konto. Ge sedan systemroll
          eller enhetsbehörighet i listan.
        </p>
      </CardContent>
    </Card>
  );
}

/* ── Roll-hanterare per användare ───────────────────────────────────────── */

function RollHanterare({
  userId, currentUserId, aktivaRoller, iGrupp, onDone,
}: {
  userId: string;
  currentUserId: string | null;
  aktivaRoller: Set<SystemRoll>;
  iGrupp: boolean;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const setRoll = useServerFn(setSystemRoll);

  const toggle = async (def: SystemRollDef, checked: boolean) => {
    setBusy(true);
    try {
      if (def.key === "affarsplan") {
        if (checked) {
          if (!currentUserId) throw new Error("Ej inloggad");
          await addAffarsplanMedlem(userId, currentUserId);
        } else {
          await removeAffarsplanMedlem(userId);
        }
      } else {
        await setRoll({ data: { user_id: userId, role: def.key, enabled: checked } });
      }
      toast.success(checked ? `${def.label} tilldelad` : `${def.label} borttagen`);
      onDone();
    } catch (e) {
      toast.error("Kunde inte ändra roll", {
        description: e instanceof Error ? e.message : "Försök igen",
      });
    } finally {
      setBusy(false);
    }
  };

  const antalAktiva = SYSTEM_ROLLER.filter((r) =>
    r.key === "affarsplan" ? iGrupp : aktivaRoller.has(r.key),
  ).length;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" className="w-24 justify-start text-muted-foreground hover:text-foreground">
          <ShieldCheck className="mr-1.5 h-3.5 w-3.5" />
          Roller {antalAktiva > 0 && <span className="ml-1 text-xs">({antalAktiva})</span>}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Systemroller</DialogTitle>
          <DialogDescription>
            Systemroller ger åtkomst till specifika funktioner oavsett enhet.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {SYSTEM_ROLLER.map((r) => {
            const aktiv = r.key === "affarsplan" ? iGrupp : aktivaRoller.has(r.key);
            const selfAdmin = r.key === "admin" && userId === currentUserId;
            return (
              <div key={r.key} className="flex items-start justify-between gap-3 rounded-md border border-border p-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <Badge className={`${r.badgeClass} text-xs`}>{r.label}</Badge>
                  </div>
                  <p className="mt-1 font-serif text-xs text-muted-foreground">{rikTextTillPlain(r.beskrivning)}</p>
                </div>
                <Switch
                  checked={aktiv}
                  disabled={busy || selfAdmin}
                  onCheckedChange={(checked) => toggle(r, checked)}
                />
              </div>
            );
          })}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Stäng</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Enhetsroll-dropdown ────────────────────────────────────────────────── */

function EnhetRollDropdown({
  behId, current, onDone,
}: { behId: string; current: EnhetRoll; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const change = async (roll: EnhetRoll) => {
    if (roll === current) return;
    setBusy(true);
    const { error } = await supabase
      .from("enhet_behorighet")
      .update({ roll })
      .eq("id", behId);
    setBusy(false);
    if (error) return toast.error("Kunde inte uppdatera", { description: error.message });
    toast.success("Nivå ändrad");
    onDone();
  };
  return (
    <Select value={current} onValueChange={(v) => change(v as EnhetRoll)} disabled={busy}>
      <SelectTrigger className="h-6 border-0 bg-transparent px-1.5 text-xs font-medium">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ENHET_ROLLER.map((r) => (
          <SelectItem key={r.value} value={r.value} className="text-xs">
            {r.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/* ── Lägg till enhetsbehörighet ─────────────────────────────────────────── */

function BehorighetAdd({
  userId, existing, orgs, chefsAntalPerEnhet, onDone,
}: {
  userId: string;
  existing: Set<string>;
  orgs: Organisationsenhet[];
  chefsAntalPerEnhet: Map<string, number>;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [enhetId, setEnhetId] = useState<string>("");
  const [roll, setRoll] = useState<EnhetRoll>("enhetschef");
  const [somHuvud, setSomHuvud] = useState(false);
  const [busy, setBusy] = useState(false);
  const available = sorteraHierarkiskt(orgs.filter((o) => !existing.has(o.id)));
  const befintligaChefer = enhetId ? chefsAntalPerEnhet.get(enhetId) ?? 0 : 0;
  const varning = roll === "enhetschef" && befintligaChefer > 0;

  const add = async () => {
    if (!enhetId) return;
    setBusy(true);
    const blirHuvud = roll === "enhetschef" && (befintligaChefer === 0 || somHuvud);
    if (blirHuvud && befintligaChefer > 0) {
      const { error: rensa } = await supabase
        .from("enhet_behorighet")
        .update({ huvudansvarig: false })
        .eq("enhet_id", enhetId)
        .eq("huvudansvarig", true);
      if (rensa) {
        setBusy(false);
        return toast.error("Kunde inte uppdatera huvudansvarig", { description: rensa.message });
      }
    }
    const { error } = await supabase
      .from("enhet_behorighet")
      .insert({ user_id: userId, enhet_id: enhetId, roll, huvudansvarig: blirHuvud });
    setBusy(false);
    if (error) return toast.error("Kunde inte lägga till", { description: error.message });
    toast.success(
      blirHuvud && befintligaChefer > 0 ? "Tillagd som huvudansvarig chef" : "Behörighet tillagd",
    );
    setEnhetId("");
    setRoll("enhetschef");
    setSomHuvud(false);
    setOpen(false);
    onDone();
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Plus className="mr-1 h-4 w-4" /> Enhet
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Lägg till enhetsbehörighet</DialogTitle>
          <DialogDescription>
            Ger behörighet till enheten och alla underenheter i trädet.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label className="text-xs">Enhet</Label>
            <EnhetTreeSelect enheter={available} value={enhetId} onChange={setEnhetId} />

          </div>
          <div>
            <Label className="text-xs">Nivå</Label>
            <Select value={roll} onValueChange={(v) => setRoll(v as EnhetRoll)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {ENHET_ROLLER.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    <div>
                      <div className="font-medium">{r.label}</div>
                      <div className="text-xs text-muted-foreground">{r.kort}</div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {varning && (
            <div className="space-y-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <p className="font-serif text-xs text-amber-800">
                  Enheten har redan {befintligaChefer === 1 ? "en enhetschef" : `${befintligaChefer} enhetschefer`}.
                  Personen läggs till som <strong>vice chef</strong> (medansvarig) om du inte gör hen huvudansvarig.
                  Huvudansvarig är den som räknas som ansvarig i rapporter och påminnelser.
                </p>
              </div>
              <label className="flex items-center gap-2 pl-6 text-xs font-medium">
                <Switch checked={somHuvud} onCheckedChange={setSomHuvud} />
                Gör till huvudansvarig chef (tidigare huvudansvarig blir vice)
              </label>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Avbryt</Button>
          <Button onClick={add} disabled={busy || !enhetId}>
            {busy ? "Sparar…" : "Lägg till"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function TaBortAnvandare({ userId, namn }: { userId: string; namn: string }) {
  const qc = useQueryClient();
  const radera = useServerFn(raderaAnvandare);
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  if (user?.id === userId) return null;
  const klick = async () => {
    if (!window.confirm(`Ta bort ${namn} från Rodret? Kontot och alla behörigheter tas bort. Mål, kommentarer och historik finns kvar. Det går inte att ångra.`)) return;
    setBusy(true);
    try {
      await radera({ data: { user_id: userId } });
      toast.success("Användaren är borttagen", { description: `${namn} har inte längre tillgång till Rodret.` });
      qc.invalidateQueries();
    } catch (e) {
      toast.error("Det gick inte att ta bort", { description: e instanceof Error ? e.message : "Försök igen" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mb-3 flex justify-end">
      <Button size="sm" variant="ghost" disabled={busy} onClick={klick} className="h-7 text-xs text-destructive hover:text-destructive">
        <Trash2 className="mr-1 h-3.5 w-3.5" /> {busy ? "Tar bort…" : "Ta bort användare"}
      </Button>
    </div>
  );
}
