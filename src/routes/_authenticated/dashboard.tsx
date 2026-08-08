import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Building2, CheckCircle2, Flag, Users } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { PageHeader, StatCard, EmptyState } from "@/components/StatCard";
import { FlagBadge } from "@/components/FlagBadge";
import type { FlagColor } from "@/lib/domain";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: OfficerDashboard,
});

function OfficerDashboard() {
  const { data, isLoading } = useQuery({
    queryKey: ["officer-overview"],
    queryFn: async () => {
      const [{ data: institutes }, { data: reports }] = await Promise.all([
        supabase.from("institutes").select("id, name, city").order("name"),
        supabase
          .from("reports")
          .select("id, session_id, institute_id, flag, performance_score, report_date")
          .is("deleted_at", null)
          .order("report_date", { ascending: false })
          .limit(300),
      ]);
      return { institutes: institutes ?? [], reports: reports ?? [] };
    },
  });

  const reports = data?.reports ?? [];
  const avg = reports.length
    ? Math.round(reports.reduce((s, r) => s + r.performance_score, 0) / reports.length)
    : 0;
  const flags = (flag: FlagColor) => reports.filter((r) => r.flag === flag).length;

  return (
    <div>
      <PageHeader
        title="National overview"
        subtitle="Performance across all monitored skill training institutes"
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Institutes" value={data?.institutes.length ?? 0} icon={Building2} />
        <StatCard label="Reports" value={reports.length} icon={Users} tone="accent" />
        <StatCard label="Average score" value={`${avg}/100`} icon={CheckCircle2} tone="success" />
        <StatCard
          label="Flagged sessions"
          value={flags("yellow") + flags("red")}
          hint={`${flags("red")} red · ${flags("yellow")} yellow`}
          icon={Flag}
          tone="danger"
        />
      </div>

      <h2 className="font-heading mt-8 mb-3 text-lg font-semibold">Institutes</h2>
      {isLoading ? (
        <EmptyState title="Loading institutes…" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {(data?.institutes ?? []).map((institute) => {
            const own = reports.filter((r) => r.institute_id === institute.id);
            const score = own.length
              ? Math.round(own.reduce((s, r) => s + r.performance_score, 0) / own.length)
              : 0;
            return (
              <Link
                key={institute.id}
                to="/institutes/$instituteId"
                params={{ instituteId: institute.id }}
                className="surface hover-lift animate-fade-up block p-5"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-heading text-base font-semibold">{institute.name}</p>
                    <p className="text-xs text-muted-foreground">{institute.city}</p>
                  </div>
                  <FlagBadge flag={score >= 85 ? "green" : score >= 60 ? "yellow" : "red"} />
                </div>
                <p className="mt-4 text-sm text-muted-foreground">
                  {own.length} reports · average score{" "}
                  <span className="font-medium text-foreground">{score}/100</span>
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
