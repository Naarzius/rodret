import { supabase } from "@/integrations/supabase/client";
import { useDelomraden, kanRedigeraDelomradesMal } from "@/lib/delomraden";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useImpersonation } from "@/lib/impersonation";
import {
  fetchAllaBehorigheter,
  fetchOrganisationsenheter,
  harvestAccessibleEnheter,
  harvestChefEnheter,
  harvestIkEnheter,
  harvestMalEnheter,
  isAdmin,
  isGranskare,
  isIkAnsvarig,
  isHallbarhetsansvarig,
} from "@/lib/data";


export function usePermissions() {
  const { user, loading: authLoading } = useAuth();
  const { viewAs } = useImpersonation();
  const realUserId = user?.id;

  const realAdmin = useQuery({
    queryKey: ["is-admin", realUserId],
    queryFn: () => (realUserId ? isAdmin(realUserId) : Promise.resolve(false)),
    enabled: !!realUserId,
  });

  // "Visa som" är endast tillåtet för riktiga admins.
  const impersonatedId = realAdmin.data && viewAs ? viewAs.userId : undefined;
  const userId = impersonatedId ?? realUserId;

  const admin = useQuery({
    queryKey: ["is-admin", userId],
    queryFn: () => (userId ? isAdmin(userId) : Promise.resolve(false)),
    enabled: !!userId,
  });

  const granskare = useQuery({
    queryKey: ["is-granskare", userId],
    queryFn: () => (userId ? isGranskare(userId) : Promise.resolve(false)),
    enabled: !!userId,
  });

  const ikAnsvarig = useQuery({
    queryKey: ["is-ik-ansvarig", userId],
    queryFn: () => (userId ? isIkAnsvarig(userId) : Promise.resolve(false)),
    enabled: !!userId,
  });

  const controller = useQuery({
    queryKey: ["is-controller", userId],
    queryFn: async () => {
      if (!userId) return false;
      const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "controller" });
      return !error && data === true;
    },
    enabled: !!userId,
  });

  const ikBeslutsansvarig = useQuery({
    queryKey: ["is-ik-beslutsansvarig", userId],
    queryFn: async () => {
      if (!userId) return false;
      const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "internkontroll_ansvarig" });
      return !error && data === true;
    },
    enabled: !!userId,
  });


  const hbAnsvarig = useQuery({
    queryKey: ["is-hb-ansvarig", userId],
    queryFn: () => (userId ? isHallbarhetsansvarig(userId) : Promise.resolve(false)),
    enabled: !!userId,
  });

  const ledning = useQuery({
    queryKey: ["is-ledning", userId],
    queryFn: async () => {
      if (!userId) return false;
      const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "ledning" });
      return !!data;
    },
    enabled: !!userId,
  });

  const helaObo = useQuery({
    queryKey: ["ser-hela-org", userId],
    queryFn: async () => {
      if (!userId) return false;
      const { data } = await supabase.rpc("ser_hela_org", { _user_id: userId });
      return !!data;
    },
    enabled: !!userId,
  });

  const orgs = useQuery({
    queryKey: ["organisationsenhet"],
    queryFn: fetchOrganisationsenheter,
  });

  const behorigheter = useQuery({
    queryKey: ["behorigheter-alla"],
    queryFn: fetchAllaBehorigheter,
    enabled: !!userId,
  });

  const isAdminUser = admin.data ?? false;
  const isGranskareUser = granskare.data ?? false;
  const mina = (behorigheter.data ?? []).filter((b) => b.user_id === userId);
  const delomraden = useDelomraden();
  const minaDelomraden = (delomraden.data ?? []).filter((d) => d.ansvarig_user_id === userId && mina.some((b) => b.roll !== "lasare" && harvestAccessibleEnheter([b], orgs.data ?? [], false).has(d.enhet_id)));
  const accessibleIds = harvestAccessibleEnheter(mina, orgs.data ?? [], isAdminUser);
  const malIds = harvestMalEnheter(mina, orgs.data ?? [], isAdminUser);
  const ikIds = harvestIkEnheter(mina, orgs.data ?? [], isAdminUser);
  const chefIds = harvestChefEnheter(mina, orgs.data ?? [], isAdminUser);

  return {
    /** Effektiv användare – den vy man ser (kan vara en "visa som"-användare). */
    userId,
    /** Den faktiskt inloggade användaren. */
    realUserId,
    /** True när admin tittar som någon annan. */
    isImpersonating: !!impersonatedId,
    /** Admin enligt det riktiga kontot (styr vem som får använda "Visa som"). */
    isRealAdmin: realAdmin.data ?? false,
    isAdmin: isAdminUser,
    isGranskare: isGranskareUser,
    /** Controller – får skriva budgetkommentarer för alla enheter (inget annat). */
    arController: controller.data ?? false,
    /** Ser alla enheter (chef, vice chef, systemroll, Strateggruppen eller utökad läsbehörighet). */
    serHelaObo: isAdminUser || isGranskareUser || (helaObo.data ?? false),
    /** Verksamhetsstrateg/internkontrollansvarig eller admin – ser koncernvy och årsavslut. */
    arIkAnsvarig: isAdminUser || (ikAnsvarig.data ?? false),

    /** Hållbarhetsansvarig eller admin – redigerar hållbarhetsstrategin och mätvärden. */
    arHallbarhetsansvarig: isAdminUser || (hbAnsvarig.data ?? false),

    /** Får se hållbarhetsmodulen: admin, hållbarhetsansvarig eller ledning (läsning). */
    serHallbarhet: isAdminUser || (hbAnsvarig.data ?? false) || (ledning.data ?? false),
    /** True medan behörigheten för hållbarhetsmodulen fortfarande läses in. */
    hallbarhetLaddar: hbAnsvarig.isLoading || ledning.isLoading || admin.isLoading,
    accessibleEnhetIds: accessibleIds,
    /** Enheter där man får registrera/redigera mål. */
    malEnhetIds: malIds,
    minaDelomraden,
    kanSkapaMalPaEnhet: (enhetId: string) =>
      isAdminUser || malIds.has(enhetId) || minaDelomraden.some((d) => d.enhet_id === enhetId),
    kanRedigeraMalI: (enhetId: string | null | undefined, delomradeId?: string | null) =>
      kanRedigeraDelomradesMal(!!enhetId && (isAdminUser || malIds.has(enhetId)), userId, enhetId, delomradeId, minaDelomraden),
    /** Enheter där man får arbeta med internkontrollen. */
    ikEnhetIds: ikIds,
    /** Enheter där man är enhetschef. */
    chefEnhetIds: chefIds,
    /** True om man är enhetschef någonstans (eller admin). */
    arChef: isAdminUser || chefIds.size > 0,
    /** Enheter användaren har direkt behörighet på (utan ärvda underenheter). */
    egnaEnhetIds: mina.map((b) => b.enhet_id),
    /** Enheten man ska landa på: där man är chef (huvudansvarig först), annars sin högsta egna enhet. */
    hemEnhetId: (() => {
      const nivå = (id: string) => (orgs.data ?? []).find((o) => o.id === id)?.niva ?? 99;
      const rang = (b: (typeof mina)[number]) =>
        (b.roll === "enhetschef" ? 0 : b.roll === "vice_chef" ? 2 : 4) + (b.huvudansvarig ? 0 : 1);
      const sorterade = [...mina].sort((a, b) => rang(a) - rang(b) || nivå(a.enhet_id) - nivå(b.enhet_id));
      return sorterade[0]?.enhet_id ?? null;
    })(),
    canManageEnhet: (enhetId: string | null | undefined) =>
      !!enhetId && (isAdminUser || accessibleIds.has(enhetId)),
    /** Får registrera och redigera mål på enheten. */
    kanRedigeraMal: (enhetId: string | null | undefined) =>
      !!enhetId && (isAdminUser || malIds.has(enhetId)),
    /** Får utföra internkontroll på enheten. */
    kanInternkontroll: (enhetId: string | null | undefined) =>
      !!enhetId && (isAdminUser || (ikBeslutsansvarig.data ?? false) || ikIds.has(enhetId)),
    /** Är enhetschef (eller admin) på enheten. */
    arEnhetschef: (enhetId: string | null | undefined) =>
      !!enhetId && (isAdminUser || chefIds.has(enhetId)),

    loading:
      authLoading ||
      (!!realUserId && realAdmin.isLoading) ||
      (!!userId && (admin.isLoading || granskare.isLoading || helaObo.isLoading || ikAnsvarig.isLoading || ikBeslutsansvarig.isLoading || orgs.isLoading || behorigheter.isLoading)),
  };
}
