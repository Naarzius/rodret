import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { TEST_DOMAN } from "@/lib/test-anvandare";

const InviteInput = z.object({
  epost: z.string().email(),
  namn: z.string().min(1).max(200),
});

const RoleInput = z.object({
  user_id: z.string().uuid(),
  admin: z.boolean(),
});

const SystemRoleInput = z.object({
  user_id: z.string().uuid(),
  role: z.enum(["admin", "controller", "ledning", "internkontroll_ansvarig", "hallbarhet_ansvarig"]),
  enabled: z.boolean(),
});

async function assertAdmin(ctx: { supabase: import("@supabase/supabase-js").SupabaseClient; userId: string }) {
  const { data, error } = await ctx.supabase.rpc("has_role", {
    _user_id: ctx.userId,
    _role: "admin",
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Endast administratörer får utföra detta.");
}

export const inviteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => InviteInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: befintlig } = await supabaseAdmin
      .from("profiles")
      .select("id")
      .ilike("epost", data.epost)
      .maybeSingle();
    if (befintlig) return { ok: true, user_id: befintlig.id, fanns: true };
    // Inget mejl: kontot skapas färdigt och kopplas när personen loggar in med Microsoft.
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.epost,
      email_confirm: true,
      user_metadata: { namn: data.namn, full_name: data.namn },
    });
    if (error) throw new Error(error.message);
    const id = created.user?.id ?? null;
    if (id) {
      await supabaseAdmin
        .from("profiles")
        .upsert({ id, namn: data.namn, epost: data.epost }, { onConflict: "id" });
    }
    return { ok: true, user_id: id, fanns: false };
  });

export const andraAnvandarnamn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ user_id: z.string().uuid(), namn: z.string().trim().min(1).max(200) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { medLoggContext } = await import("./handelselogg.server");
    const { error } = await medLoggContext(context.supabase).rpc("admin_andra_profilnamn", {
      _user_id: data.user_id,
      _namn: data.namn,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setAdminRoll = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => RoleInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { medLoggContext } = await import("./handelselogg.server");
    const { error } = await medLoggContext(context.supabase).rpc("satt_systemroll_loggad", { _user_id: data.user_id, _role: "admin", _enabled: data.admin });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setSystemRoll = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => SystemRoleInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { medLoggContext } = await import("./handelselogg.server");
    const { error } = await medLoggContext(context.supabase).rpc("satt_systemroll_loggad", { _user_id: data.user_id, _role: data.role, _enabled: data.enabled });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ── Testanvändare ──────────────────────────────────────────────────────── */

const TestUserInput = z.object({
  namn: z.string().min(1).max(200),
  anvandarnamn: z.string().min(2).max(40).regex(/^[a-z0-9.-]+$/, "Endast små bokstäver, siffror, punkt och bindestreck."),
  losenord: z.string().min(8).max(72),
  enhet_id: z.string().uuid().nullable(),
  enhet_roll: z.enum(["enhetschef", "vice_chef", "medarbetare", "lasare"]),
  system_roller: z.array(z.enum(["admin", "controller", "ledning", "internkontroll_ansvarig"])).default([]),
  affarsplan: z.boolean().default(false),
});

export const skapaTestanvandare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => TestUserInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const epost = `${data.anvandarnamn}@${TEST_DOMAN}`;

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: epost,
      password: data.losenord,
      email_confirm: true,
      user_metadata: { namn: data.namn, is_test: true },
    });
    if (error) throw new Error(error.message);
    const userId = created.user?.id;
    if (!userId) throw new Error("Kontot kunde inte skapas.");

    // Profilen skapas av trigger – säkerställ namn/epost ändå.
    await supabaseAdmin.from("profiles").upsert(
      { id: userId, namn: data.namn, epost },
      { onConflict: "id" },
    );

    if (data.enhet_id) {
      const { medLoggContext } = await import("./handelselogg.server");
      const { error: behError } = await medLoggContext(context.supabase)
        .from("enhet_behorighet")
        .insert({ user_id: userId, enhet_id: data.enhet_id, roll: data.enhet_roll });
      if (behError) throw new Error(behError.message);
    }

    if (data.system_roller.length > 0) {
      const { medLoggContext } = await import("./handelselogg.server");
      for (const role of data.system_roller) {
        const { error } = await medLoggContext(context.supabase).rpc("satt_systemroll_loggad", { _user_id: userId, _role: role, _enabled: true });
        if (error) throw new Error(error.message);
      }
    }

    if (data.affarsplan) {
      const { error: gruppError } = await context.supabase
        .from("affarsplan_grupp")
        .upsert({ user_id: userId, tillagd_av: context.userId }, { onConflict: "user_id" });
      if (gruppError) throw new Error(gruppError.message);
    }

    return { ok: true, user_id: userId, epost };
  });

export const raderaTestanvandare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ user_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.user_id === context.userId) throw new Error("Du kan inte radera ditt eget konto.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: user, error: getError } = await supabaseAdmin.auth.admin.getUserById(data.user_id);
    if (getError) throw new Error(getError.message);
    if (!user.user?.email?.endsWith(`@${TEST_DOMAN}`)) {
      throw new Error("Endast testkonton kan raderas här.");
    }

    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.user_id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Raderar ett konto helt. Bara admin, aldrig sitt eget. Skapat innehåll finns kvar. */
export const raderaAnvandare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ user_id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.user_id === context.userId) throw new Error("Du kan inte ta bort ditt eget konto.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.user_id);
    if (error) {
      console.error("raderaAnvandare", error);
      throw new Error("Kontot kunde inte tas bort. Försök igen eller kontakta support.");
    }
    return { ok: true };
  });
