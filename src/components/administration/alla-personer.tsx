import { useQuery } from "@tanstack/react-query";
import * as XLSX from "xlsx";
import { Download } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  fetchProfiler, fetchAllaBehorigheter, fetchAllaRoller, fetchAffarsplanGrupp, fetchEnheter,
} from "@/lib/data";

const SYSTEMROLL: Record<string, string> = {
  admin: "Administratör",
  controller: "Controller",
  ledning: "Ledning",
  internkontroll_ansvarig: "Internkontrollansvarig",
  hallbarhet_ansvarig: "Hållbarhetsansvarig",
};
const ENHETSROLL: Record<string, string> = {
  enhetschef: "Enhetschef",
  vice_chef: "Vice chef",
  medarbetare: "Medarbetare",
  lasare: "Läsare",
};

type Koppling = {
  enhet: string;
  roll: string;
  huvudansvarig: boolean;
  malRedigering: boolean;
  internkontroll: boolean;
};
type Person = {
  id: string;
  namn: string;
  epost: string;
  systemroller: string[];
  affarsplanegrupp: boolean;
  kopplingar: Koppling[];
  niva: string;
  kanGora: string;
};

function beskriv(p: Omit<Person, "niva" | "kanGora">): { niva: string; kanGora: string } {
  if (p.systemroller.includes("Administratör"))
    return { niva: "Administratör", kanGora: "Ser och kan ändra allt i Rodret: användare, perioder, år, deadlines och dokument." };
  const delar: string[] = [];
  let niva = "Ingen behörighet";
  const chef = p.kopplingar.filter((k) => k.roll === "Enhetschef");
  const med = p.kopplingar.filter((k) => k.roll === "Medarbetare");
  const las = p.kopplingar.filter((k) => k.roll === "Läsare");
  if (las.length) { niva = "Läsare"; delar.push("Kan läsa sin enhets mål men inte ändra något."); }
  if (med.length) {
    niva = "Medarbetare";
    delar.push("Ser sin enhets mål och sina egna uppgifter, och bockar av det hen ansvarar för.");
  }
  if (med.some((k) => k.malRedigering)) delar.push("Får extra: redigera mål och aktiviteter.");
  if (p.kopplingar.some((k) => k.internkontroll && k.roll !== "Enhetschef" && k.roll !== "Vice chef")) delar.push("Får extra: arbeta med internkontroll.");
  if (chef.length) {
    niva = "Chef";
    delar.unshift("Registrerar och följer upp mål, skickar in perioder, hanterar sitt team och ser alla enheters mål.");
  }
  if (p.affarsplanegrupp) { niva = niva === "Ingen behörighet" ? "Målgranskare" : niva; delar.push("Granskar och godkänner verksamhetsmål."); }
  const ovr = p.systemroller.filter((r) => r !== "Administratör");
  if (ovr.length) { if (niva === "Ingen behörighet") niva = ovr[0]; delar.push(`Roll i hela Rodret: ${ovr.join(", ")}.`); }
  if (!delar.length) delar.push("Har konto men är inte kopplad till någon enhet – ser nästan ingenting ännu.");
  return { niva, kanGora: delar.join(" ") };
}

export const ROLLTEXT: Record<string, string> = {
  Administratör: "Ser och kan ändra allt i Rodret: användare, perioder, år, deadlines och dokument.",
  Chef: "Registrerar och följer upp mål, skickar in perioder, hanterar sitt team och ser alla enheters mål.",
  Medarbetare: "Ser sin enhets mål och sina egna uppgifter, och bockar av det hen ansvarar för.",
  Läsare: "Kan läsa sin enhets mål men inte ändra något.",
  Målgranskare: "Granskar och godkänner mål.",
  "Ingen behörighet": "Har konto men är inte kopplad till någon enhet och ser nästan ingenting ännu.",
};

export function AllaPersoner() {

  const q = useQuery({
    queryKey: ["behorigheter-alla", "personer"],
    queryFn: async () => {
      const [profiler, beh, roller, grupp, enheter] = await Promise.all([
        fetchProfiler(), fetchAllaBehorigheter(), fetchAllaRoller(), fetchAffarsplanGrupp(), fetchEnheter(),
      ]);
      const enhetNamn = new Map(enheter.map((e) => [e.id, e.namn]));
      const gruppSet = new Set(grupp.map((g) => g.user_id));
      return profiler.map((pr): Person => {
        const bas = {
          id: pr.id,
          namn: pr.namn ?? "(namn saknas)",
          epost: pr.epost ?? "",
          systemroller: roller.filter((r) => r.user_id === pr.id).map((r) => SYSTEMROLL[r.role] ?? r.role),
          affarsplanegrupp: gruppSet.has(pr.id),
          kopplingar: beh
            .filter((b) => b.user_id === pr.id)
            .map((b) => ({
              enhet: enhetNamn.get(b.enhet_id) ?? "Okänd enhet",
              roll: ENHETSROLL[b.roll] ?? b.roll,
              huvudansvarig: !!b.huvudansvarig,
              malRedigering: !!b.kan_redigera_mal,
              internkontroll: !!b.kan_internkontroll,
            }))
            .sort((a, b) => a.enhet.localeCompare(b.enhet, "sv")),
        };
        return { ...bas, ...beskriv(bas) };
      });
    },
  });

  const personer = q.data ?? [];
  const visade = personer;

  const exportera = () => {
    const personblad = visade.map((p) => ({
      Namn: p.namn,
      "E-post": p.epost,
      Nivå: p.niva,
      "Roll i hela Rodret": p.systemroller.join(", "),
      Målgranskare: p.affarsplanegrupp ? "Ja" : "Nej",
      "Chef för": p.kopplingar.filter((k) => k.roll === "Enhetschef").map((k) => k.enhet).join(", "),
      "Medarbetare på": p.kopplingar.filter((k) => k.roll === "Medarbetare").map((k) => k.enhet).join(", "),
      "Läsare på": p.kopplingar.filter((k) => k.roll === "Läsare").map((k) => k.enhet).join(", "),
      "Vad personen kan göra": p.kanGora,
    }));
    const kopplingsblad = visade.flatMap((p) =>
      p.kopplingar.map((k) => ({
        Namn: p.namn,
        "E-post": p.epost,
        Enhet: k.enhet,
        Roll: k.roll,
        Huvudansvarig: k.huvudansvarig ? "Ja" : "Nej",
        "Extra: redigera mål": k.malRedigering || k.roll === "Enhetschef" || k.roll === "Vice chef" ? "Ja" : "Nej",
        "Extra: internkontroll": k.internkontroll || k.roll === "Enhetschef" || k.roll === "Vice chef" ? "Ja" : "Nej",
      })),
    );
    const wb = XLSX.utils.book_new();
    const b1 = XLSX.utils.json_to_sheet(personblad);
    b1["!cols"] = [{ wch: 26 }, { wch: 32 }, { wch: 18 }, { wch: 24 }, { wch: 18 }, { wch: 30 }, { wch: 30 }, { wch: 24 }, { wch: 80 }];
    const b2 = XLSX.utils.json_to_sheet(kopplingsblad);
    b2["!cols"] = [{ wch: 26 }, { wch: 32 }, { wch: 32 }, { wch: 14 }, { wch: 14 }, { wch: 20 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, b1, "Personer");
    XLSX.utils.book_append_sheet(wb, b2, "Enhetskopplingar");
    XLSX.writeFile(wb, `Rodret-personer-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const antal = (n: string) => personer.filter((p) => p.niva === n).length;

  return (
    <div>
        <div className="mb-6 flex flex-wrap items-stretch gap-3">
          <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[["Totalt", personer.length], ["Administratörer", antal("Administratör")], ["Chefer", antal("Chef")],
            ["Medarbetare", antal("Medarbetare")], ["Utan behörighet", antal("Ingen behörighet")]].map(([t, v]) => (
            <Card key={t as string}><CardContent className="p-4">
              <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t}</div>
              <div className="mt-1 font-sans text-2xl font-bold">{v}</div>
            </CardContent></Card>
          ))}
          </div>
          <Button onClick={exportera} disabled={!visade.length} variant="outline" className="h-auto self-stretch">
            <Download className="mr-1.5 h-4 w-4" /> Exportera alla till Excel
          </Button>
        </div>
    </div>
  );
}
