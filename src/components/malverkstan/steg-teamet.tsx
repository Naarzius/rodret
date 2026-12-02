import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AnsvarigPicker } from "@/components/ansvarig-picker";
import { StegIntro } from "@/components/malverkstan/steg-intro";
import { TeamBord } from "@/components/malverkstan/team-bord";
import { fetchTeam } from "@/lib/data";
import {
  fetchDeltagare,
  laggTillDeltagare,
  taBortDeltagare,
  uppdateraDeltagare,
} from "@/lib/malverkstan";
import { ChevronDown, Trash2, UserPlus, Users } from "lucide-react";

const ROLL_LABEL: Record<string, string> = {
  enhetschef: "Enhetschef",
  vice_chef: "Vice chef",
  medarbetare: "Medarbetare",
  lasare: "Läsare",
};

/** Roller som finns inom Organisationen, används när du lägger till en deltagare. */
const ORG_ROLLER = [
  "Vd",
  "Affärsområdeschef",
  "Verksamhetschef",
  "Enhetschef",
  "Gruppledare",
  "Verksamhetsstrateg",
  "Controller",
  "Ekonom",
  "Projektledare",
  "Förvaltare",
  "Uthyrare",
  "Bovärd",
  "Fastighetsskötare",
  "Fastighetstekniker",
  "Underhållsingenjör",
  "Byggprojektledare",
  "Kommunikatör",
  "HR-specialist",
  "IT-specialist",
  "Upphandlare",
  "Hållbarhetsstrateg",
  "Bosocial utvecklare",
  "Administratör",
  "Medarbetare",
];

export function StegTeamet({
  sessionId,
  enhetId,
  enhetNamn,
  kanRedigera,
}: {
  sessionId: string;
  enhetId: string;
  enhetNamn: string;
  kanRedigera: boolean;
}) {
  const qc = useQueryClient();
  const team = useQuery({ queryKey: ["team", enhetId], queryFn: () => fetchTeam(enhetId) });
  const deltagare = useQuery({
    queryKey: ["malverkstan-deltagare", sessionId],
    queryFn: () => fetchDeltagare(sessionId),
  });

  const [namn, setNamn] = useState("");
  const [roll, setRoll] = useState("");
  const [annanRoll, setAnnanRoll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [visaTeam, setVisaTeam] = useState(true);
  const [visaLaggTill, setVisaLaggTill] = useState(false);

  const rader = deltagare.data ?? [];
  const forUser = (userId: string) => rader.find((d) => d.user_id === userId);
  const antal = rader.filter((d) => d.narvarande).length;

  const uppdatera = () =>
    qc.invalidateQueries({ queryKey: ["malverkstan-deltagare", sessionId] });

  const vaxlaTeammedlem = async (userId: string, medlemNamn: string, medlemRoll: string) => {
    const rad = forUser(userId);
    try {
      if (rad) {
        await uppdateraDeltagare(rad.id, { narvarande: !rad.narvarande });
      } else {
        await laggTillDeltagare({
          session_id: sessionId,
          user_id: userId,
          namn: medlemNamn,
          roll: ROLL_LABEL[medlemRoll] ?? medlemRoll,
        });
      }
      await uppdatera();
    } catch (e) {
      toast.error("Kunde inte spara deltagaren", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  const laggTill = async () => {
    if (!namn.trim()) return toast.error("Skriv namnet på personen");
    setBusy(true);
    try {
      await laggTillDeltagare({
        session_id: sessionId,
        user_id: null,
        namn: namn.trim(),
        roll: roll.trim() || null,
      });
      setNamn("");
      setRoll("");
      setAnnanRoll(false);
      await uppdatera();
    } catch (e) {
      toast.error("Kunde inte lägga till deltagaren", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  };

  const utanKonto = rader.filter((d) => !d.user_id);

  return (
    <div>
      <StegIntro steg={0} />

      <div className="mb-4 flex items-center gap-2 rounded-lg bg-muted/50 px-4 py-3">
        <Users className="h-4 w-4 text-brand-red" />
        <span className="font-sans font-bold">{antal} personer deltar</span>
      </div>

      <div className="mb-5">
        <TeamBord
          personer={rader
            .filter((d) => d.narvarande)
            .map((d) => ({ id: d.id, namn: d.namn, roll: d.roll }))}
        />
      </div>

      <p className="mb-5 max-w-3xl font-serif text-sm leading-relaxed text-muted-foreground">
        De som är med här är de som formar enhetens mål. Ju bredare deltagande, desto större chans
        att målen känns igen i vardagen. När alla som ska vara med finns i listan trycker du på
        knappen längst ned på sidan för att gå vidare till nästa steg.
      </p>

      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => setVisaTeam((v) => !v)}
          className="flex w-full items-center justify-between rounded-md border border-border/60 bg-card px-3 py-2 text-left transition-colors hover:bg-muted/40"
        >
          <span className="font-sans text-sm font-bold">
            Välj ur Mitt team på {enhetNamn}{" "}
            <span className="font-normal text-muted-foreground">
              ({(team.data?.length ?? 0) + utanKonto.length} personer)
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 text-muted-foreground transition-transform ${visaTeam ? "rotate-180" : ""}`}
          />
        </button>
        {visaTeam && team.isLoading && (
          <p className="font-serif text-muted-foreground">Hämtar teamet…</p>
        )}

        {visaTeam && team.data?.length === 0 && (
          <p className="font-serif text-sm text-muted-foreground">
            Ingen har behörighet på enheten ännu. Lägg till deltagarna manuellt nedan.
          </p>
        )}
        {visaTeam &&
          (team.data ?? []).map((m) => {
            const rad = forUser(m.user_id);
            const med = rad ? rad.narvarande : false;
            return (
              <label
                key={m.id}
                className="flex cursor-pointer items-center gap-3 rounded-md border border-border/60 bg-card px-3 py-1.5 transition-colors hover:border-brand-red/40"
              >
                <Checkbox
                  checked={med}
                  disabled={!kanRedigera}
                  onCheckedChange={() =>
                    vaxlaTeammedlem(m.user_id, m.namn ?? m.epost ?? "Okänd", m.roll)
                  }
                />
                <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-2">
                  <span className="font-sans text-sm font-semibold">
                    {m.namn ?? "Namn saknas"}
                  </span>
                  <span className="block truncate font-serif text-xs text-muted-foreground">
                    {m.epost}
                  </span>
                </div>
                <span className="rounded-full bg-muted px-2 py-0.5 font-sans text-[11px] text-muted-foreground">
                  {ROLL_LABEL[m.roll] ?? m.roll}
                </span>
              </label>
            );
          })}

        {visaTeam &&
          utanKonto.map((d) => (
            <div
              key={d.id}
              className="flex items-center gap-3 rounded-md border border-border/60 bg-card px-3 py-1.5"
            >
              <Checkbox
                checked={d.narvarande}
                disabled={!kanRedigera}
                onCheckedChange={async () => {
                  await uppdateraDeltagare(d.id, { narvarande: !d.narvarande });
                  await uppdatera();
                }}
              />
              <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-2">
                <span className="font-sans text-sm font-semibold">{d.namn}</span>
                {d.roll && (
                  <span className="font-serif text-xs text-muted-foreground">{d.roll}</span>
                )}
              </div>
              <span
                title="Gäst i målverkstaden, läggs inte till i Mitt team"
                className="rounded-full border border-border px-2 py-0.5 font-sans text-[11px] text-muted-foreground"
              >
                Gäst
              </span>
              <div className="hidden">
              </div>
              {kanRedigera && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await taBortDeltagare(d.id);
                    await uppdatera();
                  }}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              )}
            </div>
          ))}
      </div>

      <div className="mt-4">
        {!visaLaggTill && kanRedigera && (
          <Button variant="outline" size="sm" onClick={() => setVisaLaggTill(true)}>
            <UserPlus className="mr-1.5 h-4 w-4" />
            Lägg till deltagare
          </Button>
        )}

        {visaLaggTill && (
          <div className="rounded-xl border border-border bg-muted/30 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-sans text-base font-bold">Lägg till deltagare</h3>
                <p className="mt-1 max-w-2xl font-serif text-sm text-muted-foreground">
                  Lägg till någon som inte finns i Mitt team, till exempel en gäst från en annan enhet. Gäster är med i målverkstaden men läggs inte till i Mitt team.
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setVisaLaggTill(false)}>
                Stäng
              </Button>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">

          <div>
            <Label>Namn</Label>
            {kanRedigera ? (
              <AnsvarigPicker
                value={namn}
                onChange={setNamn}
                enhetId={enhetId}
                placeholder="Välj eller bjud in person…"
              />
            ) : (
              <Input value={namn} disabled />
            )}
          </div>
          <div>
            <Label>Roll</Label>
            <Select
              value={annanRoll ? "__annat__" : roll}
              onValueChange={(v) => {
                if (v === "__annat__") {
                  setAnnanRoll(true);
                  setRoll("");
                } else {
                  setAnnanRoll(false);
                  setRoll(v);
                }
              }}
              disabled={!kanRedigera}
            >
              <SelectTrigger>
                <SelectValue placeholder="Välj roll…" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {ORG_ROLLER.map((r) => (
                  <SelectItem key={r} value={r}>
                    {r}
                  </SelectItem>
                ))}
                <SelectItem value="__annat__">Annan roll…</SelectItem>
              </SelectContent>
            </Select>
            {annanRoll && (
              <Input
                className="mt-2"
                value={roll}
                onChange={(e) => setRoll(e.target.value)}
                placeholder="Skriv rollen"
                disabled={!kanRedigera}
              />
            )}
          </div>
          <Button onClick={laggTill} disabled={busy || !kanRedigera}>
            <UserPlus className="mr-1.5 h-4 w-4" />
            Lägg till
          </Button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
