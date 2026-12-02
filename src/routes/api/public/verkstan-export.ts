import { createFileRoute } from "@tanstack/react-router";
import { exportMethodNotAllowed, exportPreflight, handleVerkstanExport } from "@/lib/verkstan-export.server";

export const Route = createFileRoute("/api/public/verkstan-export")({
  server: {
    handlers: {
      OPTIONS: () => exportPreflight(),
      POST: () => exportMethodNotAllowed(),
      PUT: () => exportMethodNotAllowed(),
      PATCH: () => exportMethodNotAllowed(),
      DELETE: () => exportMethodNotAllowed(),
      GET: ({ request }) => handleVerkstanExport(request, process.env["VERKSTAN_EXPORT_KEY"], async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        return supabaseAdmin;
      }),
    },
  },
});