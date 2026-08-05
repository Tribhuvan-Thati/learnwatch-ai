import { createServerFn } from "@tanstack/react-start";

const HYD = "10000000-0000-0000-0000-000000000001";
const DEL = "10000000-0000-0000-0000-000000000002";

const DEMO_USERS = [
  {
    email: "officer@monitor.gov",
    full_name: "Arjun Mehta",
    role: "inspecting_officer" as const,
    institute_id: null,
    classroom_id: null,
  },
  {
    email: "head.hyd@monitor.gov",
    full_name: "Dr. Lakshmi Rao",
    role: "institute_head" as const,
    institute_id: HYD,
    classroom_id: null,
  },
  {
    email: "head.del@monitor.gov",
    full_name: "Dr. Neha Bansal",
    role: "institute_head" as const,
    institute_id: DEL,
    classroom_id: null,
  },
  {
    email: "trainer.hyd.cse@monitor.gov",
    full_name: "Ravi Kumar",
    role: "trainer" as const,
    institute_id: HYD,
    classroom_id: "30000000-0000-0000-0000-000000000001",
  },
  {
    email: "trainer.hyd.civil@monitor.gov",
    full_name: "Sneha Iyer",
    role: "trainer" as const,
    institute_id: HYD,
    classroom_id: "30000000-0000-0000-0000-000000000002",
  },
  {
    email: "trainer.del.cse@monitor.gov",
    full_name: "Imran Sheikh",
    role: "trainer" as const,
    institute_id: DEL,
    classroom_id: "30000000-0000-0000-0000-000000000003",
  },
  {
    email: "trainer.del.ece@monitor.gov",
    full_name: "Priya Nair",
    role: "trainer" as const,
    institute_id: DEL,
    classroom_id: "30000000-0000-0000-0000-000000000004",
  },
];

const PASSWORD = "Demo@12345";

/** Idempotently provisions the fixed set of demo accounts used by the login screen. */
export const ensureDemoUsers = createServerFn({ method: "POST" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const { data: existingProfiles } = await supabaseAdmin.from("profiles").select("id, email");
  const byEmail = new Map((existingProfiles ?? []).map((p) => [p.email, p.id]));

  for (const user of DEMO_USERS) {
    let id = byEmail.get(user.email);

    if (!id) {
      const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
        email: user.email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: user.full_name },
      });
      if (error && !error.message.toLowerCase().includes("already")) throw new Error(error.message);
      id = created?.user?.id;

      if (!id) {
        const { data: list } = await supabaseAdmin.auth.admin.listUsers({ perPage: 200 });
        id = list?.users.find((u) => u.email === user.email)?.id;
      }
      if (!id) continue;
    }

    await supabaseAdmin
      .from("profiles")
      .upsert({ id, email: user.email, full_name: user.full_name }, { onConflict: "id" });

    const { data: role } = await supabaseAdmin
      .from("user_roles")
      .select("id")
      .eq("user_id", id)
      .maybeSingle();

    if (!role) {
      await supabaseAdmin.from("user_roles").insert({
        user_id: id,
        role: user.role,
        institute_id: user.institute_id,
        classroom_id: user.classroom_id,
      });
    }
  }

  return { ok: true };
});
