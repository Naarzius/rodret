import { useEffect, useMemo, useRef, useState } from "react";
import { useScope } from "@/lib/scope-context";
import { Building2, ChevronDown, ChevronRight, Check, Globe2, Eye, Search } from "lucide-react";
import { usePermissions } from "@/hooks/use-permissions";
import type { Organisationsenhet } from "@/lib/data";

/** Sortera enheter i trädordning (nivå + sortering) för hierarkisk visning. */
function sortTree(orgs: Organisationsenhet[]): Array<Organisationsenhet & { depth: number }> {
  const byParent = new Map<string | null, Organisationsenhet[]>();
  for (const o of orgs) {
    const key = o.parent_id;
    const arr = byParent.get(key) ?? [];
    arr.push(o);
    byParent.set(key, arr);
  }
  for (const arr of byParent.values()) arr.sort((a, b) => a.sortering - b.sortering);

  const out: Array<Organisationsenhet & { depth: number }> = [];
  const walk = (parentId: string | null, depth: number) => {
    const kids = byParent.get(parentId) ?? [];
    for (const k of kids) {
      out.push({ ...k, depth });
      walk(k.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

export function ScopePicker() {
  const { scope, setScope, scopeLabel, orgs, loading } = useScope();
  const perm = usePermissions();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);

  const tree = useMemo(() => sortTree(orgs), [orgs]);
  const childrenBy = useMemo(() => {
    const m = new Map<string | null, Organisationsenhet[]>();
    for (const o of orgs) {
      const arr = m.get(o.parent_id) ?? [];
      arr.push(o);
      m.set(o.parent_id, arr);
    }
    for (const arr of m.values()) arr.sort((a, b) => a.sortering - b.sortering);
    return m;
  }, [orgs]);

  // När man söker: platt filtrerad lista (alla matchningar visas direkt).
  const searchQuery = q.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!searchQuery) return [];
    return tree.filter((o) => o.namn.toLowerCase().includes(searchQuery));
  }, [tree, searchQuery]);

  // Vilka noder är öppna i trädet (state per popover-öppning).
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const toggleOpen = (id: string) =>
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const isObo = scope.mode === "org";
  const currentId = scope.mode === "enhet" ? scope.enhetId : null;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const pickObo = () => {
    setScope({ mode: "org" });
    setOpen(false);
    setQ("");
  };

  const pickEnhet = (id: string) => {
    setScope({ mode: "enhet", enhetId: id });
    setOpen(false);
    setQ("");
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        id="scope-picker-knapp"
        type="button"
        disabled={loading}
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setPos({ top: r.bottom + 8, left: r.left });
          setOpen((v) => !v);
        }}
        className="flex h-12 w-full items-center justify-between gap-2 rounded-md border border-brand-red/20 bg-white px-3 py-2 text-left text-sm font-medium shadow-sm transition-colors hover:border-brand-red/40 hover:bg-brand-red/5 disabled:pointer-events-none disabled:opacity-50"
      >
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {isObo ? (
              <Globe2 className="h-4 w-4 shrink-0 text-brand-red" />
            ) : (
              <Building2 className="h-4 w-4 shrink-0 text-brand-red" />
            )}
            <div className="flex min-w-0 flex-1 flex-col items-start leading-tight">
              <span className="text-[10px] uppercase tracking-wide text-muted-foreground">Vy för</span>
              <span title={scopeLabel} className="block w-full truncate text-sm font-semibold text-foreground">{scopeLabel}</span>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
      {open ? (
        <div
          style={pos ? { position: "fixed", top: pos.top, left: pos.left, maxWidth: `calc(100vw - ${pos.left + 16}px)` } : undefined}
          className="absolute left-0 top-full z-50 mt-2 w-max min-w-[320px] max-w-[90vw] overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-lg">
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Sök enhet…"
                className="flex h-8 w-full rounded-md border border-input bg-transparent px-3 py-1 pl-8 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                autoFocus
              />
            </div>
          </div>
          <div className="max-h-[min(380px,70vh)] overflow-y-auto overflow-x-hidden p-1">
            {perm.serHelaObo && (<>
            <button
              type="button"
              onClick={pickObo}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
            >
              <Globe2 className="h-4 w-4 text-brand-red" />
              <span className="flex-1 font-medium">Hela organisationen</span>
              {isObo ? <Check className="h-4 w-4 text-brand-red" /> : null}
            </button>
            <div className="my-1 border-t border-border" />
            </>)}
            {searchQuery ? (
              filtered.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-muted-foreground">Ingen enhet hittades.</div>
              ) : (
                filtered.map((o) => (
                  <EnhetRow
                    key={o.id}
                    node={o}
                    depth={o.depth}
                    hasChildren={false}
                    isOpen={false}
                    onToggle={() => {}}
                    onPick={pickEnhet}
                    currentId={currentId}
                    editable={perm.isAdmin || perm.accessibleEnhetIds.has(o.id)}
                  />
                ))
              )
            ) : (
              (childrenBy.get(null) ?? []).map((root) => (
                <TreeBranch
                  key={root.id}
                  node={root}
                  depth={0}
                  childrenBy={childrenBy}
                  openIds={openIds}
                  toggleOpen={toggleOpen}
                  onPick={pickEnhet}
                  currentId={currentId}
                  perm={perm}
                />
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Diskret banner som visas när användaren tittar på scope utan redigeringsbehörighet. */
export function ReadOnlyBanner() {
  const { isReadOnly, scopeLabel } = useScope();
  if (!isReadOnly) return null;
  return (
    <div className="flex items-center gap-2 rounded-md border border-muted-foreground/20 bg-muted/40 px-3 py-2 text-sm text-muted-foreground">
      <Eye className="h-4 w-4" />
      <span>
        Du visar <span className="font-semibold text-foreground">{scopeLabel}</span> — läsbehörighet. Endast chef för enheten kan redigera.
      </span>
    </div>
  );
}

function EnhetRow({
  node,
  depth,
  hasChildren,
  isOpen,
  onToggle,
  onPick,
  currentId,
  editable,
}: {
  node: Organisationsenhet;
  depth: number;
  hasChildren: boolean;
  isOpen: boolean;
  onToggle: () => void;
  onPick: (id: string) => void;
  currentId: string | null;
  editable: boolean;
}) {
  return (
    <div className="flex items-center rounded-md hover:bg-muted">
      <button
        type="button"
        onClick={onToggle}
        disabled={!hasChildren}
        aria-label={isOpen ? "Fäll ihop" : "Fäll ut"}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground disabled:opacity-30"
        style={{ marginLeft: `${depth * 12}px` }}
      >
        {hasChildren ? (
          isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />
        ) : (
          <span className="h-3.5 w-3.5" />
        )}
      </button>
      <button
        type="button"
        onClick={() => onPick(node.id)}
        className="flex flex-1 items-center gap-2 py-1.5 pr-2 text-left text-sm"
      >
        <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <span className="flex-1 whitespace-normal break-words">{node.namn}</span>
        {currentId === node.id ? <Check className="h-4 w-4 text-brand-red" /> : null}
      </button>
    </div>
  );
}

function TreeBranch({
  node,
  depth,
  childrenBy,
  openIds,
  toggleOpen,
  onPick,
  currentId,
  perm,
}: {
  node: Organisationsenhet;
  depth: number;
  childrenBy: Map<string | null, Organisationsenhet[]>;
  openIds: Set<string>;
  toggleOpen: (id: string) => void;
  onPick: (id: string) => void;
  currentId: string | null;
  perm: ReturnType<typeof usePermissions>;
}) {
  const kids = childrenBy.get(node.id) ?? [];
  const hasChildren = kids.length > 0;
  const isOpen = openIds.has(node.id);
  return (
    <div>
      <EnhetRow
        node={node}
        depth={depth}
        hasChildren={hasChildren}
        isOpen={isOpen}
        onToggle={() => toggleOpen(node.id)}
        onPick={onPick}
        currentId={currentId}
        editable={perm.isAdmin || perm.accessibleEnhetIds.has(node.id)}
      />
      {isOpen && hasChildren
        ? kids.map((k) => (
            <TreeBranch
              key={k.id}
              node={k}
              depth={depth + 1}
              childrenBy={childrenBy}
              openIds={openIds}
              toggleOpen={toggleOpen}
              onPick={onPick}
              currentId={currentId}
              perm={perm}
            />
          ))
        : null}
    </div>
  );
}
