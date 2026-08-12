import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { analyzeFrame } from "@/lib/ai.server";
import { computeReport, TOTAL_CAPTURES, type FrameAnalysis } from "@/lib/domain";

/** Signed URLs for a session's captured frames (caller must be able to read the session). */
export const getSessionImageUrls = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sessionId: string }) => {
    if (!input?.sessionId) throw new Error("sessionId is required");
    return input;
  })
  .handler(async ({ data, context }) => {
    const { supabase } = context;

    // RLS-scoped read: if the caller cannot see the session, they get nothing.
    const { data: session } = await supabase
      .from("sessions")
      .select("id")
      .eq("id", data.sessionId)
      .maybeSingle();
    if (!session) return {} as Record<number, string>;

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: images } = await supabaseAdmin
      .from("session_images")
      .select("sequence, image_url")
      .eq("session_id", data.sessionId)
      .order("sequence");

    const rows = images ?? [];
    if (!rows.length) return {} as Record<number, string>;

    const { data: urls } = await supabaseAdmin.storage
      .from("classroom-images")
      .createSignedUrls(
        rows.map((r) => r.image_url),
        3600,
      );

    const signed: Record<number, string> = {};
    (urls ?? []).forEach((u, idx) => {
      const seq = rows[idx]?.sequence;
      if (seq !== undefined && u.signedUrl) signed[seq] = u.signedUrl;
    });
    return signed;
  });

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
    const base64 = data.imageDataUrl.split(",")[1] ?? "";
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const { error: uploadError } = await supabaseAdmin.storage
      .from("classroom-images")
      .upload(path, bytes, { contentType: "image/jpeg", upsert: true });
    if (uploadError) throw new Error(`Image upload failed: ${uploadError.message}`);

    const { data: image, error: imageError } = await supabaseAdmin
      .from("session_images")
      .insert({ session_id: session.id, sequence: data.sequence, image_url: path })
      .select("id")
      .single();
    if (imageError) throw new Error(imageError.message);

    const { error: analysisError } = await supabaseAdmin.from("image_analysis").insert({
      image_id: image.id,
      session_id: session.id,
      sequence: data.sequence,
      trainer_present: analysis.trainer_present,
      student_count: analysis.student_count,
      objects: analysis.objects,
      activity_note: analysis.activity_note,
    });
    if (analysisError) throw new Error(analysisError.message);

    await supabaseAdmin
      .from("sessions")
      .update({ images_captured: (session.images_captured ?? 0) + 1 })
      .eq("id", session.id);

    return { ...analysis, stored: true, path };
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
        "id, trainer_id, classroom_id, institute_id, department_id, topic, status, classrooms(name, capacity), institutes(name)",
      )
      .eq("id", data.sessionId)
      .maybeSingle();
    if (sessionError) throw new Error(sessionError.message);
    if (!session) throw new Error("Session not found");
    if (session.trainer_id !== userId) throw new Error("Forbidden");

    const { data: analyses, error: analysesError } = await supabase
      .from("image_analysis")
      .select("sequence, trainer_present, student_count, objects, activity_note")
      .eq("session_id", session.id)
      .order("sequence");
    if (analysesError) throw new Error(analysesError.message);

    const frames: FrameAnalysis[] = (analyses ?? []).map((row) => ({
      sequence: row.sequence,
      trainer_present: row.trainer_present,
      student_count: row.student_count,
      objects: Array.isArray(row.objects) ? (row.objects as string[]) : [],
      activity_note: row.activity_note ?? "",
    }));

    const capacity = (session.classrooms as { capacity: number } | null)?.capacity ?? 30;
    const classroomName = (session.classrooms as { name: string } | null)?.name ?? "Classroom";
    const instituteName = (session.institutes as { name: string } | null)?.name ?? "Institute";

    const report = computeReport(frames, capacity, TOTAL_CAPTURES);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    await supabaseAdmin
      .from("sessions")
      .update({ status: "completed", ended_at: new Date().toISOString() })
      .eq("id", session.id);

    await supabaseAdmin.from("reports").delete().eq("session_id", session.id);

    const { data: saved, error: reportError } = await supabaseAdmin
      .from("reports")
      .insert({
        session_id: session.id,
        classroom_id: session.classroom_id,
        institute_id: session.institute_id,
        department_id: session.department_id,
        trainer_presence_pct: report.trainerPresencePct,
        avg_attendance: report.avgAttendance,
        max_attendance: report.maxAttendance,
        min_attendance: report.minAttendance,
        objects_detected: report.objectsDetected,
        activity_summary: report.activitySummary,
        performance_score: report.performanceScore,
        flag: report.flag,
        ai_remarks: report.aiRemarks,
        reasons: report.reasons,
      })
      .select("id")
      .single();
    if (reportError) throw new Error(reportError.message);

    if (report.flag !== "green") {
      const title = `${report.flag === "red" ? "Red" : "Yellow"} flag · ${classroomName}`;
      const message = `${instituteName} — ${session.topic ?? "Session"} scored ${report.performanceScore}/100.`;
      await supabaseAdmin.from("notifications").insert([
        {
          title,
          message,
          type: "flag",
          flag: report.flag,
          audience: "inspecting_officer" as const,
          institute_id: session.institute_id,
          session_id: session.id,
        },
        {
          title,
          message,
          type: "flag",
          flag: report.flag,
          audience: "institute_head" as const,
          institute_id: session.institute_id,
          session_id: session.id,
        },
      ]);
    }

    return { reportId: saved.id, ...report };
  });
