import { createFileRoute, Link, Outlet, useLocation, Navigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { usePermissions } from "@/hooks/use-permissions";
import { PageHeader, PageContent } from "@/components/page-header";
import { Compass, Target, Gavel, FileUp, Icon, MessageSquare, type IconNode } from "lucide-react";
import { fetchVerksamhetsmal } from "@/lib/data";
import { cn } from "@/lib/utils";
import { useAktivtAr, useVerksamhetsar, arEtikett } from "@/lib/verksamhetsar";
import { useAffarsplanAr } from "@/lib/affarsplan-ar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useChefSvar } from "@/hooks/use-chefsvar";

export const Route = createFileRoute("/_authenticated/affarsplan")({
  component: AffarsplanLayout,
});

const INSTALLNINGAR = [
  { to: "/affarsplan/malomraden", label: "Målområden", icon: Compass },
  { to: "/affarsplan/affarsmal", label: "Affärsmål", icon: Target },
  { to: "/affarsplan/import", label: "Importera affärsplan", icon: FileUp },
] as const;

const traffsakerhetIkon: IconNode = [
  ["path", { d: "M20.5 10a9 9 0 1 1-6.5-6.5", key: "yttre-ring" }],
  ["path", { d: "M16.5 10a5 5 0 1 1-2.5-2.5", key: "inre-ring" }],
  ["path", { d: "m12 12 9-9m-9 5v4h4M17 3h4v4", key: "pil" }],
];

function AffarsplanLayout() {
  const perm = usePermissions();
  const location = useLocation();
  const mal = useQuery({ queryKey: ["mal-lista"], queryFn: () => fetchVerksamhetsmal() });
  const aktivtAr = useAktivtAr();
  const [valtAr, setValtAr] = useAffarsplanAr(aktivtAr);
  const arLista = useVerksamhetsar();
  const attGranska = (mal.data ?? []).filter((m) => m.status === "inskickad" && m.ar === valtAr).length;
  const { svar } = useChefSvar();
  const malIdsAr = new Set((mal.data ?? []).filter((m) => m.ar === valtAr).map((m) => m.id));
  const nyaSvar = svar.filter((s) => s.mal_id && malIdsAr.has(s.mal_id)).length;

  if (perm.loading) {
    return <div className="p-8 text-sm text-muted-foreground">Laddar…</div>;
  }
  if (!perm.isGranskare) {
    return <Navigate to="/hem" />;
  }

  const helhetsbildAktiv = location.pathname.startsWith("/affarsplan/granskning/helhetsbild");
  const dialogAktiv = location.pathname.startsWith("/affarsplan/granskning/dialog");
  const granskningAktiv = location.pathname.startsWith("/affarsplan/granskning") && !helhetsbildAktiv && !dialogAktiv;
  const visaAr = ["/affarsplan/granskning/lista", "/affarsplan/granskning/helhetsbild", "/affarsplan/granskning/dialog"].includes(location.pathname);

  return (
    <>
      <PageHeader
        eyebrow="Verksamhetsstyrning"
        title="Granska mål"
        description={dialogAktiv ? "Samtal mellan målgranskare och enheter, samlade vid respektive mål." : helhetsbildAktiv ? "Organisationen:s samlade målbild – kopplingen till affärsplanen, målområdena och hållbarheten." : "Enheternas mål, återkoppling och beslut för årets verksamhetsplan."}
      />
      <PageContent>
        <nav aria-label="Målgranskning och strategisk överblick" className="sticky top-0 z-30 mb-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl border border-border bg-card p-1.5 shadow-sm">
          <div className="flex min-w-0 flex-wrap items-center gap-1">
          <Link
            to="/affarsplan/granskning/helhetsbild"
            aria-current={helhetsbildAktiv ? "page" : undefined}
            className={cn(
              "group flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-ring sm:text-base",
              helhetsbildAktiv ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon iconNode={traffsakerhetIkon} className="h-4 w-4 shrink-0" aria-hidden="true" />
            Strategisk överblick
          </Link>
          <Link
            to="/affarsplan/granskning/lista"
            aria-current={granskningAktiv ? "page" : undefined}
            className={cn(
              "group flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-ring sm:text-base",
              granskningAktiv
                ? "bg-primary text-primary-foreground shadow-md"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Gavel className="h-4 w-4" />
            Granskning
            {attGranska > 0 && (
              <span
                aria-label={`${attGranska} mål väntar på granskning`}
                className={"inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold " + (granskningAktiv ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground")}
              >
                {attGranska}
              </span>
            )}
          </Link>
          <Link
            to="/affarsplan/granskning/dialog"
            aria-current={dialogAktiv ? "page" : undefined}
            className={cn("group flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-all focus-visible:outline-2 focus-visible:outline-ring sm:text-base", dialogAktiv ? "bg-primary text-primary-foreground shadow-md" : "text-muted-foreground hover:bg-muted hover:text-foreground")}
          ><MessageSquare className="h-4 w-4 shrink-0" />Dialog
            {nyaSvar > 0 && (
              <span
                title={`${nyaSvar} olästa chattmeddelanden`}
                aria-label={`${nyaSvar} olästa chattmeddelanden`}
                className={cn("inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold", dialogAktiv ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground")}
              >{nyaSvar}</span>
            )}
          </Link>
          {visaAr && <div className="ml-2 flex shrink-0 items-center gap-2 border-l border-border pl-3 pr-2">
            <label htmlFor="granskning-ar" className="text-xs font-semibold text-muted-foreground"><span aria-hidden="true">År</span><span className="sr-only">Verksamhetsår</span></label>
            <Select value={String(valtAr)} onValueChange={(v) => setValtAr(Number(v))}>
              <SelectTrigger id="granskning-ar" className="h-8 w-28"><SelectValue /></SelectTrigger>
              <SelectContent>{(arLista.data ?? []).map((v) => <SelectItem key={v.ar} value={String(v.ar)}>{arEtikett(v.ar, v.status)}</SelectItem>)}</SelectContent>
            </Select>
          </div>}
          </div>
          <div className="flex flex-wrap items-center gap-1 pr-2">
            <span className="mr-2 hidden h-6 border-l border-border sm:block" aria-hidden />
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Förutsättningar</span>
            <div className="flex flex-wrap items-center gap-0.5">
            {INSTALLNINGAR.map((t) => {
              const active = location.pathname.startsWith(t.to);
              const Icon = t.icon;
              return (
                <Link
                  key={t.to}
                  to={t.to}
                  className={cn(
                    "flex min-h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                    active
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </Link>
              );
            })}
            </div>
          </div>
        </nav>
        <Outlet />
      </PageContent>
    </>
  );
}
