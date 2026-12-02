import { useLocation, useRouter } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { foraldraSida, harTidigareSteg } from "@/lib/tillbaka";

/** Tillbaka ett steg: föregående sida i Rodret, annars sidan ovanför. */
export function TillbakaKnapp() {
  const router = useRouter();
  const location = useLocation();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        if (harTidigareSteg(router.history.location.state)) router.history.back();
        else router.history.push(foraldraSida(location.pathname));
      }}
    >
      <ArrowLeft className="mr-1.5 h-4 w-4" />
      Tillbaka
    </Button>
  );
}
