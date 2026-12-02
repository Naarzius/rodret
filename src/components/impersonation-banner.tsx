import { Eye, X } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useImpersonation } from "@/lib/impersonation";
import { usePermissions } from "@/hooks/use-permissions";
import { Button } from "@/components/ui/button";

/**
 * Sticky banner som alltid syns när en admin tittar som någon annan.
 * Utan den är det lätt att glömma vilket läge man är i.
 */
export function ImpersonationBanner() {
  const { viewAs, stopImpersonation } = useImpersonation();
  const perm = usePermissions();
  const navigate = useNavigate();

  if (!viewAs || !perm.isRealAdmin) return null;

  return (
    <div className="sticky top-0 z-50 border-b border-amber-300 bg-amber-100/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-3 px-4 py-2">
        <span className="flex items-center gap-2 text-sm font-semibold text-amber-950">
          <Eye className="h-4 w-4 shrink-0" />
          Du ser verktyget som{" "}
          <span className="rounded bg-amber-200 px-1.5 py-0.5">
            {viewAs.namn ?? viewAs.epost ?? "okänd användare"}
          </span>
        </span>
        <span className="hidden font-serif text-xs text-amber-900 sm:inline">
          Behörigheter, enheter och låsta vyer visas som för den personen. Ändringar sparas som ditt eget konto.
        </span>
        <Button
          size="sm"
          variant="outline"
          className="ml-auto border-amber-400 bg-white/70 text-amber-950 hover:bg-white"
          onClick={() => {
            stopImpersonation();
            navigate({ to: "/hem" });
          }}
        >
          <X className="mr-1 h-3.5 w-3.5" />
          Avsluta visa som
        </Button>
      </div>
    </div>
  );
}
