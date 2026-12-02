import { createFileRoute } from "@tanstack/react-router";

// Anropas en gång per dygn av databasens schemaläggare. Kräver den hemliga nyckeln i x-cron-nyckel.
export const Route = createFileRoute("/api/public/hooks/kundenkat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const given = request.headers.get("x-cron-nyckel");
        if (!given) return new Response("Unauthorized", { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin.from("cron_nyckel").select("nyckel").eq("namn", "kundenkat").maybeSingle();
        if (!data || data.nyckel !== given) return new Response("Unauthorized", { status: 401 });
        const { korKundenkatHamtning } = await import("@/lib/kundenkat.server");
        const svar = await korKundenkatHamtning(supabaseAdmin);
        return Response.json(svar);
      },
    },
  },
});
