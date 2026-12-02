import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { PageHeader, PageContent } from "@/components/page-header";
import {
  fetchOrganisationsenheter,
  fetchVerksamhetsmal,
  type Organisationsenhet,
} from "@/lib/data";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ChevronDown, ChevronRight, Building2, Search, Target } from "lucide-react";
import { usePermissions } from "@/hooks/use-permissions";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/organisation")({
  component: OrganisationPage,
});

function OrganisationPage() {
  const [q, setQ] = useState("");
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });
  const mal = useQuery({ queryKey: ["mal", 2026], queryFn: () => fetchVerksamhetsmal(2026) });
  const perm = usePermissions();

  const malCount = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of mal.data ?? []) map.set(m.enhet_id, (map.get(m.enhet_id) ?? 0) + 1);
    return map;
  }, [mal.data]);

  const roots = (orgs.data ?? []).filter((o) => !o.parent_id);
  const childrenBy = useMemo(() => {
    const m = new Map<string, Organisationsenhet[]>();
    for (const o of orgs.data ?? []) {
      if (o.parent_id) {
        const arr = m.get(o.parent_id) ?? [];
        arr.push(o);
        m.set(o.parent_id, arr);
      }
    }
    for (const arr of m.values()) arr.sort((a, b) => a.sortering - b.sortering || a.namn.localeCompare(b.namn));
    return m;
  }, [orgs.data]);

  const matchIds = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return null;
    const matching = new Set<string>();
    // Add matches and all their ancestors
    const byId = new Map((orgs.data ?? []).map((o) => [o.id, o]));
    for (const o of orgs.data ?? []) {
      if (o.namn.toLowerCase().includes(needle)) {
        let cur: Organisationsenhet | undefined = o;
        while (cur) {
          matching.add(cur.id);
          cur = cur.parent_id ? byId.get(cur.parent_id) : undefined;
        }
      }
    }
    return matching;
  }, [q, orgs.data]);

  return (
    <>
      <PageHeader
        eyebrow="Organisation"
        title="Organisationsträd"
        description={perm.isAdmin ? "Utforska Organisationen:s organisation. Klicka på pennan för att skriva en kort text om vad enheten gör. Texten hjälper AI att välja ut det i hyresgästenkäten som är relevant för enheten." : "Utforska Organisationen:s organisation. Blå prick = du har behörighet att registrera mål här."}
      />
      <PageContent>
        <div className="mb-4 flex max-w-md flex-wrap gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Sök enhet…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="pl-9 bg-card"
            />
          </div>
        </div>

        <Card className="border-border/70">
          <CardContent className="p-4">
            {roots.map((root) => (
              <TreeNode
                key={root.id}
                node={root}
                childrenBy={childrenBy}
                depth={0}
                matchIds={matchIds}
                malCount={malCount}
                canManage={perm.canManageEnhet}
                isAdmin={!!perm.isAdmin}
                defaultOpen
              />
            ))}
          </CardContent>
        </Card>
      </PageContent>
    </>
  );
}

function TreeNode({
  node,
  childrenBy,
  depth,
  matchIds,
  malCount,
  canManage,
  isAdmin,
  defaultOpen,
}: {
  node: Organisationsenhet;
  childrenBy: Map<string, Organisationsenhet[]>;
  depth: number;
  matchIds: Set<string> | null;
  malCount: Map<string, number>;
  canManage: (id: string) => boolean;
  isAdmin: boolean;
  defaultOpen?: boolean;
}) {
  const kids = childrenBy.get(node.id) ?? [];
  // Collapsed by default so every unit with sub-units acts as a dropdown.
  // Root stays open; when searching, ancestors of matches are auto-expanded.
  const forceOpen = !!matchIds && matchIds.has(node.id);
  const [open, setOpen] = useState(defaultOpen ?? false);
  const isOpen = open || forceOpen;
  if (matchIds && !matchIds.has(node.id)) return null;

  const count = malCount.get(node.id) ?? 0;
  const hasAccess = canManage(node.id);

  return (
    <div className="select-none">
      <div
        className="group flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/50"
        onClick={() => kids.length > 0 && setOpen((s) => !s)}
        style={{ paddingLeft: `${depth * 1.25 + 0.5}rem` }}
      >
        {kids.length > 0 ? (
          isOpen ? (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          )
        ) : (
          <span className="w-4" />
        )}
        <Building2 className="h-4 w-4 text-brand-red/70" />
        <span className={"font-sans " + (depth <= 2 ? "font-bold" : "font-semibold text-muted-foreground")}>
          {node.namn}
        </span>
        {hasAccess && (
          <span
            title="Du har behörighet att registrera mål här"
            className="h-2 w-2 rounded-full bg-brand-teal"
          />
        )}
        {count > 0 && (
          <Badge variant="secondary" className="ml-1 gap-1 py-0 text-xs">
            <Target className="h-3 w-3" />
            {count}
          </Badge>
        )}
        {node.uppdrag && (
          <span className="ml-2 hidden truncate font-serif text-xs text-muted-foreground md:inline">{node.uppdrag}</span>
        )}
      </div>
      {isOpen && kids.length > 0 && (
        <div>
          {kids.map((k) => (
            <TreeNode
              key={k.id}
              node={k}
              childrenBy={childrenBy}
              depth={depth + 1}
              matchIds={matchIds}
              malCount={malCount}
              canManage={canManage}
              isAdmin={isAdmin}
            />
          ))}
        </div>
      )}
    </div>
  );
}
