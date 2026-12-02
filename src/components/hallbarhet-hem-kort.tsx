import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowRight, ArrowUp, Leaf } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { kpiMetaQuery, kpiVardenQuery, formateraVarde, periodEtikett, tidsnyckel, trend, type KpiVarde } from "@/lib/hallbarhet-varden";

export function HallbarhetHemKort({ ar }: { ar: number }) {
  const meta = useQuery(kpiMetaQuery);
  const varden = useQuery(kpiVardenQuery);
  const mal = useQuery({
    queryKey: ["hem-hallbarhet-mal", ar],
    queryFn: async () => {
      const { count } = await supabase
        .from("verksamhetsmal")
        .select("id", { count: "exact", head: true })
        .eq("ar", ar)
        .or("hallbarhetsomrade_id.not.is.null,hallbarhetsomrade2_id.not.is.null");
      return count ?? 0;
    },
  });

  const kpier = meta.data ?? [];
  const alla = varden.data ?? [];
  const matta = kpier.filter((k) => alla.some((v) => v.kpi_id === k.id)).length;

  let storst: { text: string; senast: KpiVarde; forra: KpiVarde; diff: number; bra: boolean; enhet: string | null } | null = null;
  for (const k of kpier) {
    const s = alla.filter((v) => v.kpi_id === k.id && v.niva === "bolag").sort((a, b) => tidsnyckel(a).localeCompare(tidsnyckel(b)));
    if (s.length < 2) continue;
    const t = trend(s, k.riktning);
    if (t.diff == null || Math.abs(t.diff) < 0.05) continue;
    const rel = Math.abs(t.diff) / Math.max(Math.abs(s[s.length - 2].varde), 1);
    const nuv = storst ? Math.abs(storst.diff) / Math.max(Math.abs(storst.forra.varde), 1) : -1;
    if (rel > nuv) storst = { text: k.text, senast: s[s.length - 1], forra: s[s.length - 2], diff: t.diff, bra: t.trend === "battre", enhet: k.enhet_for_varde };
  }

  const ingenData = !mal.data && matta === 0;
  const Pil = storst ? (storst.diff > 0 ? ArrowUp : ArrowDown) : ArrowRight;

  return (
    <section className="mb-6 rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-green/12 text-brand-green"><Leaf className="h-4 w-4" /></span>
        <h2 className="font-sans text-base font-extrabold">Hållbarheten just nu</h2>
      </div>
      {ingenData ? (
        <p className="font-serif text-sm text-muted-foreground">Hållbarhetsuppföljningen är på väg igång.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <div className="font-sans text-2xl font-extrabold">{mal.data ?? 0}</div>
              <div className="text-xs text-muted-foreground">mål med hållbarhetskoppling {ar}</div>
            </div>
            <div>
              <div className="font-sans text-2xl font-extrabold">{matta} <span className="text-base font-semibold text-muted-foreground">av {kpier.length}</span></div>
              <div className="text-xs text-muted-foreground">mått mäts</div>
            </div>
          </div>
          {storst && (
            <p className="mt-3 flex items-center gap-1.5 font-serif text-sm">
              <Pil className={"h-4 w-4 shrink-0 " + (storst.bra ? "text-brand-green" : "text-brand-red")} />
              <span>
                {storst.text}: {formateraVarde(storst.senast.varde, storst.enhet)},{" "}
                {storst.diff > 0 ? "plus" : "minus"} {formateraVarde(Math.abs(storst.diff), storst.enhet)} sedan {periodEtikett(storst.forra)}.
              </span>
            </p>
          )}
        </>
      )}
      <Link to="/hallbarhet" className="mt-3 inline-block font-sans text-sm font-semibold text-brand-teal hover:underline">
        Se hela hållbarhetsöversikten
      </Link>
    </section>
  );
}
