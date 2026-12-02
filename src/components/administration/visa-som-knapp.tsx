import { Eye } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useImpersonation } from "@/lib/impersonation";
import { usePermissions } from "@/hooks/use-permissions";

/** Startar "Visa som"-läget för en användare (endast admin). */
export function VisaSomKnapp({
  userId,
  namn,
  epost,
}: {
  userId: string;
  namn: string | null;
  epost: string | null;
}) {
  const { startImpersonation, viewAs } = useImpersonation();
  const perm = usePermissions();
  const navigate = useNavigate();

  if (!perm.isRealAdmin) return null;
  if (userId === perm.realUserId) return null;

  const aktiv = viewAs?.userId === userId;

  return (
    <Button
      size="sm"
      variant="ghost"
      className="text-muted-foreground hover:text-foreground"
      disabled={aktiv}
      onClick={() => {
        startImpersonation({ userId, namn, epost });
        toast.success(`Visar verktyget som ${namn ?? epost ?? "användaren"}`);
        navigate({ to: "/hem" });
      }}
    >
      <Eye className="mr-1 h-3.5 w-3.5" />
      {aktiv ? "Visas nu" : "Visa som"}
    </Button>
  );
}
