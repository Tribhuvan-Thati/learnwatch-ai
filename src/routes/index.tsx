import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { Building2, ChevronDown, Loader2, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { ensureDemoUsers } from "@/lib/demo.functions";
import {
  DEMO_INSTITUTES,
  DEMO_PASSWORD,
  OFFICER_ACCOUNT,
  homePathFor,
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
  const { session, roleContext } = useAuth();
  const [email, setEmail] = useState(OFFICER_ACCOUNT.email);
  const [instituteOpen, setInstituteOpen] = useState(false);
  const [openInstitute, setOpenInstitute] = useState<string | null>(null);
  const [trainerOpen, setTrainerOpen] = useState<string | null>(null);
  const [password, setPassword] = useState(DEMO_PASSWORD);

  useEffect(() => {
    if (session && roleContext?.role) {
      navigate({ to: homePathFor(roleContext.role, roleContext.instituteId), replace: true });
    }
  }, [session, roleContext, navigate]);

  const signIn = useMutation({
    mutationFn: async () => {
      await ensureDemoUsers();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },
    onError: (error: Error) => toast.error(error.message),
    onSuccess: () => toast.success("Signed in"),
  });

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between bg-navy p-12 text-navy-foreground lg:flex">
        <div className="flex items-center gap-3">
          <span className="gradient-brand grid size-10 place-items-center rounded-xl">
            <ShieldCheck className="size-5 text-primary-foreground" />
          </span>
          <span className="font-heading text-lg font-semibold">ClassWatch AI</span>
        </div>
        <div className="max-w-md">
          <h1 className="font-heading text-4xl font-semibold leading-tight">
            Automated classroom monitoring for skill training institutes
          </h1>
          <p className="mt-4 text-sm text-navy-muted">
            Frames are captured every 10 minutes during a session. AI vision detects trainer
            presence, student attendance and classroom objects, then generates a performance report
            with a Green, Yellow or Red flag.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {[
              { k: "13", v: "captures / session" },
              { k: "4", v: "monitored classrooms" },
              { k: "3", v: "flag levels" },
            ].map((item) => (
              <div key={item.v} className="rounded-xl bg-primary/10 p-4">
                <p className="font-heading text-2xl font-semibold">{item.k}</p>
                <p className="mt-1 text-[11px] text-navy-muted">{item.v}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-navy-muted">Secure role-based access · Officer · Head · Trainer</p>
      </div>

      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <h2 className="font-heading text-2xl font-semibold">Sign in to your dashboard</h2>
          <p className="mt-1 text-sm text-muted-foreground">Choose your role to continue.</p>

          <div className="mt-6 grid gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <button
                key={account.role}
                type="button"
                onClick={() => {
                  setRole(account.role);
                  setEmail(account.email);
                  setPassword(DEMO_PASSWORD);
                }}
                className={cn(
                  "surface hover-lift flex items-center justify-between px-4 py-3 text-left",
                  role === account.role && "ring-2 ring-primary",
                )}
              >
                <span>
                  <span className="block text-sm font-medium">{ROLE_LABEL[account.role]}</span>
                  <span className="block text-xs text-muted-foreground">{account.hint}</span>
                </span>
                <span className="text-xs text-muted-foreground">{account.name}</span>
              </button>
            ))}
          </div>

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
