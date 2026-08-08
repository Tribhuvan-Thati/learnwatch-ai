import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileSpreadsheet, Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { PageHeader, EmptyState } from "@/components/StatCard";
import { FlagBadge } from "@/components/FlagBadge";
import { useAuth } from "@/lib/auth";
import { downloadReportsWorkbook } from "@/lib/report-workbook";

export const Route = createFileRoute("/_authenticated/reports/")({
  component: ReportsPage,
});


function ReportsPage() {
  const { roleContext } = useAuth();
  const isOfficer = roleContext?.role === "inspecting_officer";
  const isHead = roleContext?.role === "institute_head";
  const canExport = isOfficer || isHead;
  const queryClient = useQueryClient();
  const [exporting, setExporting] = useState(false);


  const { data, isLoading } = useQuery({
    queryKey: ["reports-list"],
    queryFn: async () => {
      const { data: reports } = await supabase
        .from("reports")
        .select(
          "id, flag, performance_score, trainer_presence_pct, avg_attendance, report_date, activity_summary, classrooms(name), institutes(name)",
        )
        .is("deleted_at", null)
        .order("report_date", { ascending: false })
        .limit(100);
      return reports ?? [];
    },
  });

  const deleteReport = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("reports")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Report deleted for all users");
      queryClient.invalidateQueries();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (isLoading) return <EmptyState title="Loading reports…" />;


  return (
    <div>
      <PageHeader title="Session reports" subtitle="AI-generated performance reports and flags" />
      {canExport ? (
        <div className="mb-4 flex justify-end">
          <button
            type="button"
            disabled={exporting}
            onClick={async () => {
              setExporting(true);
              try {
                const count = await downloadReportsWorkbook(
                  isOfficer ? null : roleContext?.instituteId ?? null,
                );
                toast.success(`Excel workbook exported — ${count} reports across trainer sheets`);
              } catch (error) {
                toast.error((error as Error).message);
              } finally {
                setExporting(false);
              }
            }}
            className="inline-flex items-center gap-2 rounded-xl border bg-card px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-60"
          >
            {exporting ? <Loader2 className="size-4 animate-spin" /> : <FileSpreadsheet className="size-4" />}
            {isOfficer
              ? "Download Excel (all trainers)"
              : "Download Excel (my institute's trainers)"}
          </button>
        </div>
      ) : null}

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
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <Link
                      to="/reports/$reportId"
                      params={{ reportId: report.id }}
                      className="rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted"
                    >
                      View report
                    </Link>
                    {isOfficer ? (
                      <button
                        type="button"
                        disabled={deleteReport.isPending}
                        onClick={() => {
                          if (
                            window.confirm(
                              "Delete this report? It will be hidden from every login, including the institute head and trainer.",
                            )
                          ) {
                            deleteReport.mutate(report.id);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/40 px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-60"
                      >
                        <Trash2 className="size-3.5" /> Delete
                      </button>
                    ) : null}
                  </div>
                </td>

              </tr>
            ))}

          </tbody>
        </table>
      </div>
    </div>
  );
}
