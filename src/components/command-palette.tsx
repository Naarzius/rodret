import { useAktivtAr } from "@/lib/verksamhetsar";
import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import {
  fetchVerksamhetsmal,
  fetchOrganisationsenheter,
  fetchAffarsplansmal,
  fetchMalomraden,
} from "@/lib/data";
import { Target, Building2, Compass, Layers, Home, ClipboardCheck, ShieldCheck, FileText, Settings, Hammer } from "lucide-react";



export function CommandPalette({ isAdmin }: { isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const AR = useAktivtAr();
  const navigate = useNavigate();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
      if (e.key === "/" && !isEditable(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  const mal = useQuery({ queryKey: ["mal-lista", AR], queryFn: () => fetchVerksamhetsmal(AR), enabled: open });
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter, enabled: open });
  const affars = useQuery({ queryKey: ["affars", AR], queryFn: () => fetchAffarsplansmal(AR), enabled: open });
  const omraden = useQuery({ queryKey: ["malomrade", AR], queryFn: () => fetchMalomraden(AR), enabled: open });

  const orgById = useMemo(
    () => new Map((orgs.data ?? []).map((o) => [o.id, o])),
    [orgs.data],
  );

  const go = (fn: () => void) => {
    setOpen(false);
    // Ge dialogen tid att stängas innan navigation
    setTimeout(fn, 50);
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Sök mål, affärsmål, enhet…" />
      <CommandList>
        <CommandEmpty>Inget matchade.</CommandEmpty>

        <CommandGroup heading="Genvägar">
          <CommandItem onSelect={() => go(() => navigate({ to: "/hem" }))}>
            <Home className="mr-2 h-4 w-4" /> Hem
          </CommandItem>
          <CommandItem onSelect={() => go(() => navigate({ to: "/malverkstan" }))}>
            <Hammer className="mr-2 h-4 w-4" /> Målverkstaden
          </CommandItem>
          <CommandItem onSelect={() => go(() => navigate({ to: "/mal/ny" }))}>
            <Target className="mr-2 h-4 w-4" /> Skapa nytt verksamhetsmål
          </CommandItem>
          <CommandItem onSelect={() => go(() => navigate({ to: "/uppfoljningar" }))}>
            <ClipboardCheck className="mr-2 h-4 w-4" /> Följ upp din verksamhet
          </CommandItem>
          <CommandItem onSelect={() => go(() => navigate({ to: "/intern-kontroll" }))}>
            <ShieldCheck className="mr-2 h-4 w-4" /> Intern kontroll
          </CommandItem>
          <CommandItem onSelect={() => go(() => navigate({ to: "/rapport" }))}>
            <FileText className="mr-2 h-4 w-4" /> Rapporter
          </CommandItem>
          <CommandItem onSelect={() => go(() => navigate({ to: "/arkiv" }))}>
            <FileText className="mr-2 h-4 w-4" /> Arkiv (tidigare år &amp; rapporter)
          </CommandItem>
          {isAdmin && (
            <CommandItem onSelect={() => go(() => navigate({ to: "/installningar" }))}>
              <Settings className="mr-2 h-4 w-4" /> Administration
            </CommandItem>
          )}
        </CommandGroup>

        {(mal.data?.length ?? 0) > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Verksamhetsmål">
              {mal.data!.slice(0, 50).map((m) => {
                const enhet = orgById.get(m.enhet_id);
                return (
                  <CommandItem
                    key={m.id}
                    value={`${m.titel} ${enhet?.namn ?? ""} ${m.agare ?? ""}`}
                    onSelect={() => go(() => navigate({ to: "/mal/$malId", params: { malId: m.id } }))}
                  >
                    <Target className="mr-2 h-4 w-4 text-brand-red" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate">{m.titel}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {enhet?.namn ?? "—"} {m.agare ? `· ${m.agare}` : ""}
                      </div>
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </>
        )}

        {(affars.data?.length ?? 0) > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Affärsmål">
              {affars.data!.map((a) => (
                <CommandItem
                  key={a.id}
                  value={`${a.titel} affärsmål`}
                  onSelect={() => go(() => navigate({ to: "/affarsplan/affarsmal" }))}
                >
                  <Compass className="mr-2 h-4 w-4 text-brand-burgundy" />
                  <span className="truncate">{a.titel}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {(omraden.data?.length ?? 0) > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Målområden">
              {omraden.data!.map((o) => (
                <CommandItem
                  key={o.id}
                  value={`${o.titel} målområde`}
                  onSelect={() => go(() => navigate({ to: "/mal", search: (prev: Record<string, string | undefined>) => ({ ...prev, omrade: o.id, affars: undefined }) }))}
                >
                  <Layers className="mr-2 h-4 w-4 text-brand-teal" />
                  <span className="truncate">{o.titel}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {(orgs.data?.length ?? 0) > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Enheter">
              {orgs.data!.filter((o) => o.niva >= 2).slice(0, 100).map((o) => (
                <CommandItem
                  key={o.id}
                  value={`${o.namn} enhet ${o.chef ?? ""}`}
                  onSelect={() => go(() => navigate({ to: "/mal", search: (prev: Record<string, string | undefined>) => ({ ...prev, enhet: o.id }) }))}
                >
                  <Building2 className="mr-2 h-4 w-4 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{o.namn}</div>
                    {o.chef && (
                      <div className="truncate text-xs text-muted-foreground">Chef: {o.chef}</div>
                    )}
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}

function isEditable(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}
