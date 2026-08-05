import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { analyzeFrame } from "@/lib/ai.server";
import { computeReport, TOTAL_CAPTURES, type FrameAnalysis } from "@/lib/domain";

/** Analyze one captured classroom frame and persist the detections. */
export const analyzeCapture = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sessionId: string; sequence: number; imageDataUrl: string }) => {
    if (!input?.sessionId) throw new Error("sessionId is required");
    if (!input?.imageDataUrl?.startsWith("data:image/"))
      throw new Error("A captured image is required");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: session, error: sessionError } = await supabase
      .from("sessions")
      .select("id, trainer_id, classroom_id, status, images_captured")
      .eq("id", data.sessionId)
      .maybeSingle();
    if (sessionError) throw new Error(sessionError.message);
    if (!session) throw new Error("Session not found");
    if (session.trainer_id !== userId) throw new Error("Forbidden");
    if (session.status !== "active") throw new Error("Session is not active");

    const analysis = await analyzeFrame(data.imageDataUrl, data.sequence);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `${session.classroom_id}/${session.id}/frame-${data.sequence}.jpg`;
    const bytes = Uint8Array.from(
      atob(data.imageDataUrl.split(",")[1] ?? ""),
      (char) => char.charCodeAt(0),
    );
    await supabaseAdmin.storage
      .from("classroom-images")
      .upload(path, bytes, { contentType: "image/jpeg", upsert: true });

    const { data: image, error: imageError } = await supabaseAdmin
      .from("session_images")
      .insert({
        session_id: session.id,
        sequence_number: data.sequence,
        storage_path: path,
      })
      .select("id")
      .single();
    if (imageError) throw new Error(imageError.message);

    const { error: analysisError } = await supabaseAdmin.from("image_analysis").insert({
      session_image_id: image.id,
      session_id: session.id,
      sequence_number: data.sequence,
      trainer_present: analysis.trainer_present,
      student_count: analysis.student_count,
      objects_detected: analysis.objects,
      activity_note: analysis.activity_note,
    });
    if (analysisError) throw new Error(analysisError.message);

    await supabaseAdmin
      .from("sessions")
      .update({ images_captured: (session.images_captured ?? 0) + 1 })
      .eq("id", session.id);

    return analysis;
  });

/** End a session, score it and generate the AI report + notifications. */
export const finalizeSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sessionId: string }) => {
    if (!input?.sessionId) throw new Error("sessionId is required");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: session, error: sessionError } = await supabase
      .from("sessions")
      .select(
        "id, trainer_id, classroom_id, topic, started_at, status, classrooms(id, name, capacity, institute_id, department_id, institutes(name))",
      )
      .eq("id", data.sessionId)
      .maybeSingle();
    if (sessionError) throw new Error(sessionError.message);
    if (!session) throw new Error("Session not found");
    if (session.trainer_id !== userId) throw new Error("Forbidden");

    const { data: analyses, error: analysesError } = await supabase
      .from("image_analysis")
      .select("sequence_number, trainer_present, student_count, objects_detected, activity_note")
      .eq("session_id", session.id)
      .order("sequence_number");
    if (analysesError) throw new Error(analysesError.message);

    const frames: FrameAnalysis[] = (analyses ?? []).map((row) => ({
      sequence: row.sequence_number,
      trainer_present: row.trainer_present,
      student_count: row.student_count,
      objects: (row.objects_detected as string[] | null) ?? [],
      activity_note: row.activity_note ?? "",
    }));

    const classroom = session.classrooms as unknown as {
      name: string;
      capacity: number;
      institute_id: string;
      department_id: string;
      institutes: { name: string } | null;
    };

    const report = computeReport(frames, classroom?.capacity ?? 30, TOTAL_CAPTURES);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const endedAt = new Date().toISOString();
    await supabaseAdmin
      .from("sessions")
      .update({ status: "completed", ended_at: endedAt })
      .eq("id", session.id);

    const { data: saved, error: reportError } = await supabaseAdmin
      .from("reports")
      .upsert(
        {
          session_id: session.id,
          classroom_id: session.classroom_id,
          institute_id: classroom.institute_id,
          department_id: classroom.department_id,
          trainer_presence_pct: report.trainerPresencePct,
          avg_attendance: report.avgAttendance,
          max_attendance: report.maxAttendance,
          min_attendance: report.minAttendance,
          objects_detected: report.objectsDetected,
          activity_summary: report.activitySummary,
          performance_score: report.performanceScore,
          flag: report.flag,
          ai_remarks: `${report.aiRemarks}\n\n${report.reasons.map((r) => `• ${r}`).join("\n")}`,
          images_analyzed: frames.length,
        },
        { onConflict: "session_id" },
      )
      .select("id, flag, performance_score")
      .single();
    if (reportError) throw new Error(reportError.message);

    if (report.flag !== "green") {
      const { data: recipients } = await supabaseAdmin
        .from("user_roles")
        .select("user_id, role, institute_id")
        .in("role", ["inspecting_officer", "institute_head"]);

      const targets = (recipients ?? []).filter(
        (r) => r.role === "inspecting_officer" || r.institute_id === classroom.institute_id,
      );

      if (targets.length) {
        await supabaseAdmin.from("notifications").insert(
          targets.map((r) => ({
            user_id: r.user_id,
            session_id: session.id,
            report_id: saved.id,
            institute_id: classroom.institute_id,
            flag: report.flag,
            title: `${report.flag === "red" ? "Red" : "Yellow"} flag · ${classroom.name}`,
            message: `${classroom.institutes?.name ?? "Institute"} — ${session.topic ?? "Session"} scored ${report.performanceScore}/100.`,
          })),
        );
      }
    }

    return { reportId: saved.id, ...report };
  });
