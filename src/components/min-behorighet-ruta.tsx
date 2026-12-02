import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Info, X } from "lucide-react";
import { usePermissions } from "@/hooks/use-permissions";
import { fetchAllaBehorigheter, fetchOrganisationsenheter } from "@/lib/data";

/**
 * Välkomstruta på Hem för personer som inte är chef: vad man får göra,
 * vilken enhet man tillhör och vem man frågar om mer behörighet.
 * Visas tills den stängs (sparas per användare).
 */
export function MinBehorighetRuta() {
  const perm = usePermissions();
  const [dold, setDold] = useState(true);
  const nyckel = perm.userId ? `rodret.behorighet-ruta.${perm.userId}` : null;

  useEffect(() => {
    if (!nyckel) return;
    try {
      setDold(localStorage.getItem(nyckel) === "1");
    } catch {
      setDold(false);
    }
  }, [nyckel]);

  const beh = useQuery({ queryKey: ["behorigheter-alla"], queryFn: fetchAllaBehorigheter });
  const orgs = useQuery({ queryKey: ["organisationsenhet"], queryFn: fetchOrganisationsenheter });

  if (perm.loading || dold || perm.arChef || perm.isAdmin) return null;

  const mina = (beh.data ?? []).filter((b) => b.user_id === perm.userId);
  const enhet = mina[0] ? (orgs.data ?? []).find((o) => o.id === mina[0].enhet_id) : undefined;
  const b = mina[0] as (typeof mina)[number] & {
    kan_redigera_mal?: boolean;
    kan_internkontroll?: boolean;
    kan_se_hela_org?: boolean;
  } | undefined;

  const stang = () => {
    setDold(true);
    try {
      if (nyckel) localStorage.setItem(nyckel, "1");
    } catch {
      /* ignorera */
    }
  };

  const HB = "Du arbetar med hållbarhetsområden, nyckeltal och mätvärden under Hållbarhet.";
  const punkter: string[] = [];
  if (b) {
    punkter.push(
      b.roll === "lasare"
        ? "Du kan läsa mål, aktiviteter och uppföljning."
        : "Du kan föra in mätvärden, kommentera mål och bocka av dina aktiviteter.",
    );
    if (b.kan_redigera_mal) punkter.push("Du får registrera och ändra mål.");
    if (b.kan_internkontroll) punkter.push("Du får arbeta med internkontrollen.");
    punkter.push(
      perm.serHelaObo
        ? "Du kan läsa hela Organisationen."
        : "Du ser din egen enhet och enheterna under den.",
    );
    if (perm.arHallbarhetsansvarig) punkter.push(HB);
    punkter.push("Du har en egen do-board och ser teamets gemensamma do-board.");
  } else if (perm.serHelaObo || perm.arIkAnsvarig || perm.arHallbarhetsansvarig) {
    punkter.push("Du kan läsa hela Organisationen.");
    if (perm.isGranskare) punkter.push("Du kan granska mål som skickats in.");
    if (perm.arIkAnsvarig) punkter.push("Du ser internkontrollen för hela Organisationen.");
    if (perm.arHallbarhetsansvarig) punkter.push(HB);
    punkter.push("Du har en egen do-board.");
  }

  const chef = enhet?.chef;

  return (
    <div className="relative mb-6 rounded-xl border border-border bg-card px-5 py-4 pr-12 shadow-sm">
      <button
        type="button"
        onClick={stang}
        aria-label="Stäng"
        className="absolute right-3 top-3 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex items-start gap-3">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-red" />
        <div className="text-sm">
          <div className="font-sans font-semibold">
            {enhet ? `Du är med i teamet för ${enhet.namn}` : "Så här kan du använda Rodret"}
          </div>
          {punkter.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 font-serif text-muted-foreground">
              {punkter.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 font-serif text-muted-foreground">
              Du har ännu inte kopplats till någon enhet. Kontakta din chef eller en administratör.
            </p>
          )}
          <p className="mt-2 font-serif text-muted-foreground">
            Behöver du mer behörighet? Fråga {chef ? <span className="font-semibold">{chef}</span> : "din chef"} eller
            en administratör.
          </p>
        </div>
      </div>
    </div>
  );
}
