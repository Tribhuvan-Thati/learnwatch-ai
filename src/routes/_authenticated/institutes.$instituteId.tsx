import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Building2, CheckCircle2, Flag, Users } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { PageHeader, StatCard, EmptyState } from "@/components/StatCard";
import { FlagBadge } from "@/components/FlagBadge";
import type { FlagColor } from "@/lib/domain";

export const Route = createFileRoute("/_authenticated/institutes/$instituteId")({
  component: InstitutePage,
});

function InstitutePage() {
  const { instituteId } = Route.useParams();

  const { data, isLoading } = useQuery({
    queryKey: ["institute", instituteId],
    queryFn: async () => {
      const [{ data: institute }, { data: classrooms }, { data: reports }] = await Promise.all([
        supabase.from("institutes").select("id, name, city").eq("id", instituteId).maybeSingle(),
        supabase
          .from("classrooms")
          .select("id, name, capacity, departments(name, code)")
          .eq("institute_id", instituteId),
        supabase
          .from("reports")
          .select("id, session_id, classroom_id, flag, performance_score, avg_attendance, report_date")
          .eq("institute_id", instituteId)
          .is("deleted_at", null)
          .order("report_date", { ascending: false }),
      ]);
      return { institute, classrooms: classrooms ?? [], reports: reports ?? [] };
    },
  });

  const reports = data?.reports ?? [];
  const avg = reports.length
    ? Math.round(reports.reduce((s, r) => s + r.performance_score, 0) / reports.length)
    : 0;
  const count = (flag: FlagColor) => reports.filter((r) => r.flag === flag).length;

  if (isLoading) return <EmptyState title="Loading institute…" />;

  return (
    <div>
      <PageHeader
        title={data?.institute?.name ?? "Institute"}
        subtitle={`${data?.institute?.city ?? ""} · department and classroom performance`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Classrooms" value={data?.classrooms.length ?? 0} icon={Building2} />
        <StatCard label="Reports" value={reports.length} icon={Users} tone="accent" />
        <StatCard label="Average score" value={`${avg}/100`} icon={CheckCircle2} tone="success" />
        <StatCard
          label="Flagged"
          value={count("yellow") + count("red")}
          hint={`${count("red")} red · ${count("yellow")} yellow`}
          icon={Flag}
          tone="warning"
        />
      </div>

      <h2 className="font-heading mt-8 mb-3 text-lg font-semibold">Classrooms</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {(data?.classrooms ?? []).map((classroom) => {
          const own = reports.filter((r) => r.classroom_id === classroom.id);
          const score = own.length
            ? Math.round(own.reduce((s, r) => s + r.performance_score, 0) / own.length)
            : 0;
          const department = classroom.departments as { name: string; code: string } | null;
          return (
            <div key={classroom.id} className="surface hover-lift animate-fade-up p-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-heading text-base font-semibold">{classroom.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {department?.name ?? "Department"} · capacity {classroom.capacity}
                  </p>
                </div>
                <FlagBadge flag={score >= 85 ? "green" : score >= 60 ? "yellow" : "red"} />
              </div>
              <p className="mt-4 text-sm text-muted-foreground">
                {own.length} sessions reported · average{" "}
                <span className="font-medium text-foreground">{score}/100</span>
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
