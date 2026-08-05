import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  CircleGauge,
  FileBarChart,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  ShieldCheck,
  X,
} from "lucide-react";
import { useState, type ReactNode } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { ROLE_LABEL, homePathFor } from "@/lib/domain";
import { cn } from "@/lib/utils";

type NavItem = { to: string; label: string; icon: typeof LayoutDashboard };

export function AppShell({ children }: { children: ReactNode }) {
  const { roleContext, signOut } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);

  const role = roleContext?.role ?? null;
  const home = homePathFor(role, roleContext?.instituteId);

  const { data: unread } = useQuery({
    queryKey: ["unread-count", role, roleContext?.instituteId],
    enabled: !!role,
    refetchInterval: 60_000,
    queryFn: async () => {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("read", false);
      return count ?? 0;
    },
  });

  const nav: NavItem[] =
    role === "trainer"
      ? [
          { to: "/trainer", label: "My Classroom", icon: LayoutDashboard },
          { to: "/live", label: "Live Sessions", icon: Radio },
          { to: "/reports", label: "Reports", icon: FileBarChart },
          { to: "/notifications", label: "Notifications", icon: Bell },
        ]
      : [
          { to: home, label: "Dashboard", icon: LayoutDashboard },
          { to: "/live", label: "Live Classrooms", icon: Radio },
          { to: "/reports", label: "Reports", icon: FileBarChart },
          { to: "/analytics", label: "Analytics", icon: CircleGauge },
          { to: "/notifications", label: "Notifications", icon: Bell },
        ];

  const handleSignOut = async () => {
    await signOut();
    navigate({ to: "/", replace: true });
  };

  const initials = (roleContext?.fullName || "U")
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const sidebar = (
    <div className="flex h-full flex-col bg-navy text-navy-foreground">
      <div className="flex items-center gap-2.5 px-5 py-6">
        <span className="gradient-brand grid size-9 place-items-center rounded-xl">
          <ShieldCheck className="size-5 text-primary-foreground" />
        </span>
        <div className="min-w-0">
          <p className="font-heading text-sm font-semibold leading-tight">ClassWatch AI</p>
          <p className="truncate text-[11px] text-navy-muted">Classroom Monitoring</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {nav.map((item) => {
          const active =
            item.to === pathname ||
            (item.to !== "/" && pathname.startsWith(item.to) && item.to.length > 1);
          return (
            <Link
              key={item.to + item.label}
              to={item.to}
              onClick={() => setOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                active
                  ? "bg-primary/20 text-navy-foreground"
                  : "text-navy-muted hover:bg-primary/10 hover:text-navy-foreground",
              )}
            >
              <item.icon className="size-4" />
              <span className="flex-1">{item.label}</span>
              {item.label === "Notifications" && (unread ?? 0) > 0 ? (
                <span className="rounded-full bg-danger px-1.5 py-0.5 text-[10px] font-semibold text-danger-foreground">
                  {unread}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="m-3 rounded-xl bg-primary/10 p-3">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{roleContext?.fullName}</p>
            <p className="truncate text-[11px] text-navy-muted">
              {role ? ROLE_LABEL[role] : "No role"}
            </p>
          </div>
        </div>
        <button
          onClick={handleSignOut}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-primary/25 px-3 py-2 text-xs font-medium text-navy-muted transition-colors hover:bg-primary/15 hover:text-navy-foreground"
        >
          <LogOut className="size-3.5" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[264px_1fr]">
      <aside className="sticky top-0 hidden h-screen lg:block">{sidebar}</aside>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72">{sidebar}</div>
          <button
            onClick={() => setOpen(false)}
            className="absolute right-4 top-4 rounded-lg bg-card p-2"
            aria-label="Close menu"
          >
            <X className="size-4" />
          </button>
        </div>
      ) : null}

      <div className="flex min-h-screen flex-col">
        <header className="glass sticky top-0 z-40 flex items-center gap-3 border-b px-4 py-3 lg:px-8">
          <button
            className="rounded-lg border p-2 lg:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="size-4" />
          </button>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <GraduationCap className="size-4 text-primary" />
            <span className="hidden sm:inline">Skill Training Classroom Monitoring</span>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <Link
              to="/notifications"
              className="relative rounded-lg border bg-card p-2 transition-colors hover:bg-muted"
              aria-label="Notifications"
            >
              <Bell className="size-4" />
              {(unread ?? 0) > 0 ? (
                <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-danger text-[9px] font-semibold text-danger-foreground">
                  {unread}
                </span>
              ) : null}
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
