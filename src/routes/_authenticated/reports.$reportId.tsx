import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { getSessionImageUrls } from "@/lib/monitoring.functions";
import { useState } from "react";
import { ArrowLeft, CheckCircle2, Camera, Download, Loader2, Users, UserCheck } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { PageHeader, StatCard, EmptyState } from "@/components/StatCard";
import { FlagBadge } from "@/components/FlagBadge";
import { generateReportPdf } from "@/lib/report-pdf";


export const Route = createFileRoute("/_authenticated/reports/$reportId")({
  component: ReportDetailPage,
  head: () => ({
    meta: [
      { title: "Session Report · ClassWatch AI" },
      {
        name: "description",
        content:
          "AI-generated classroom session report with captured frame timeline, trainer presence, attendance and performance flag.",
      },
      { property: "og:title", content: "Session Report · ClassWatch AI" },
      {
        property: "og:description",
        content: "Captured frames, AI detections and performance flag for a monitored classroom session.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

function ReportDetailPage() {
  const { reportId } = Route.useParams();
  const [downloading, setDownloading] = useState(false);



  const fetchImageUrls = useServerFn(getSessionImageUrls);

  const { data, isLoading } = useQuery({
    queryKey: ["report-detail", reportId],
    queryFn: async () => {
      const { data: report } = await supabase
        .from("reports")
        .select(
          "*, classrooms(name, capacity), institutes(name, city), departments(name, code), sessions(id, trainer_name, topic, session_date, images_captured, images_expected, status)",
        )
        .eq("id", reportId)
        .is("deleted_at", null)
        .maybeSingle();

      if (!report) return null;

      const [{ data: frames }, signedResult] = await Promise.all([
        supabase
          .from("image_analysis")
          .select("*")
          .eq("session_id", report.session_id)
          .order("sequence"),
        fetchImageUrls({ data: { sessionId: report.session_id } }).catch(
          () => ({}) as Record<number, string>,
        ),
      ]);

      let signed = (signedResult ?? {}) as Record<number, string>;

      // Fallback: sign the URLs straight from the browser (works when the
      // server-side admin credentials are unavailable, e.g. local self-hosting).
      if (Object.keys(signed).length === 0) {
        const { data: images } = await supabase
          .from("session_images")
          .select("sequence, image_url")
          .eq("session_id", report.session_id)
          .order("sequence");

        const rows = images ?? [];
        if (rows.length) {
          const { data: urls } = await supabase.storage
            .from("classroom-images")
            .createSignedUrls(
              rows.map((r) => r.image_url),
              3600,
            );
          const fallback: Record<number, string> = {};
          (urls ?? []).forEach((u, idx) => {
            const seq = rows[idx]?.sequence;
            if (seq !== undefined && u.signedUrl) fallback[seq] = u.signedUrl;
          });
          signed = fallback;
        }
      }

      return { report, frames: frames ?? [], signed };
    },
  });

    },
  });

  if (isLoading) return <EmptyState title="Loading report…" />;
  if (!data) return <EmptyState title="Report not found" />;

  const { report, frames, signed } = data;
  const classroom = report.classrooms as { name: string; capacity: number } | null;
  const institute = report.institutes as { name: string; city: string } | null;
  const department = report.departments as { name: string; code: string } | null;
  const session = report.sessions as {
    trainer_name: string;
    topic: string | null;
    session_date: string;
  } | null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await generateReportPdf({
        classroomName: classroom?.name ?? "Classroom",
        instituteName: institute?.name ?? "Institute",
        departmentName: department?.name ?? "Department",
        trainerName: session?.trainer_name ?? "—",
        topic: session?.topic ?? null,
        reportDate: report.report_date,
        flag: report.flag,
        performanceScore: report.performance_score,
        trainerPresencePct: Number(report.trainer_presence_pct),
        avgAttendance: Number(report.avg_attendance),
        minAttendance: report.min_attendance,
        maxAttendance: report.max_attendance,
        objectsDetected: report.objects_detected ?? [],
        activitySummary: report.activity_summary,
        aiRemarks: report.ai_remarks,
        reasons: report.reasons ?? [],
        frames: frames.map((frame) => ({
          sequence: frame.sequence,
          captured_at: frame.captured_at,
          trainer_present: frame.trainer_present,
          student_count: frame.student_count,
          objects: (frame.objects as string[]) ?? [],
          activity_note: frame.activity_note,
          imageUrl: signed[frame.sequence],
        })),
      });
      toast.success("Report PDF downloaded");
    } catch {
      toast.error("Could not generate the PDF. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div>
      <Link
        to="/reports"
        className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Back to reports
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title={`${classroom?.name ?? "Classroom"} · ${report.report_date}`}
          subtitle={`${institute?.name ?? ""} · Trainer ${session?.trainer_name ?? "—"}${
            session?.topic ? ` · ${session.topic}` : ""
          }`}
        />
        <button
          onClick={handleDownload}
          disabled={downloading}
          className="gradient-brand inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {downloading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Download className="size-4" />
          )}
          {downloading ? "Preparing PDF…" : "Download PDF"}
        </button>
      </div>



      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Performance score"
          value={`${report.performance_score}/100`}
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          label="Trainer presence"
          value={`${report.trainer_presence_pct}%`}
          icon={UserCheck}
          tone="accent"
        />
        <StatCard
          label="Avg attendance"
          value={report.avg_attendance}
          hint={`${report.min_attendance}–${report.max_attendance} students`}
          icon={Users}
        />
        <StatCard label="Frames captured" value={frames.length} icon={Camera} tone="warning" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="surface animate-fade-up p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-semibold">AI remarks</h2>
            <FlagBadge flag={report.flag} />
          </div>
          <p className="mt-3 text-sm text-muted-foreground">{report.ai_remarks}</p>
          <p className="mt-3 text-sm text-muted-foreground">{report.activity_summary}</p>
          <ul className="mt-4 space-y-2">
            {(report.reasons ?? []).map((reason: string) => (
              <li key={reason} className="flex gap-2 text-sm">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
                {reason}
              </li>
            ))}
          </ul>
        </div>
        <div className="surface animate-fade-up p-5">
          <h2 className="font-heading text-lg font-semibold">Objects detected</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {(report.objects_detected ?? []).map((object: string) => (
              <span
                key={object}
                className="rounded-full border bg-muted/50 px-3 py-1 text-xs font-medium"
              >
                {object}
              </span>
            ))}
          </div>
        </div>
      </div>

      <h2 className="font-heading mt-8 mb-3 text-lg font-semibold">Captured frame timeline</h2>
      {frames.length === 0 ? (
        <EmptyState title="No captures recorded for this session" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {frames.map((frame) => {
            const url = signed[frame.sequence];
            return (
              <div key={frame.id} className="surface animate-fade-up overflow-hidden">
                {url ? (
                  <img
                    src={url}
                    alt={`Classroom capture ${frame.sequence} for ${classroom?.name ?? "classroom"}`}
                    loading="lazy"
                    className="h-44 w-full object-cover"
                  />
                ) : (
                  <div className="grid h-44 w-full place-items-center bg-muted text-xs text-muted-foreground">
                    <span className="flex flex-col items-center gap-2">
                      <Camera className="size-5" />
                      Image not stored for this capture
                    </span>
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">Capture {frame.sequence}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(frame.captured_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {frame.trainer_present ? "Trainer present" : "Trainer absent"} ·{" "}
                    {frame.student_count} students
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">{frame.activity_note}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {((frame.objects as string[]) ?? []).map((object) => (
                      <span
                        key={object}
                        className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground"
                      >
                        {object}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
