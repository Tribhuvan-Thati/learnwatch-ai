import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { Building2, Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import indiaMap from "@/assets/india-map.png";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { ensureDemoUsers } from "@/lib/demo.functions";
import {
  DEMO_INSTITUTES,
  DEMO_PASSWORD,
  OFFICER_ACCOUNT,
  homePathFor,
  type AppRole,
} from "@/lib/domain";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sign in — ClassWatch AI Classroom Monitoring" },
      {
        name: "description",
        content:
          "Sign in to ClassWatch AI to monitor trainer presence, student attendance and classroom performance flags across skill training institutes.",
      },
      { property: "og:title", content: "Sign in — ClassWatch AI" },
      {
        property: "og:description",
        content: "AI-powered classroom monitoring for skill training institutes.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const router = useRouter();
  const { session, roleContext } = useAuth();
  const [email, setEmail] = useState(OFFICER_ACCOUNT.email);
  const [mode, setMode] = useState<"officer" | "institute">("officer");
  const [instituteId, setInstituteId] = useState<string | null>(null);
  const [subRole, setSubRole] = useState<"head" | "trainer" | null>(null);
  const [password, setPassword] = useState(DEMO_PASSWORD);

  const institute = DEMO_INSTITUTES.find((i) => i.id === instituteId) ?? null;

  useEffect(() => {
    if (session && roleContext?.role) {
      void router.invalidate().then(() =>
        navigate({
          to: homePathFor(roleContext.role, roleContext.instituteId),
          replace: true,
        }),
      );
    }
  }, [session, roleContext, navigate, router]);

  const signIn = useMutation({
    mutationFn: async () => {
      await ensureDemoUsers();
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      const userId = data.user?.id;
      if (!userId) throw new Error("Sign-in succeeded without a user session. Please try again.");
      const { data: verifiedUser, error: userError } = await supabase.auth.getUser();
      if (userError || !verifiedUser.user) {
        throw new Error("Your session could not be verified. Please sign in again.");
      }

      const { data: roleRow, error: roleError } = await supabase
        .from("user_roles")
        .select("role, institute_id")
        .eq("user_id", userId)
        .maybeSingle();
      if (roleError) throw roleError;
      if (!roleRow) {
        await supabase.auth.signOut();
        throw new Error("This account has no assigned role. Add its profile and role records, then try again.");
      }
      return roleRow;
    },
    onError: (error: Error) => toast.error(error.message),
    onSuccess: async (roleRow) => {
      toast.success("Signed in");
      const path = homePathFor(
        roleRow.role as AppRole,
        roleRow.institute_id,
      );
      await router.invalidate();
      await navigate({ to: path, replace: true });
    },
  });




  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy p-12 text-navy-foreground lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-32 top-1/2 size-[520px] -translate-y-1/2 rounded-full bg-primary/20 blur-3xl"
        />
        <div className="relative flex items-center gap-3">
          <span className="gradient-brand grid size-10 place-items-center rounded-xl">
            <ShieldCheck className="size-5 text-primary-foreground" />
          </span>
          <span className="font-heading text-lg font-semibold">ClassWatch AI</span>
        </div>

        <div className="relative flex flex-1 items-center justify-center py-6">
          <img
            src={indiaMap}
            alt="Map of India showing monitored skill training institutes"
            width={1024}
            height={1280}
            className="max-h-[62vh] w-auto drop-shadow-[0_0_60px_rgba(56,189,248,0.35)]"
          />
        </div>

        <div className="relative">
          <h1 className="font-heading text-4xl font-semibold uppercase leading-tight tracking-[0.18em]">
            Classroom
            <span className="block text-primary">Monitoring</span>
          </h1>
          <p className="mt-3 text-sm text-navy-muted">
            AI-powered oversight of skill training institutes across India.
          </p>
        </div>
      </div>


      <div className="relative flex items-center justify-center overflow-hidden bg-muted/40 px-5 py-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -left-24 -top-24 size-72 rounded-full bg-primary/15 blur-3xl"
        />
        <div className="surface relative w-full max-w-md p-6 shadow-xl sm:p-8">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <span className="gradient-brand grid size-9 place-items-center rounded-xl">
              <ShieldCheck className="size-4 text-primary-foreground" />
            </span>
            <span className="font-heading text-base font-semibold">ClassWatch AI</span>
          </div>
          <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-[11px] font-medium uppercase tracking-wide text-primary">
            Role-based access
          </span>
          <h2 className="mt-3 font-heading text-2xl font-semibold">Sign in to your dashboard</h2>
          <p className="mt-1 text-sm text-muted-foreground">Choose your role to continue.</p>


          <div className="mt-6 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setMode("officer");
                setInstituteId(null);
                setSubRole(null);
                setEmail(OFFICER_ACCOUNT.email);
                setPassword(DEMO_PASSWORD);
              }}
              className={cn(
                "hover-lift rounded-2xl border bg-card px-4 py-4 text-left transition-all",
                mode === "officer"
                  ? "border-primary bg-primary/5 ring-2 ring-primary/40"
                  : "hover:border-primary/40",
              )}
            >
              <ShieldCheck className="size-4 text-muted-foreground" />
              <span className="mt-2 block text-sm font-medium">Inspecting Officer</span>
              <span className="block text-xs text-muted-foreground">{OFFICER_ACCOUNT.name}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode("institute");
                setInstituteId(null);
                setSubRole(null);
              }}
              className={cn(
                "hover-lift rounded-2xl border bg-card px-4 py-4 text-left transition-all",
                mode === "institute"
                  ? "border-primary bg-primary/5 ring-2 ring-primary/40"
                  : "hover:border-primary/40",
              )}
            >
              <Building2 className="size-4 text-muted-foreground" />
              <span className="mt-2 block text-sm font-medium">Institute logins</span>
              <span className="block text-xs text-muted-foreground">Head or trainer</span>
            </button>
          </div>

          {mode === "institute" ? (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Select institute</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {DEMO_INSTITUTES.map((inst) => (
                    <button
                      key={inst.id}
                      type="button"
                      onClick={() => {
                        setInstituteId(inst.id);
                        setSubRole(null);
                        setEmail("");
                      }}
                      className={cn(
                        "hover-lift rounded-2xl border bg-card px-4 py-3 text-left transition-all",
                        instituteId === inst.id
                          ? "border-primary bg-primary/5 ring-2 ring-primary/40"
                          : "hover:border-primary/40",
                      )}
                    >
                      <span className="block text-sm font-medium">{inst.name}</span>
                      <span className="block text-xs text-muted-foreground">{inst.city}</span>
                    </button>
                  ))}
                </div>
              </div>

              {institute ? (
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Select login type</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSubRole("head");
                        setEmail(institute.head.email);
                        setPassword(DEMO_PASSWORD);
                      }}
                      className={cn(
                        "hover-lift rounded-2xl border bg-card px-4 py-3 text-left transition-all",
                        subRole === "head"
                          ? "border-primary bg-primary/5 ring-2 ring-primary/40"
                          : "hover:border-primary/40",
                      )}
                    >
                      <span className="block text-sm font-medium">Institute Head</span>
                      <span className="block text-xs text-muted-foreground">
                        {institute.head.name}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSubRole("trainer");
                        setEmail("");
                      }}
                      className={cn(
                        "hover-lift rounded-2xl border bg-card px-4 py-3 text-left transition-all",
                        subRole === "trainer"
                          ? "border-primary bg-primary/5 ring-2 ring-primary/40"
                          : "hover:border-primary/40",
                      )}
                    >
                      <span className="block text-sm font-medium">Trainer</span>
                      <span className="block text-xs text-muted-foreground">Choose department</span>
                    </button>
                  </div>
                </div>
              ) : null}

              {institute && subRole === "trainer" ? (
                <div>
                  <label
                    className="text-xs font-medium text-muted-foreground"
                    htmlFor="department"
                  >
                    Department
                  </label>
                  <select
                    id="department"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setPassword(DEMO_PASSWORD);
                    }}
                    className="mt-1 w-full rounded-xl border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="">Select a department…</option>
                    {institute.trainers.map((trainer) => (
                      <option key={trainer.email} value={trainer.email}>
                        {trainer.department} · {trainer.classroom} ({trainer.name})
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </div>
          ) : null}



          <form
            className="mt-6 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              signIn.mutate();
            }}
          >
            <div>
              <label className="text-xs font-medium text-muted-foreground" htmlFor="email">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-xl border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <button
              type="submit"
              disabled={signIn.isPending}
              className="gradient-brand flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-70"
            >
              {signIn.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
              Sign in
            </button>
          </form>

          <p className="mt-4 text-center text-xs text-muted-foreground">
            Demo accounts are provisioned automatically. Password: {DEMO_PASSWORD}
          </p>
        </div>
      </div>
    </div>
  );
}
