import { Repeat, BookOpen } from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Menu } from "lucide-react";
import { createFileRoute, Outlet, redirect, Link, useNavigate, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { isAdmin, isGranskare, fetchVerksamhetsmal } from "@/lib/data";
import {
  Home, Target, ClipboardCheck, LogOut,
  FileText, Settings, ShieldCheck, Search, Briefcase, GitBranch, CalendarClock, ChevronDown, UserPlus,
  Plus, AlertTriangle, ListChecks, ClipboardList, LayoutDashboard, Compass, LayoutGrid, Building2,
  CalendarSync, Archive, Users, CheckCircle2,
  Gauge, Leaf, Hammer, History, Bell, MessageSquare,
} from "lucide-react";
import { useEffect, useState } from "react";
import orgLogo from "@/assets/org-logo.png.asset.json";
import { ValkommenNyAnvandare } from "@/components/valkommen-ny-anvandare";
import { Button } from "@/components/ui/button";
import { CommandPalette } from "@/components/command-palette";
import { useNotiser } from "@/components/notis-bell";
import { ScopeProvider } from "@/lib/scope-context";
import { ImpersonationProvider, useImpersonation } from "@/lib/impersonation";
import { usePermissions } from "@/hooks/use-permissions";
import { useChefSvar } from "@/hooks/use-chefsvar";
import { ImpersonationBanner } from "@/components/impersonation-banner";
import { ScopePicker } from "@/components/scope-picker";
import { KaptenenWidget } from "@/components/kaptenen-widget";
import { ChefDialog } from "@/components/chef-dialog";
import { OnboardingTour } from "@/components/onboarding-tour";
import { turVisad } from "@/lib/onboarding";
import { toast } from "sonner";
import { EntraInfo } from "@/components/entra-info";
import { IntrofilmDialog, oppnaIntrofilm } from "@/components/introfilm";
import { MenyProvider, useMeny } from "@/lib/meny-context";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";


export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  component: AuthenticatedLayout,
});

type NavItem = { to: string; label: string; icon: typeof Home; disabled?: boolean; badge?: number; chatBadge?: number };




function AuthenticatedLayout() {
  return (
    <ImpersonationProvider>
      <MenyProvider>
        <LayoutInner />
      </MenyProvider>
    </ImpersonationProvider>
  );
}

function LayoutInner() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { viewAs } = useImpersonation();
  const perm = usePermissions();
  const admin = { data: perm.isAdmin };
  const granskare = { data: perm.isGranskare };

  // Guidad tur startar automatiskt första gången, men bara en gång per användare.
  const [autoStartTur, setAutoStartTur] = useState(false);
  const [mobilMeny, setMobilMeny] = useState(false);
  const meny = useMeny();
  useEffect(() => {
    if (perm.loading || !perm.userId || perm.isImpersonating) return;
    if (!turVisad(perm.userId)) setAutoStartTur(true);
  }, [perm.loading, perm.userId, perm.isImpersonating]);



  const signOut = async () => {
    await supabase.auth.signOut();
    toast.success("Utloggad");
    navigate({ to: "/auth", replace: true });
  };

  const displayName = viewAs
    ? (viewAs.namn ?? viewAs.epost ?? "Användare")
    : (user?.user_metadata as { full_name?: string } | undefined)?.full_name ||
      user?.email?.split("@")[0] ||
      "Användare";

  // Nytt konto utan roller och utan enhetsbehörighet – visa välkomstsidan.
  const utanBehorighet =
    !perm.loading &&
    !perm.isAdmin &&
    !perm.isGranskare &&
    !perm.arIkAnsvarig &&
    perm.egnaEnhetIds.length === 0;

  if (utanBehorighet) {
    return <ValkommenNyAnvandare namn={displayName} onSignOut={signOut} />;
  }

  return (
    <ScopeProvider>
    <div className="flex min-h-screen bg-background">
      {meny.infalld && (
        <aside className="sticky top-0 hidden h-screen w-14 shrink-0 flex-col items-center gap-3 border-r border-border bg-sidebar py-4 md:flex">
          <Button variant="ghost" size="sm" onClick={() => meny.setInfalld(false)} aria-label="Fäll ut menyn" title="Fäll ut menyn">
            <PanelLeftOpen className="h-5 w-5" />
          </Button>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }))}
            className="rounded-md p-2 text-muted-foreground hover:text-foreground"
            aria-label="Sök" title="Sök"
          >
            <Search className="h-5 w-5" />
          </button>
          <Link to="/hem" className="rounded-md p-2 text-muted-foreground hover:text-foreground" aria-label="Hem" title="Hem">
            <Home className="h-5 w-5" />
          </Link>
        </aside>
      )}
      <aside className={meny.infalld ? "hidden" : "sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-border bg-sidebar md:flex"}>
        <div className="flex items-center gap-3 border-b border-sidebar-border px-5 py-5">
          <div className="rounded-md bg-white p-1.5 ring-1 ring-border">
            <img src={orgLogo.url} alt="Organisationen" className="h-7 w-auto" />
          </div>
          <div className="leading-tight">
            <div className="font-sans text-lg font-extrabold tracking-tight text-brand-red">Rodret</div>
            <div className="font-hand text-sm text-muted-foreground -mt-0.5">Styr Organisationen mot målet</div>
          </div>
          <Button variant="ghost" size="sm" className="ml-auto px-2" onClick={() => meny.setInfalld(true)} aria-label="Fäll in menyn" title="Fäll in menyn">
            <PanelLeftClose className="h-4 w-4" />
          </Button>
        </div>

        <div className="px-3 pt-3" data-tour="scope">
          <ScopePicker />
        </div>

        <div className="px-3 pt-3" data-tour="sok">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }))}
            className="flex w-full items-center gap-2 rounded-lg border border-border/60 bg-transparent px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
          >
            <Search className="h-4 w-4 shrink-0" />
            <span className="flex-1">Sök…</span>
            <kbd className="font-sans text-[10px] text-muted-foreground/70">⌘K</kbd>
          </button>
        </div>




        <NavSections
          isGranskare={!!granskare.data}
          isAdmin={!!admin.data}
          visaInlamningsstatus={perm.isAdmin || perm.isGranskare || perm.accessibleEnhetIds.size > perm.egnaEnhetIds.length}
          arChef={perm.arChef}
          baraMedarbetare={!perm.loading && !perm.isAdmin && !perm.isGranskare && !perm.arChef && !perm.arIkAnsvarig && perm.malEnhetIds.size === 0 && perm.ikEnhetIds.size === 0}
          pathname={location.pathname}
        />



        <div className="border-t border-sidebar-border p-3">
          <div className="mb-2 px-2 text-xs text-muted-foreground">
            Inloggad som
            <EntraInfo displayName={displayName} />
          </div>
          <Button variant="ghost" size="sm" onClick={() => oppnaIntrofilm()} className="w-full justify-start text-muted-foreground">
            ▶ Videoguide
          </Button>
          <Button variant="ghost" size="sm" onClick={signOut} className="w-full justify-start">
            <LogOut className="mr-2 h-4 w-4" />
            Logga ut
          </Button>
        </div>

      </aside>

      {/* Mobile top-bar */}
      <div className="flex w-full flex-col">
        <header className="flex items-center justify-between border-b border-border bg-white px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <img src={orgLogo.url} alt="Organisationen" className="h-7 w-auto" />
            <span className="font-sans text-lg font-extrabold text-brand-red">Rodret</span>
          </div>
          <div className="flex items-center gap-1">
            <Sheet open={mobilMeny} onOpenChange={setMobilMeny}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="sm" aria-label="Öppna menyn">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 overflow-y-auto bg-sidebar p-0">
                <SheetTitle className="sr-only">Meny</SheetTitle>
                <div className="px-3 pt-4">
                  <ScopePicker />
                </div>
                <div onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setMobilMeny(false); }}>
                  <NavSections
                    isGranskare={!!granskare.data}
                    isAdmin={!!admin.data}
                    visaInlamningsstatus={perm.isAdmin || perm.isGranskare || perm.accessibleEnhetIds.size > perm.egnaEnhetIds.length}
                    arChef={perm.arChef}
                    baraMedarbetare={!perm.loading && !perm.isAdmin && !perm.isGranskare && !perm.arChef && !perm.arIkAnsvarig && perm.malEnhetIds.size === 0 && perm.ikEnhetIds.size === 0}
                    pathname={location.pathname}
                  />
                </div>
              </SheetContent>
            </Sheet>
            <Button variant="ghost" size="sm" onClick={signOut} aria-label="Logga ut">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </header>
        <main className="min-w-0 flex-1 overflow-x-clip">
          <ImpersonationBanner />
          <Outlet />
        </main>
      </div>
      <IntrofilmDialog />
      <CommandPalette isAdmin={admin.data ?? false} />
      <div data-tour="kaptenen">
        <KaptenenWidget />
      </div>
      <ChefDialog />
      <OnboardingTour userId={perm.userId} autoStart={autoStartTur} />
    </div>
    </ScopeProvider>
  );
}

function NavSections({
  isGranskare,
  isAdmin,
  visaInlamningsstatus,
  arChef,
  baraMedarbetare,
  pathname,
}: {
  baraMedarbetare: boolean;
  isGranskare: boolean;
  isAdmin: boolean;
  visaInlamningsstatus: boolean;
  arChef: boolean;
  pathname: string;
}) {
  const { antal: nyaSvar } = useChefSvar();
  const permNav = usePermissions();
  const malQ = useQuery({
    queryKey: ["mal-lista"],
    queryFn: () => fetchVerksamhetsmal(),
    enabled: isGranskare,
  });
  const attGranska = isGranskare
    ? (malQ.data ?? []).filter((m) => m.status === "inskickad").length
    : 0;
  const { antal: olastaNotiser } = useNotiser();
  const personligt: NavItem[] = [
    { to: "/hem", label: "Hem", icon: Home, badge: olastaNotiser },
    { to: "/do-board", label: "Do-board", icon: LayoutDashboard },
    { to: "/mina-notiser", label: "Mina notiser", icon: Bell },
  ];

  if (arChef) {
    personligt.splice(2, 0, { to: "/mitt-team", label: "Mitt team", icon: Users });
  }
  if (baraMedarbetare && permNav.accessibleEnhetIds.size > 0) {
    personligt.push({ to: "/malverkstan", label: "Målverkstaden", icon: Hammer });
  }
  // Alla som tillhör en enhet ser Verksamhetsstyrning (läsning); rättigheter att ändra styrs separat.
  const visaVerksamhet = !baraMedarbetare || permNav.accessibleEnhetIds.size > 0;
  if (baraMedarbetare && !visaVerksamhet && permNav.minaDelomraden.length > 0) {
    personligt.push({ to: "/mal", label: "Planera verksamheten", icon: Target });
  }
  const verksamhet: NavItem[] = [
    { to: "/mal", label: "Planera verksamheten", icon: Target },
    { to: "/uppfoljningar", label: "Följ upp verksamheten", icon: ClipboardCheck },
    { to: "/rapport", label: "Rapporter", icon: FileText },
  ];
  const arkiv: NavItem = { to: "/arkiv", label: "Arkiv", icon: Archive };

  if (visaInlamningsstatus) {
    verksamhet.push({ to: "/uppfoljning-status", label: "Inlämningsstatus", icon: CalendarClock });
  }
  if (isGranskare) {
    verksamhet.push({
      to: "/affarsplan/granskning/helhetsbild",
      label: "Granska mål",
      icon: Briefcase,
      badge: attGranska,
      chatBadge: nyaSvar,
    });
  }

  const verksamhetActive =
    pathname.startsWith("/styrkedjan") || pathname.startsWith("/affarsplan") || verksamhet.some((i) => pathname.startsWith(i.to));
  const [open, setOpen] = useState(verksamhetActive);

  return (
    <nav className="flex-1 space-y-1 p-3" data-tour="nav-verksamhet">
      {/* Personligt — utanför modulerna */}
      <div className="space-y-0.5 pb-2">
        {personligt.map((item) => {
          const Icon = item.icon;
          const active = pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-sans font-semibold transition-colors " +
                (active ? "bg-brand-red text-white" : "text-sidebar-foreground hover:bg-sidebar-accent")
              }
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1">{item.label}</span>
              {!!item.badge && item.badge > 0 && (
                <span
                  title={`${item.badge} nya notiser`}
                  className={
                    "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[10px] font-bold " +
                    (active ? "bg-white text-brand-red" : "bg-brand-red text-white")
                  }
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
      {visaVerksamhet && (<>
      <div className="my-2 border-t border-sidebar-border" />

      {/* Verksamhetsstyrning — collapsible */}
      <div>
        <button

          type="button"
          onClick={() => setOpen((o) => !o)}
          className={
            "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-sans font-semibold transition-colors " +
            (verksamhetActive
              ? "text-brand-red"
              : "text-sidebar-foreground hover:bg-sidebar-accent")
          }
          aria-expanded={open}
        >
          <Target className="h-4 w-4" />
          <span className="flex-1 text-left">Verksamhetsstyrning</span>
          <ChevronDown
            className={"h-4 w-4 transition-transform " + (open ? "rotate-0" : "-rotate-90")}
          />
        </button>
        {open && (
          <div className="mt-1 ml-3 space-y-0.5 border-l border-sidebar-border pl-2">
            {verksamhet.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.to ||
                pathname.startsWith(item.to + "/") ||
                (item.to === "/uppfoljningar" && pathname.startsWith("/styrkedjan")) ||
                (item.to.startsWith("/affarsplan") && pathname.startsWith("/affarsplan"));
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={
                    "flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
                    (active
                      ? "bg-brand-red text-white"
                      : "text-sidebar-foreground hover:bg-sidebar-accent")
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span className="flex-1">{item.label}</span>
                  {!!item.badge && item.badge > 0 && (
                    <span
                      title={`${item.badge} mål väntar på granskning`}
                      aria-label={`${item.badge} mål väntar på granskning`}
                      className={
                        "rounded-full px-1.5 py-0.5 text-[10px] font-bold " +
                        (active ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground")
                      }
                    >
                      {item.badge}
                    </span>
                  )}
                  {!!item.chatBadge && item.chatBadge > 0 && (
                    <span
                      title={`${item.chatBadge} olästa chattmeddelanden`}
                      aria-label={`${item.chatBadge} olästa chattmeddelanden`}
                      className={"inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold " + (active ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground")}
                    >
                      <MessageSquare className="h-3 w-3" aria-hidden="true" />
                      {item.chatBadge}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>
      </>)}
      {/* Intern kontroll — bara för chefer, kontrollansvariga m.fl. */}
      <IkMeny pathname={pathname} />
      {!baraMedarbetare && (<>

      {permNav.serHallbarhet && <HallbarhetSection pathname={pathname} />}



      {/* Arkiv — gäller alla moduler */}
      <div className="my-2 border-t border-sidebar-border" />
      <Link
        to={arkiv.to}
        className={
          "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-sans font-semibold transition-colors " +
          (pathname.startsWith("/arkiv")
            ? "bg-brand-red text-white"
            : "text-sidebar-foreground hover:bg-sidebar-accent")
        }
      >
        <arkiv.icon className="h-4 w-4" />
        <span className="flex-1">{arkiv.label}</span>
      </Link>
      </>)}




      {/* Administration — collapsible */}
      {(isAdmin || isGranskare || permNav.arHallbarhetsansvarig) && (
        <AdminSection isAdmin={isAdmin} baraHallbarhet={!isAdmin && !isGranskare} pathname={pathname} />
      )}
    </nav>
  );
}

function IkMeny({ pathname }: { pathname: string }) {
  const q = useQuery({
    queryKey: ["ik_har_tillgang"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("ik_har_tillgang");
      if (error) throw error;
      return data === true;
    },
    staleTime: 5 * 60_000,
  });
  if (!q.data) return null;
  return <InternKontrollSection pathname={pathname} />;
}

function InternKontrollSection({ pathname }: { pathname: string }) {
  const perm = usePermissions();
  const grupper: { rubrik: string; items: NavItem[] }[] = [
    {
      rubrik: "Mitt arbete",
      items: [
        { to: "/intern-kontroll/risk/ny", label: "Identifiera risker", icon: Plus },
        { to: "/intern-kontroll/foljupp", label: "Följ upp risker", icon: ClipboardCheck },
      ],
    },
    {
      rubrik: "Överblick",
      items: [
        { to: "/intern-kontroll/laget", label: "Läget i internkontrollen", icon: LayoutGrid },
        { to: "/intern-kontroll/arsprocessen", label: "Så arbetar vi med internkontroll", icon: BookOpen },
        ...(perm.arIkAnsvarig ? [{ to: "/intern-kontroll/koncern", label: "Rapporter", icon: Building2 }] : []),
      ],
    },
  ];
  // Att leda arbetet är internkontrollansvariges verktyg.
  if (perm.arIkAnsvarig) {
    grupper.push({
      rubrik: "Leda arbetet",
      items: [
        { to: "/intern-kontroll/riskinventering", label: "Riskinventering", icon: Bell },
        { to: "/intern-kontroll/beredning", label: "Granska risker", icon: ClipboardCheck },
        { to: "/intern-kontroll/arsavslut", label: "Avsluta året", icon: CheckCircle2 },
      ],
    });
  }
  // Längsta matchande länk är aktiv, så guiden inte även markerar Riskinventering.
  const aktivTo = grupper
    .flatMap((g) => g.items.map((i) => i.to))
    .filter((to) => pathname === to || pathname.startsWith(to + "/"))
    .sort((x, y) => y.length - x.length)[0];

  const active = pathname.startsWith("/intern-kontroll");
  const [open, setOpen] = useState(active);
  // Undergrupper är stängda; gruppen med sidan man står på öppnas av sig själv.
  const [oppnaGrupper, setOppnaGrupper] = useState<Record<string, boolean>>({});
  const arOppen = (g: { rubrik: string; items: NavItem[] }) =>
    oppnaGrupper[g.rubrik] ?? g.items.some((i) => i.to === aktivTo);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={
          "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-sans font-semibold transition-colors " +
          (active ? "text-brand-red" : "text-sidebar-foreground hover:bg-sidebar-accent")
        }
        aria-expanded={open}
      >
        <ShieldCheck className="h-4 w-4" />
        <span className="flex-1 text-left">Intern kontroll</span>
        <ChevronDown className={"h-4 w-4 transition-transform " + (open ? "rotate-0" : "-rotate-90")} />
      </button>
      {open && (
        <div className="mt-1 ml-3 space-y-0.5 border-l border-sidebar-border pl-2">
          {grupper.map((g) => (
            <div key={g.rubrik} className="pt-1 first:pt-0">
              <button
                type="button"
                onClick={() => setOppnaGrupper((o) => ({ ...o, [g.rubrik]: !arOppen(g) }))}
                aria-expanded={arOppen(g)}
                className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-[11px] font-sans font-semibold uppercase tracking-wide text-muted-foreground hover:bg-sidebar-accent"
              >
                <span className="flex-1 text-left">{g.rubrik}</span>
                <ChevronDown className={"h-3.5 w-3.5 transition-transform " + (arOppen(g) ? "rotate-0" : "-rotate-90")} />
              </button>
              {arOppen(g) && g.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.to === aktivTo;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={
                      "flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
                      (isActive ? "bg-brand-red text-white" : "text-sidebar-foreground hover:bg-sidebar-accent")
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


function HallbarhetSection({ pathname }: { pathname: string }) {
  const active = pathname.startsWith("/hallbarhet");
  const [open, setOpen] = useState(active);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={
          "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-sans font-semibold transition-colors " +
          (active ? "text-brand-red" : "text-sidebar-foreground hover:bg-sidebar-accent")
        }
        aria-expanded={open}
      >
        <Leaf className="h-4 w-4" />
        <span className="flex-1 text-left">Hållbarhetsstyrning</span>
        <ChevronDown className={"h-4 w-4 transition-transform " + (open ? "rotate-0" : "-rotate-90")} />
      </button>
      {open && (
        <div className="mt-1 ml-3 space-y-0.5 border-l border-sidebar-border pl-2">
          <Link
            to="/hallbarhet"
            className={
              "flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
              (active && !pathname.startsWith("/hallbarhet/uppfoljning") && !pathname.startsWith("/hallbarhet/mal") ? "bg-brand-red text-white" : "text-sidebar-foreground hover:bg-sidebar-accent")
            }
          >
            <Leaf className="h-4 w-4" />
            Hållbarhetsöversikt
          </Link>
          <Link
            to="/hallbarhet/uppfoljning"
            className={
              "flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
              (pathname.startsWith("/hallbarhet/uppfoljning") ? "bg-brand-red text-white" : "text-sidebar-foreground hover:bg-sidebar-accent")
            }
          >
            <Leaf className="h-4 w-4" />
            Uppföljning (test)
          </Link>
          <Link
            to="/hallbarhet/mal"
            className={
              "flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
              (pathname.startsWith("/hallbarhet/mal") ? "bg-brand-red text-white" : "text-sidebar-foreground hover:bg-sidebar-accent")
            }
          >
            <Leaf className="h-4 w-4" />
            Mål med hållbarhet
          </Link>
        </div>
      )}
    </div>
  );
}

function AdminSection({ isAdmin, baraHallbarhet, pathname }: { isAdmin: boolean; baraHallbarhet: boolean; pathname: string }) {
  const permHb = usePermissions();
  const active = pathname.startsWith("/installningar") || pathname.startsWith("/administration");
  const [open, setOpen] = useState(active);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={
          "flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-sans font-semibold transition-colors " +
          (active ? "text-brand-red" : "text-sidebar-foreground hover:bg-sidebar-accent")
        }
        aria-expanded={open}
      >
        <Settings className="h-4 w-4" />
        <span className="flex-1 text-left">Administration</span>
        <ChevronDown className={"h-4 w-4 transition-transform " + (open ? "rotate-0" : "-rotate-90")} />
      </button>
      {open && (
        <div className="mt-1 ml-3 space-y-0.5 border-l border-sidebar-border pl-2">
          {!baraHallbarhet && <><Link
            to="/administration/deadlines"
            className={
              "flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
              (pathname.startsWith("/administration/deadlines")
                ? "bg-brand-red text-white"
                : "text-sidebar-foreground hover:bg-sidebar-accent")
            }
          >
            <CalendarClock className="h-4 w-4" />
            Deadlines
          </Link></>}
          {(isAdmin || permHb.isGranskare) && (
            <Link
              to="/administration/anvandare"
              className={
                "flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
                (pathname.startsWith("/administration/anvandare")
                  ? "bg-brand-red text-white"
                  : "text-sidebar-foreground hover:bg-sidebar-accent")
              }
            >
              <UserPlus className="h-4 w-4" />
              Användare och behörigheter
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/administration/dokument"
              className={
                "flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
                (pathname.startsWith("/administration/dokument")
                  ? "bg-brand-red text-white"
                  : "text-sidebar-foreground hover:bg-sidebar-accent")
              }
            >
              <FileText className="h-4 w-4" />
              Dokument
            </Link>
          )}
          {isAdmin && <Link
            to="/administration/handelselogg"
            className={"flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
              (pathname.startsWith("/administration/handelselogg") ? "bg-primary text-primary-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent")}
          ><History className="h-4 w-4" />Händelselogg</Link>}
          {permHb.arHallbarhetsansvarig && (
            <Link
              to="/administration/hallbarhet"
              className={
                "flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
                (pathname.startsWith("/administration/hallbarhet")
                  ? "bg-brand-red text-white"
                  : "text-sidebar-foreground hover:bg-sidebar-accent")
              }
            >
              <Leaf className="h-4 w-4" />
              Hållbarhet och KPI:er
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/administration/arsskifte"
              className={
                "flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
                (pathname.startsWith("/administration/arsskifte")
                  ? "bg-brand-red text-white"
                  : "text-sidebar-foreground hover:bg-sidebar-accent")
              }
            >
              <CalendarSync className="h-4 w-4" />
              Årsskifte
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/lanseringsstatus"
              className={
                "flex items-center gap-3 rounded-md px-3 py-1.5 text-sm font-sans font-medium transition-colors " +
                (pathname.startsWith("/lanseringsstatus")
                  ? "bg-brand-red text-white"
                  : "text-sidebar-foreground hover:bg-sidebar-accent")
              }
            >
              <CalendarSync className="h-4 w-4" />
              Lanseringsstatus
            </Link>
          )}
        </div>
      )}
    </div>
  );
}


