import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const Route = createFileRoute("/api/public/hooks/notiser")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const given = request.headers.get("x-notis-nyckel");
        if (!given || given.length > 256) return new Response("Unauthorized", { status: 401 });
        // The service client here reads only the private callback credential before authorization.
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: settings } = await supabaseAdmin.from("notis_mejl_installning").select("nyckel, aktiv").eq("id", true).maybeSingle();
        if (!settings?.aktiv) return new Response("Unauthorized", { status: 401 });
        const a = new TextEncoder().encode(given);
        const b = new TextEncoder().encode(settings.nyckel);
        if (a.length !== b.length || !timingSafeEqual(a, b)) return new Response("Unauthorized", { status: 401 });
        if (!z.object({}).strict().safeParse(await request.json().catch(() => null)).success) return new Response("Bad request", { status: 400 });
        try {
          const { levereraNotisMejl } = await import("@/lib/notis-mejl.server");
          return Response.json(await levereraNotisMejl(supabaseAdmin));
        } catch {
          return Response.json({ error: "Leveransen försöks igen senare." }, { status: 503 });
        }
      },
    },
  },
});