import { useScope } from "@/lib/scope-context";
import { DelomradenAdmin } from "@/components/delomraden-admin";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { bjudInTeammedlem } from "@/lib/team-invite.functions";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { PageHeader, PageContent } from "@/components/page-header";
import { usePermissions } from "@/hooks/use-permissions";
import {
  fetchOrganisationsenheter,
  fetchProfiler,
  fetchTeam,
  laggTillTeammedlem,
  taBortTeammedlem,
  uppdateraTeammedlem,
  type EnhetRoll,
  type Teammedlem,
} from "@/lib/data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Users, Trash2, UserPlus, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/_authenticated/mitt-team")({
  head: () => ({
    meta: [
      { title: "Mitt team – Rodret" },
      {
        name: "description",
        content:
          "Bjud in medarbetare till din enhet i Rodret och styr vem som får registrera mål och utföra internkontroll.",
      },
      { property: "og:title", content: "Mitt team – Rodret" },
      {
        property: "og:description",
        content: "Hantera din enhets team och behörigheter i Rodret.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MittTeamPage,
});

const ROLL_ETIKETT: Record<EnhetRoll, string> = {
  enhetschef: "Enhetschef",
  vice_chef: "Vice chef",
  medarbetare: "Kan bidra",
  lasare: "Kan läsa",
};

function MittTeamPage() {
  const perm = usePermissions();
  const qc = useQueryClient();
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const profiler = useQuery({ queryKey: ["profiler"], queryFn: fetchProfiler });

  const minaEnheter = useMemo(() => {
    const ids = perm.chefEnhetIds;
    return (orgs.data ?? [])
      .filter((o) => ids.has(o.id))
      .sort((a, b) => a.namn.localeCompare(b.namn, "sv"));
  }, [orgs.data, perm.chefEnhetIds]);

  const [enhetId, setEnhetId] = useState<string | null>(null);
  const { scope } = useScope();
  // När "Vy för" byts ska sidan följa med, inte hålla kvar ett tidigare val.
  const scopeKey = scope.mode === "enhet" ? scope.enhetId : "org";
  const [senasteScope, setSenasteScope] = useState(scopeKey);
  if (senasteScope !== scopeKey) {
    setSenasteScope(scopeKey);
    setEnhetId(null);
  }
  const scopeEnhet = scope.mode === "enhet" && minaEnheter.some((o) => o.id === scope.enhetId) ? scope.enhetId : null;
  const aktivEnhet = enhetId ?? scopeEnhet ?? perm.hemEnhetId ?? minaEnheter[0]?.id ?? null;

  const team = useQuery({
    queryKey: ["team", aktivEnhet],
    queryFn: () => fetchTeam(aktivEnhet!),
    enabled: !!aktivEnhet,
  });

  const [extraMal, setExtraMal] = useState(false);
  const [extraIk, setExtraIk] = useState(false);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["team", aktivEnhet] });
    qc.invalidateQueries({ queryKey: ["behorigheter"] });
  };

  const laggTill = useMutation({
    mutationFn: ({ userId, roll }: { userId: string; roll: EnhetRoll }) =>
      laggTillTeammedlem(aktivEnhet!, userId, roll, roll === "medarbetare" ? { kan_redigera_mal: extraMal, kan_internkontroll: extraIk } : {}),
    onSuccess: () => {
      setExtraMal(false);
      setExtraIk(false);
      toast.success("Medlemmen är tillagd i teamet.");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const uppdatera = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: { roll?: EnhetRoll; kan_redigera_mal?: boolean; kan_internkontroll?: boolean; kan_se_hela_org?: boolean };
    }) => uppdateraTeammedlem(id, patch),
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const taBort = useMutation({
    mutationFn: (id: string) => taBortTeammedlem(id),
    onSuccess: () => {
      toast.success("Medlemmen är borttagen.");
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [sok, setSok] = useState("");
  const [visaNy, setVisaNy] = useState(false);
  const [nyRoll, setNyRoll] = useState<EnhetRoll | null>(null);
  const [valdPerson, setValdPerson] = useState<{ id: string; namn: string | null; epost: string | null } | null>(null);

  const kandidater = useMemo(() => {
    const needle = sok.trim().toLowerCase();
    if (needle.length < 2) return [];
    const finnsRedan = new Set((team.data ?? []).map((t) => t.user_id));
    return (profiler.data ?? [])
      .filter(
        (p) =>
          !finnsRedan.has(p.id) &&
          ((p.namn ?? "").toLowerCase().includes(needle) ||
            (p.epost ?? "").toLowerCase().includes(needle)),
      )
      .slice(0, 6);
  }, [sok, profiler.data, team.data]);

  if (perm.loading) return null;

  if (minaEnheter.length === 0) {
    return (
      <>
        <PageHeader eyebrow="Team" title="Mitt team" description="Hantera din enhets medarbetare." />
        <PageContent>
          <Card>
            <CardContent className="p-8 text-center text-muted-foreground">
              Du är inte registrerad som enhetschef på någon enhet. Kontakta en administratör.
            </CardContent>
          </Card>
        </PageContent>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="Team"
        title="Mitt team"
        description="Lägg till medarbetare på din enhet och bestäm vem som får registrera mål och utföra internkontroll."
      />
      <PageContent>
        {minaEnheter.length > 1 && (
          <div className="mb-4 max-w-sm">
            <Select value={aktivEnhet ?? undefined} onValueChange={setEnhetId}>
              <SelectTrigger className="bg-card">
                <SelectValue placeholder="Välj enhet" />
              </SelectTrigger>
              <SelectContent>
                {minaEnheter.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.namn}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <details className="group mb-4">
          <summary className="cursor-pointer list-none text-sm text-muted-foreground hover:text-foreground">
            <span className="underline-offset-4 group-open:underline">Så fungerar teamet</span>
          </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            {
              nr: "1",
              titel: "Lägg till ditt team",
              text: "Sök fram dina medarbetare och välj vad de får göra.",
            },
            {
              nr: "2",
              titel: "Tilldela aktiviteter",
              text: "Gör medarbetare ansvariga för aktiviteter och uppgifter kopplade till era mål.",
            },
            {
              nr: "3",
              titel: "Jobba på en gemensam do-board",
              text: "Det som tilldelas syns direkt på personens do-board – och på enhetens gemensamma board.",
            },
          ].map((s) => (
            <div key={s.nr} className="rounded-lg border border-border/60 bg-card px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {s.nr}
                </span>
                <span className="text-sm font-semibold">{s.titel}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{s.text}</p>
            </div>
          ))}
        </div>
        </details>

        <Card className="mb-4">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-brand-teal" />
              Lägg till i teamet
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!valdPerson ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    placeholder="Sök namn eller e-post…"
                    value={sok}
                    onChange={(e) => setSok(e.target.value)}
                    className="max-w-sm bg-card"
                  />
                  {!visaNy && (
                    <Button variant="outline" size="sm" onClick={() => setVisaNy(true)}>
                      <UserPlus className="mr-1 h-4 w-4" /> Lägg till ny person
                    </Button>
                  )}
                </div>
                {(visaNy || (sok.trim().length >= 2 && kandidater.length === 0)) && aktivEnhet && (
                  <BjudInNy
                    key={visaNy ? "knapp" : "sok"}
                    enhetId={aktivEnhet}
                    forslag={sok.trim()}
                    onAvbryt={visaNy ? () => setVisaNy(false) : undefined}
                    onKlar={() => {
                      setSok("");
                      setVisaNy(false);
                      invalidate();
                      qc.invalidateQueries({ queryKey: ["profiler"] });
                    }}
                  />
                )}
                <div className="space-y-1">
                  {kandidater.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setValdPerson({ id: p.id, namn: p.namn, epost: p.epost })}
                      className="flex w-full items-center justify-between rounded-md border border-border/70 px-3 py-2 text-left hover:bg-muted/50"
                    >
                      <div>
                        <div className="text-sm font-semibold">{p.namn ?? "Namnlös"}</div>
                        <div className="text-xs text-muted-foreground">{p.epost}</div>
                      </div>
                      <span className="text-xs font-semibold text-primary">Välj</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-3 rounded-md border border-border/70 p-3">
                <div>
                  <div className="text-sm font-semibold">{valdPerson.namn ?? "Namnlös"}</div>
                  <div className="text-xs text-muted-foreground">{valdPerson.epost}</div>
                </div>
                <p className="text-xs font-semibold">Deltagande i enhetens arbete</p>
                <Select value={nyRoll ?? ""} onValueChange={(v) => setNyRoll(v as EnhetRoll)}>
                  <SelectTrigger className="w-56 bg-card" aria-label="Välj deltagande">
                    <span className={nyRoll ? "truncate" : "truncate text-muted-foreground"}>
                      {nyRoll ? ROLL_ETIKETT[nyRoll] : "Välj deltagande"}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="medarbetare" textValue="Kan bidra">
                      <span className="flex flex-col">
                        <span>Kan bidra</span>
                        <span className="text-xs text-muted-foreground">Gemensamma förslag och sammanställningar i Målverkstaden</span>
                      </span>
                    </SelectItem>
                    <SelectItem value="lasare" textValue="Kan läsa">
                      <span className="flex flex-col">
                        <span>Kan läsa</span>
                        <span className="text-xs text-muted-foreground">Läsa enhetens arbete och lämna egna inspel i Målverkstaden</span>
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
                {nyRoll === "medarbetare" && (
                  <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-md bg-muted/40 px-3 py-2">
                    <span className="w-full text-xs font-semibold text-muted-foreground">Extra behörigheter på enheten</span>
                    <label className="flex items-center gap-2 text-xs">
                      <Switch checked={extraMal} onCheckedChange={setExtraMal} />
                      Får registrera och redigera mål och aktiviteter
                    </label>
                    <label className="flex items-center gap-2 text-xs">
                      <Switch checked={extraIk} onCheckedChange={setExtraIk} />
                      Får arbeta med internkontroll på enheten
                    </label>
                  </div>
                )}
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    disabled={laggTill.isPending || !nyRoll}
                    onClick={() =>
                      nyRoll &&
                      laggTill.mutate(
                        { userId: valdPerson.id, roll: nyRoll },
                        { onSuccess: () => { setValdPerson(null); setNyRoll(null); setSok(""); } },
                      )
                    }
                  >
                    Spara i teamet
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setValdPerson(null); setNyRoll(null); }}>
                    Avbryt
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-brand-red" />
              Teamet ({team.data?.length ?? 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="pb-1 text-xs text-muted-foreground">
              Du bestämmer vad varje person får göra – men bara på den här enheten. Andra enheters behörigheter kan du inte ändra.
            </p>
            <div className="space-y-1 pb-3 text-xs text-muted-foreground">
              <p className="font-semibold text-foreground">Deltagande i enhetens arbete</p>
              <p><strong>Kan bidra:</strong> bidra till gemensamma förslag och sammanställningar i Målverkstaden.</p>
              <p><strong>Kan läsa:</strong> läsa enhetens arbete och lämna egna inspel i Målverkstaden.</p>
              <p>Målredigering och internkontroll ingår inte i deltagandevalet – de ges separat nedan.</p>
            </div>
            {(team.data ?? []).map((m) => (
              <TeamRad
                key={m.id}
                medlem={m}
                onToggle={(patch) => uppdatera.mutate({ id: m.id, patch })}
                onTaBort={() => taBort.mutate(m.id)}
              />
            ))}
            {team.data?.length === 0 && (
              <div className="rounded-lg border border-dashed border-border py-8 text-center">
                <Users className="mx-auto mb-2 h-6 w-6 text-muted-foreground/60" />
                <p className="text-sm font-medium">Inga medlemmar ännu</p>
                <p className="text-xs text-muted-foreground">
                  Sök fram din första medarbetare ovan.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
        {aktivEnhet && <DelomradenAdmin enhetId={aktivEnhet} />}
      </PageContent>
    </>
  );
}

function TeamRad({
  medlem,
  onToggle,
  onTaBort,
}: {
  medlem: Teammedlem;
  onToggle: (patch: { roll?: EnhetRoll; kan_redigera_mal?: boolean; kan_internkontroll?: boolean; kan_se_hela_org?: boolean }) => void;
  onTaBort: () => void;
}) {
  const arChef = medlem.roll === "enhetschef" || medlem.roll === "vice_chef";
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border/60 px-4 py-3 transition-colors hover:bg-muted/30">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
        {(medlem.namn ?? "?")
          .split(" ")
          .map((d) => d[0])
          .slice(0, 2)
          .join("")
          .toUpperCase()}
      </div>
      <div className="min-w-40 flex-1">
        <div className="flex items-center gap-2 text-sm font-semibold">
          {medlem.namn ?? "Namnlös"}
          {medlem.huvudansvarig && (
            <Badge variant="secondary" className="gap-1 py-0 text-[10px]">
              <ShieldCheck className="h-3 w-3" />
              Huvudansvarig
            </Badge>
          )}
        </div>
        <div className="text-xs text-muted-foreground">{medlem.epost}</div>
      </div>
      {arChef ? (
        <Badge>{ROLL_ETIKETT[medlem.roll]}</Badge>
      ) : (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">Deltagande i enhetens arbete</p>
        <Select value={medlem.roll} onValueChange={(v) => onToggle({ roll: v as EnhetRoll })}>
          <SelectTrigger className="h-8 w-36 bg-card text-xs" aria-label="Ändra deltagande">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="medarbetare">Kan bidra</SelectItem>
            <SelectItem value="lasare">Kan läsa</SelectItem>
          </SelectContent>
        </Select>
        </div>
      )}

      {arChef ? (
        <span className="text-xs text-muted-foreground">Full behörighet på enheten</span>
      ) : (
        <div className="flex flex-wrap items-center gap-4">
          <p className="w-full text-xs font-semibold text-muted-foreground">Extra behörigheter på enheten</p>
          <label className="flex items-center gap-2 text-xs">
            <Switch
              checked={!!medlem.kan_redigera_mal}
              onCheckedChange={(v) => onToggle({ kan_redigera_mal: v })}
            />
            Får registrera/redigera mål
          </label>
          <label className="flex items-center gap-2 text-xs" title="Ger rätt att registrera risker, hantera kontrollmoment och dokumentera kontroller på enheten. Är inte den Organisationen-gemensamma rollen Internkontrollansvarig. Att väljas som ansvarig för en kontroll ger inte denna behörighet automatiskt.">
            <Switch
              checked={!!medlem.kan_internkontroll}
              onCheckedChange={(v) => onToggle({ kan_internkontroll: v })}
            />
            Får arbeta med internkontroll på enheten
          </label>
          <label className="flex items-center gap-2 text-xs" title="Kan läsa alla enheters mål i hela Organisationen, inte bara den egna enheten.">
            <Switch
              checked={!!medlem.kan_se_hela_org}
              onCheckedChange={(v) => onToggle({ kan_se_hela_org: v })}
            />
            Får se hela Organisationen
          </label>
        </div>
      )}

      {!arChef && (
        <Button variant="ghost" size="sm" onClick={onTaBort} title="Ta bort ur teamet">
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      )}
    </div>
  );
}

function BjudInNy({ enhetId, forslag, onKlar, onAvbryt }: { enhetId: string; forslag: string; onKlar: () => void; onAvbryt?: () => void }) {
  const bjudIn = useServerFn(bjudInTeammedlem);
  const arEpost = forslag.includes("@");
  const [namn, setNamn] = useState(arEpost ? "" : forslag);
  const [epost, setEpost] = useState(arEpost ? forslag : "");
  const [roll, setRoll] = useState<"medarbetare" | "lasare">("medarbetare");
  const m = useMutation({
    mutationFn: () => bjudIn({ data: { epost: epost.trim(), namn: namn.trim(), enhet_id: enhetId, roll } }),
    onSuccess: (r) => {
      toast.success(r.inbjuden ? `${r.namn} finns nu i teamet och kan logga in med sitt Microsoft-konto.` : `${r.namn} är tillagd i teamet.`);
      onKlar();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div className="space-y-2 rounded-md border border-border/70 p-3">
      <p className="text-sm text-muted-foreground">
        {onAvbryt ? "Lägg till en ny person." : "Personen finns inte i Rodret än."} Fyll i namn och Organisationen-e-post, så läggs personen till i teamet. Inget mejl skickas – personen loggar in med sitt Microsoft-konto.
      </p>
      <div className="flex flex-wrap gap-2">
        <Input placeholder="Namn" value={namn} onChange={(e) => setNamn(e.target.value)} className="max-w-xs bg-card" />
        <Input placeholder="E-post" type="email" value={epost} onChange={(e) => setEpost(e.target.value)} className="max-w-xs bg-card" />
        <div className="space-y-1">
          <p className="text-xs font-semibold text-muted-foreground">Deltagande i enhetens arbete</p>
        <Select value={roll} onValueChange={(v) => setRoll(v as "medarbetare" | "lasare")}>
          <SelectTrigger className="w-40 bg-card" aria-label="Välj deltagande för ny person"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="medarbetare">Kan bidra</SelectItem>
            <SelectItem value="lasare">Kan läsa</SelectItem>
          </SelectContent>
        </Select>
        </div>
        <Button disabled={!namn.trim() || !/^\S+@\S+\.\S+$/.test(epost.trim()) || m.isPending} onClick={() => m.mutate()}>
          {m.isPending ? "Lägger till…" : "Lägg till"}
        </Button>
        {onAvbryt && (
          <Button variant="ghost" onClick={onAvbryt}>Avbryt</Button>
        )}
      </div>
    </div>
  );
}
