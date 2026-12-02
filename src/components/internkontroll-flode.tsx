import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, Check, ChevronDown, ClipboardCheck, FileBarChart, Gavel, ListChecks, Repeat, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePermissions } from "@/hooks/use-permissions";
import { IK_FLODE, type IkFlodeId } from "@/lib/ik-process";
import { cn } from "@/lib/utils";

const IKON = { identifiera: Search, beslut: Gavel, planera: ListChecks, kontrollera: ClipboardCheck, atgarda: ShieldCheck, "folja-upp": FileBarChart };

export function InternkontrollFlode({ ids }: { ids?: readonly IkFlodeId[] }) {
  const [oppet, setOppet] = useState<IkFlodeId | null>(null);
  const perm = usePermissions();
  const stegLista = IK_FLODE.filter((steg) => !ids || ids.includes(steg.id));
  return (
    <section aria-labelledby="ik-flode-rubrik" className="space-y-6 border-t border-border py-8 md:py-10">
      <div>
        <p className="text-sm font-semibold text-brand-teal">Från risk till förbättring</p>
        <h2 id="ik-flode-rubrik" className="mt-1 font-sans text-2xl font-bold">Arbetet, steg för steg</h2>
        <p className="mt-2 max-w-3xl text-base leading-relaxed text-muted-foreground">Vem gör vad, när och var i Rodret?</p>
      </div>
      <ol className="space-y-2">
        {stegLista.map((steg, i) => {
          const Ikon = IKON[steg.id];
          const arOppet = oppet === steg.id;
          const farOppna = !steg.kraverIkAnsvarig || perm.arIkAnsvarig;
          return <li key={steg.id}>
            <div className={cn("overflow-hidden rounded-lg border bg-card shadow-sm", arOppet ? "border-brand-teal/40" : "border-border")}>
              <Button id={`ik-flode-val-${steg.id}`} variant="ghost" aria-expanded={arOppet} aria-controls={`ik-flode-${steg.id}`} onClick={() => setOppet(arOppet ? null : steg.id)} className="h-auto min-h-20 w-full justify-start gap-4 rounded-none px-4 py-5 text-left whitespace-normal sm:px-6">
                <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-lg", arOppet ? "bg-brand-teal/12 text-brand-teal" : "bg-muted text-muted-foreground")}><Ikon className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1"><span className="block font-sans text-base font-bold sm:text-lg">{IK_FLODE.indexOf(steg) + 1}. {steg.rubrik}</span><span className="mt-1 block text-sm font-normal text-muted-foreground">{steg.kort}</span></span>
                <ChevronDown className={cn("h-5 w-5 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none", arOppet && "rotate-180")} />
              </Button>
              {arOppet && <div id={`ik-flode-${steg.id}`} className="space-y-6 border-t border-border px-5 py-6 sm:px-6 md:px-8">
                <p className="max-w-4xl text-base leading-relaxed">{steg.varfor}</p>
                <dl className="grid gap-4 border-y border-border py-5 sm:grid-cols-2">
                  <div><dt className="text-sm font-bold text-brand-teal">Vem?</dt><dd className="mt-1 text-sm leading-relaxed">{steg.vem}</dd></div>
                  <div><dt className="text-sm font-bold text-brand-teal">När?</dt><dd className="mt-1 text-sm leading-relaxed">{steg.nar}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-sm font-bold text-brand-teal">Var i Rodret?</dt><dd className="mt-1 text-sm leading-relaxed">{steg.var}</dd></div>
                </dl>
                <div><h3 className="text-base font-bold">Så gör du</h3><ul className="mt-3 space-y-3">{steg.gora.map((text) => <li key={text} className="flex items-start gap-3 text-sm leading-relaxed"><Check className="mt-1 h-4 w-4 shrink-0 text-brand-teal" /><span>{text}</span></li>)}</ul></div>
                <div className="border-l-2 border-brand-teal pl-4"><h3 className="text-sm font-bold">Vad händer sedan?</h3><p className="mt-1 text-sm leading-relaxed">{steg.sedan}</p></div>
                <p className="rounded-md bg-muted/60 px-4 py-3 text-sm leading-relaxed"><span className="font-bold">Bra att veta: </span>{steg.tankPa}</p>
                <div className="flex flex-wrap items-center gap-3">
                  {farOppna ? <Button asChild><Link to={steg.lank} search={{ vy: "plan" }}>{steg.lanktext}<ArrowRight className="h-4 w-4" /></Link></Button> : <Button asChild variant="outline"><Link to="/intern-kontroll/foljupp" search={{ vy: "plan" }}>Se riskernas hantering<ArrowRight className="h-4 w-4" /></Link></Button>}
                  {stegLista[i + 1] && <Button variant="ghost" onClick={() => { const nasta = stegLista[i + 1]; if (!nasta) return; setOppet(nasta.id); requestAnimationFrame(() => document.getElementById(`ik-flode-val-${nasta.id}`)?.scrollIntoView({ block: "start" })); }}>Nästa steg<ArrowDown className="h-4 w-4" /></Button>}
                </div>
              </div>}
            </div>
            {i < stegLista.length - 1 && <div className="flex h-6 items-center pl-9 sm:pl-11" aria-hidden><ArrowDown className="h-4 w-4 text-brand-teal/60" /></div>}
          </li>;
        })}
      </ol>
      <div className="flex items-start gap-3 border-l-2 border-brand-teal pl-4 text-sm leading-relaxed"><Repeat className="mt-1 h-5 w-5 shrink-0 text-brand-teal" /><p><span className="font-bold">Ett återkommande arbete.</span> En kontroll undersöker om något fungerar. En åtgärd förändrar det som behöver bli bättre. Erfarenheterna följer med till nästa års riskinventering.</p></div>
    </section>
  );
}