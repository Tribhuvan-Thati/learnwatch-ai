import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, ChevronLeft, FileSpreadsheet, Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { PageHeader, EmptyState } from "@/components/StatCard";
import { FlagBadge } from "@/components/FlagBadge";
import { useAuth } from "@/lib/auth";
import { downloadReportsWorkbook } from "@/lib/report-workbook";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/reports/")({
  component: ReportsPage,
});

function ReportsPage() {
  const { roleContext } = useAuth();
  const isOfficer = roleContext?.role === "inspecting_officer";
  const isHead = roleContext?.role === "institute_head";
  const isTrainer = roleContext?.role === "trainer";
  const canExport = isOfficer || isHead;
  const queryClient = useQueryClient();
  const [exporting, setExporting] = useState(false);

  // Officer picks an institute first, then a department. Head picks a department.
  const [instituteId, setInstituteId] = useState<string | null>(
    isOfficer ? null : roleContext?.instituteId ?? null,
  );
  const [departmentId, setDepartmentId] = useState<string | null>(null);

  const activeInstituteId = isOfficer ? instituteId : roleContext?.instituteId ?? null;

  const { data: institutes } = useQuery({
    queryKey: ["institutes-picker"],
    enabled: isOfficer,
    queryFn: async () => {
      const { data } = await supabase.from("institutes").select("id, name, city").order("name");
      return data ?? [];
    },
  });

  const { data: departments } = useQuery({
    queryKey: ["departments-picker", activeInstituteId],
    enabled: !isTrainer && !!activeInstituteId,
    queryFn: async () => {
      const { data } = await supabase
        .from("departments")
        .select("id, name")
        .eq("institute_id", activeInstituteId!)
        .order("name");
      return data ?? [];
    },
  });

  const filtersReady = isTrainer || (!!activeInstituteId && !!departmentId);

  const { data, isLoading } = useQuery({
    queryKey: ["reports-list", activeInstituteId, departmentId, roleContext?.classroomId, isTrainer],
    enabled: filtersReady,
    queryFn: async () => {
      let query = supabase
        .from("reports")
        .select(
          "id, flag, performance_score, trainer_presence_pct, avg_attendance, report_date, activity_summary, classrooms(name), institutes(name)",
        )
        .is("deleted_at", null);

      if (isTrainer) {
        if (!roleContext?.classroomId) return [];
        query = query.eq("classroom_id", roleContext.classroomId);
      } else {
        query = query.eq("institute_id", activeInstituteId!).eq("department_id", departmentId!);
      }

      const { data: reports } = await query.order("report_date", { ascending: false }).limit(100);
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

  return (
    <div>
      <PageHeader
        title="Session reports"
        subtitle={
          isTrainer
            ? "Your classroom's AI-generated performance reports"
            : "Select an institute and department to view reports"
        }
      />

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

      {/* Step 1 — officer picks the institute */}
      {isOfficer && !instituteId ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {(institutes ?? []).map((inst) => (
            <button
              key={inst.id}
              type="button"
              onClick={() => {
                setInstituteId(inst.id);
                setDepartmentId(null);
              }}
              className="hover-lift surface flex items-center gap-3 p-5 text-left transition-all hover:border-primary/50"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Building2 className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{inst.name}</span>
                <span className="block text-xs text-muted-foreground">{inst.city}</span>
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {/* Step 2 — department selection */}
      {!isTrainer && activeInstituteId ? (
        <div className="surface mb-4 flex flex-wrap items-end gap-3 p-4">
          {isOfficer ? (
            <button
              type="button"
              onClick={() => {
                setInstituteId(null);
                setDepartmentId(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors hover:bg-muted"
            >
              <ChevronLeft className="size-3.5" /> Institutes
            </button>
          ) : null}
          <div className="min-w-56 flex-1">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="department-filter">
              Select department
            </label>
            <select
              id="department-filter"
              value={departmentId ?? ""}
              onChange={(event) => setDepartmentId(event.target.value || null)}
              className="mt-1 w-full rounded-xl border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">Select a department…</option>
              {(departments ?? []).map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}

      {!filtersReady ? (
        isOfficer && !instituteId ? null : (
          <EmptyState title="Choose a department to see its reports" />
        )
      ) : isLoading ? (
        <EmptyState title="Loading reports…" />
      ) : (data ?? []).length === 0 ? (
        <EmptyState title="No reports found for this selection" />
      ) : (
        <div className={cn("surface overflow-x-auto")}>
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
      )}
    </div>
  );
}
