import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useScope } from "@/lib/scope-context";
import { inomEnhetsvy } from "@/lib/enhet-scope";

/** Never leave an opened unit record actionable beneath another unit's label. */
export function useEnhetsvy(enhetId: string | null | undefined, to: "/mal" | "/malverkstan" | "/intern-kontroll/riskanalys" | "/intern-kontroll/planer" | "/intern-kontroll/kontrollmoment") {
  const { scopedEnhetIds, loading } = useScope();
  const navigate = useNavigate();
  const matchar = !loading && inomEnhetsvy(enhetId, scopedEnhetIds);
  useEffect(() => {
    if (!loading && enhetId && !matchar) void navigate({ to, replace: true });
  }, [loading, enhetId, matchar, navigate, to]);
  return matchar;
}