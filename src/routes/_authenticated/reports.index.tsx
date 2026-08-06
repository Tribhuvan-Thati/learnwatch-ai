import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { PageHeader, EmptyState } from "@/components/StatCard";
import { FlagBadge } from "@/components/FlagBadge";

export const Route = createFileRoute("/_authenticated/reports/")({
  component: ReportsPage,
});


function ReportsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["reports-list"],
    queryFn: async () => {
      const { data: reports } = await supabase
        .from("reports")
        .select(
          "id, flag, performance_score, trainer_presence_pct, avg_attendance, report_date, activity_summary, classrooms(name), institutes(name)",
        )
        .order("report_date", { ascending: false })
        .limit(100);
      return reports ?? [];
    },
  });

  if (isLoading) return <EmptyState title="Loading reports…" />;

  return (
    <div>
      <PageHeader title="Session reports" subtitle="AI-generated performance reports and flags" />
      <div className="surface overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Classroom</th>
              <th className="px-4 py-3">Trainer presence</th>
              <th className="px-4 py-3">Avg attendance</th>
              <th className="px-4 py-3">Score</th>
              <th className="px-4 py-3">Flag</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {(data ?? []).map((report) => (
              <tr key={report.id} className="border-t transition-colors hover:bg-muted/40">
                <td className="px-4 py-3 text-muted-foreground">{report.report_date}</td>
                <td className="px-4 py-3">
                  <span className="font-medium">
                    {(report.classrooms as { name: string } | null)?.name}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {(report.institutes as { name: string } | null)?.name}
                  </span>
                </td>
                <td className="px-4 py-3">{report.trainer_presence_pct}%</td>
                <td className="px-4 py-3">{report.avg_attendance}</td>
                <td className="px-4 py-3 font-medium">{report.performance_score}/100</td>
                <td className="px-4 py-3">
                  <FlagBadge flag={report.flag} size="sm" />
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to="/reports/$reportId"
                    params={{ reportId: report.id }}
                    className="rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted"
                  >
                    View report
                  </Link>
                </td>
              </tr>
            ))}

          </tbody>
        </table>
      </div>
    </div>
  );
}
