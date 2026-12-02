import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Check, ChevronDown, ChevronRight, Globe2, Search } from "lucide-react";
import type { OrgNodeLike } from "@/lib/org-tree";
import { cn } from "@/lib/utils";

type Props<T extends OrgNodeLike> = {
  /** Enheter som ska visas (kan vara en filtrerad delmängd). */
  enheter: T[];
  /** Valt värde: enhets-id eller specialvärdet (allValue). */
  value: string;
  onChange: (value: string) => void;
  /** Om satt visas en toppnivårad, t.ex. "Hela organisationen". */
  allValue?: string;
  allLabel?: string;
  placeholder?: string;
  /** Enheter som inte går att välja (visas nedtonat men fälls fortfarande ut). */
  disabledIds?: Set<string>;
  className?: string;
  triggerClassName?: string;
  /** Bredd på popovern, default 340px. */
  menuWidth?: number;
};

/**
 * Gemensam enhetsväljare för hela verktyget — samma robusta trädvy som i
 * sidomenyn: sökfält, utfällbara noder och tydlig hierarki med indrag.
 */
export function EnhetTreeSelect<T extends OrgNodeLike>({
  enheter,
  value,
  onChange,
  allValue,
  allLabel = "Hela organisationen",
  placeholder = "Välj enhet…",
  disabledIds,
  className,
  triggerClassName,
  menuWidth = 340,
}: Props<T>) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);

  const cmp = (a: T, b: T) =>
    (a.sortering ?? 0) - (b.sortering ?? 0) || a.namn.localeCompare(b.namn, "sv");

  const { childrenBy, roots, byId, depthOf } = useMemo(() => {
    const ids = new Set(enheter.map((o) => o.id));
    const kids = new Map<string, T[]>();
    const rts: T[] = [];
    const map = new Map<string, T>();
    for (const o of enheter) {
      map.set(o.id, o);
      const pid = o.parent_id ?? null;
      if (pid && ids.has(pid)) {
        const arr = kids.get(pid) ?? [];
        arr.push(o);
        kids.set(pid, arr);
      } else {
        rts.push(o);
      }
    }
    for (const arr of kids.values()) arr.sort(cmp);
    rts.sort(cmp);
    const depth = new Map<string, number>();
    const calc = (o: T): number => {
      const cached = depth.get(o.id);
      if (cached !== undefined) return cached;
      const pid = o.parent_id ?? null;
      const parent = pid ? map.get(pid) : undefined;
      const d = parent ? calc(parent) + 1 : 0;
      depth.set(o.id, d);
      return d;
    };
    for (const o of enheter) calc(o);
    return { childrenBy: kids, roots: rts, byId: map, depthOf: depth };
  }, [enheter]);

  // Öppna automatiskt vägen fram till valt värde.
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!open) return;
    const next = new Set(openIds);
    let cur = byId.get(value);
    while (cur?.parent_id) {
      next.add(cur.parent_id);
      cur = byId.get(cur.parent_id);
    }
    // Rötter alltid utfällda om trädet är litet
    if (enheter.length <= 40) for (const r of roots) next.add(r.id);
    setOpenIds(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const toggleOpen = (id: string) =>
    setOpenIds((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const search = q.trim().toLowerCase();
  const traffar = useMemo(
    () => (search ? enheter.filter((o) => o.namn.toLowerCase().includes(search)) : []),
    [enheter, search],
  );

  const valdLabel =
    allValue !== undefined && value === allValue
      ? allLabel
      : (byId.get(value)?.namn ?? placeholder);

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    setQ("");
  };

  const renderRow = (node: T, depth: number, hasChildren: boolean) => {
    const isOpen = openIds.has(node.id);
    const disabled = disabledIds?.has(node.id) ?? false;
    return (
      <div key={node.id} className="flex items-center rounded-md hover:bg-muted">
        <button
          type="button"
          onClick={() => toggleOpen(node.id)}
          disabled={!hasChildren}
          aria-label={isOpen ? "Fäll ihop" : "Fäll ut"}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground disabled:opacity-0"
          style={{ marginLeft: `${depth * 12}px` }}
        >
          {isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => pick(node.id)}
          className={cn(
            "flex flex-1 items-center gap-2 py-1.5 pr-2 text-left text-sm",
            disabled && "cursor-not-allowed opacity-40",
          )}
        >
          <Building2 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className={cn("flex-1 truncate", depth === 0 && "font-medium")}>{node.namn}</span>
          {value === node.id ? <Check className="h-4 w-4 text-brand-red" /> : null}
        </button>
      </div>
    );
  };

  const renderBranch = (node: T, depth: number): React.ReactNode => {
    const kids = childrenBy.get(node.id) ?? [];
    const isOpen = openIds.has(node.id);
    return (
      <div key={node.id}>
        {renderRow(node, depth, kids.length > 0)}
        {isOpen && kids.length > 0 ? kids.map((k) => renderBranch(k, depth + 1)) : null}
      </div>
    );
  };

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-md border border-input bg-card px-3 py-2 text-left text-sm shadow-sm transition-colors hover:bg-muted/40",
          triggerClassName,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {allValue !== undefined && value === allValue ? (
            <Globe2 className="h-4 w-4 shrink-0 text-brand-red" />
          ) : (
            <Building2 className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
          <span className="truncate">{valdLabel}</span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
      </button>
      {open ? (
        <div
          className="absolute left-0 top-full z-50 mt-2 overflow-hidden rounded-md border border-border bg-popover text-popover-foreground shadow-lg"
          style={{ width: menuWidth, maxWidth: "90vw" }}
        >
          <div className="border-b border-border p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Sök enhet…"
                autoFocus
                className="flex h-8 w-full rounded-md border border-input bg-card px-3 py-1 pl-8 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
          </div>
          <div className="max-h-[380px] overflow-y-auto p-1">
            {allValue !== undefined ? (
              <>
                <button
                  type="button"
                  onClick={() => pick(allValue)}
                  className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                >
                  <Globe2 className="h-4 w-4 text-brand-red" />
                  <span className="flex-1 font-medium">{allLabel}</span>
                  {value === allValue ? <Check className="h-4 w-4 text-brand-red" /> : null}
                </button>
                <div className="my-1 border-t border-border" />
              </>
            ) : null}
            {search ? (
              traffar.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-muted-foreground">
                  Ingen enhet hittades.
                </div>
              ) : (
                traffar.map((o) => renderRow(o, Math.min(depthOf.get(o.id) ?? 0, 2), false))
              )
            ) : (
              roots.map((r) => renderBranch(r, 0))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
