import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Rodret | Organisationen:s verksamhetsstyrning" },
    { name: "description", content: "Planera och följ upp Organisationen:s verksamhet i Rodret." },
    { property: "og:title", content: "Rodret | Organisationen:s verksamhetsstyrning" },
    { property: "og:description", content: "Planera och följ upp Organisationen:s verksamhet i Rodret." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: IndexRedirect,
});

function IndexRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) { navigate({ to: "/auth", replace: true }); return; }
    let cancelled = false;
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      navigate({ to: data.session ? "/hem" : "/auth", replace: true });
    });
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <p className="font-hand text-2xl text-brand-red">Laddar Rodret…</p>
    </div>
  );
}
