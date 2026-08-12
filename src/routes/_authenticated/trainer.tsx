import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Loader2, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { PageHeader, EmptyState } from "@/components/StatCard";
import { FlagBadge, ScoreRing } from "@/components/FlagBadge";
import { useAuth } from "@/lib/auth";
import { analyzeCapture, finalizeSession } from "@/lib/monitoring.functions";
import {
  CAPTURE_INTERVAL_MINUTES,
  SESSION_DURATION_MINUTES,
  TOTAL_CAPTURES,
  type ComputedReport,
} from "@/lib/domain";

export const Route = createFileRoute("/_authenticated/trainer")({
  component: TrainerPage,
});

function TrainerPage() {
  const { roleContext } = useAuth();
  const queryClient = useQueryClient();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [streaming, setStreaming] = useState(false);
  const [topic, setTopic] = useState("");
  const [report, setReport] = useState<ComputedReport | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);


  const classroomId = roleContext?.classroomId ?? null;

  const { data: classroom } = useQuery({
    queryKey: ["trainer-classroom", classroomId],
    enabled: !!classroomId,
    queryFn: async () => {
      const { data } = await supabase
        .from("classrooms")
        .select("id, name, capacity, institute_id, department_id, institutes(name)")
        .eq("id", classroomId!)
        .maybeSingle();
      return data;
    },
  });

  const { data: active } = useQuery({
    queryKey: ["active-session", classroomId],
    enabled: !!classroomId,
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data } = await supabase
        .from("sessions")
        .select("id, topic, images_captured, images_expected, started_at")
        .eq("classroom_id", classroomId!)
        .eq("status", "active")
        .maybeSingle();
      return data;
    },
  });

  useEffect(() => {
    if (!streaming) return;
    let stream: MediaStream | null = null;
    let cancelled = false;

    const media = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!media?.getUserMedia) {
      // getUserMedia only exists in a secure context: https, localhost or 127.0.0.1.
      setCameraError(
        window.isSecureContext
          ? "This browser does not support camera capture."
          : "Camera blocked: open the app over https or on http://localhost (not a LAN IP like 192.168.x.x).",
      );
      return;
    }

    setCameraError(null);
    media
      .getUserMedia({ video: { width: 1280, height: 720 } })
      .then((m) => {
        if (cancelled) {
          m.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = m;
        if (videoRef.current) {
          videoRef.current.srcObject = m;
          void videoRef.current.play().catch(() => undefined);
        }
      })
      .catch((err: unknown) => {
        const name = (err as { name?: string })?.name;
        const message =
          name === "NotAllowedError"
            ? "Camera access was denied — allow it in the browser's address-bar permission icon."
            : name === "NotFoundError"
              ? "No camera device was found on this computer."
              : name === "NotReadableError"
                ? "The camera is already in use by another app (Zoom, Teams, Meet)."
                : "Could not start the camera.";
        setCameraError(message);
        toast.error(message);
      });

    return () => {
      cancelled = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [streaming]);


  const startSession = useMutation({
    mutationFn: async () => {
      if (!classroom) throw new Error("No classroom assigned");
      const { error } = await supabase.from("sessions").insert({
        classroom_id: classroom.id,
        institute_id: classroom.institute_id,
        department_id: classroom.department_id,
        trainer_id: (await supabase.auth.getUser()).data.user?.id ?? null,
        trainer_name: roleContext?.fullName ?? "Trainer",
        topic: topic || "Practical session",
        status: "active",
        started_at: new Date().toISOString(),
        images_expected: TOTAL_CAPTURES,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setReport(null);
      setStreaming(true);
      queryClient.invalidateQueries({ queryKey: ["active-session"] });
      toast.success("Session started — captures every 10 minutes");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const capture = useMutation({
    mutationFn: async (sequence?: number) => {
      if (!active) throw new Error("No active session");
      const video = videoRef.current;
      if (!video || !video.videoWidth) throw new Error("Camera is not ready");
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext("2d")?.drawImage(video, 0, 0);
      const imageDataUrl = canvas.toDataURL("image/jpeg", 0.7);
      const seq = sequence ?? (active.images_captured ?? 0) + 1;
      return analyzeCapture({ data: { sessionId: active.id, sequence: seq, imageDataUrl } });
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["active-session"] });
      if (!result?.stored) {
        toast.error("Frame analyzed but the image was not stored.");
        return;
      }
      toast.success(
        `Frame stored & analyzed · ${result.student_count} students · trainer ${result.trainer_present ? "present" : "absent"}`,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const endSession = useMutation({
    mutationFn: async () => {
      if (!active) throw new Error("No active session");
      return finalizeSession({ data: { sessionId: active.id } });
    },
    onSuccess: (result) => {
      setReport(result);
      setStreaming(false);
      queryClient.invalidateQueries();
      toast.success(`Report generated — ${result.flag.toUpperCase()} flag`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Keep a stable handle on the latest capture call so the scheduler below is
  // never torn down by query refetches (that bug meant no frame was ever taken).
  const captureRef = useRef(capture);
  captureRef.current = capture;
  const doneRef = useRef<Set<number>>(new Set());

  const sessionId = active?.id ?? null;
  const startedAt = active?.started_at ?? null;

  useEffect(() => {
    doneRef.current = new Set();
  }, [sessionId]);

  // Capture at class start, then every 10 minutes until the 1-hour class ends.
  useEffect(() => {
    if (!sessionId || !startedAt || !streaming) return;
    const start = new Date(startedAt).getTime();

    const tick = async () => {
      const elapsedMin = (Date.now() - start) / 60_000;
      const slot = Math.floor(elapsedMin / CAPTURE_INTERVAL_MINUTES) + 1;
      if (slot < 1 || slot > TOTAL_CAPTURES) return;
      if (doneRef.current.has(slot)) return;
      const video = videoRef.current;
      if (!video || !video.videoWidth) return; // camera not ready yet — retry next tick
      const mutation = captureRef.current;
      if (mutation.isPending) return;
      doneRef.current.add(slot);
      try {
        await mutation.mutateAsync(slot);
      } catch {
        doneRef.current.delete(slot); // allow a retry on the next tick
      }
    };

    void tick();
    const timer = setInterval(() => void tick(), 15_000);
    return () => clearInterval(timer);
  }, [sessionId, startedAt, streaming]);


  if (!classroomId) {
    return <EmptyState title="No classroom assigned" description="Ask your institute head to assign a classroom." />;
  }

  return (
    <div>
      <PageHeader
        title={classroom?.name ?? "My classroom"}
        subtitle={(classroom?.institutes as { name: string } | null)?.name ?? ""}
      />

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="surface animate-fade-up overflow-hidden p-5">
          <div className="relative aspect-video overflow-hidden rounded-xl bg-navy">
            <video ref={videoRef} autoPlay muted playsInline className="size-full object-cover" />
            {(!streaming || cameraError) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-navy/85 px-6 text-center">
                <p className="text-sm text-primary-foreground/80">
                  {cameraError ?? "Camera is off. Start a session or enable the camera."}
                </p>
                <button
                  onClick={() => {
                    setCameraError(null);
                    setStreaming(false);
                    setTimeout(() => setStreaming(true), 50);
                  }}
                  className="rounded-xl border border-primary-foreground/30 px-4 py-2 text-sm font-medium text-primary-foreground"
                >
                  Enable camera
                </button>
              </div>
            )}
          </div>


          {!active ? (
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Session topic"
                className="flex-1 rounded-xl border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                onClick={() => startSession.mutate()}
                disabled={startSession.isPending}
                className="gradient-brand inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-70"
              >
                {startSession.isPending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
                Start session
              </button>
            </div>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                onClick={() => capture.mutate(undefined)}
                disabled={capture.isPending}
                className="inline-flex items-center gap-2 rounded-xl border bg-card px-4 py-2.5 text-sm font-medium disabled:opacity-70"
              >
                {capture.isPending ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
                Capture & analyze now
              </button>
              <button
                onClick={() => endSession.mutate()}
                disabled={endSession.isPending}
                className="inline-flex items-center gap-2 rounded-xl bg-danger px-4 py-2.5 text-sm font-medium text-danger-foreground disabled:opacity-70"
              >
                {endSession.isPending ? <Loader2 className="size-4 animate-spin" /> : <Square className="size-4" />}
                End session & generate report
              </button>
              <span className="text-xs text-muted-foreground">
                {active.images_captured} / {active.images_expected} captures analyzed
                {(active.images_captured ?? 0) >= (active.images_expected ?? TOTAL_CAPTURES)
                  ? " · captures complete — end session"
                  : ""}
              </span>
            </div>
          )}
        </div>

        <div className="surface animate-fade-up p-5">
          {report ? (
            <div className="flex flex-col items-center text-center">
              <ScoreRing score={report.performanceScore} />
              <FlagBadge flag={report.flag} className="mt-4" />
              <p className="mt-4 text-sm text-muted-foreground">{report.activitySummary}</p>
              <ul className="mt-4 w-full space-y-1 text-left text-xs text-muted-foreground">
                {report.reasons.map((reason) => (
                  <li key={reason}>• {reason}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">
              <p className="font-heading text-base font-semibold text-foreground">How monitoring works</p>
              <ol className="mt-3 space-y-2">
                <li>1. Start the session and allow camera access.</li>
                <li>
                  2. A frame is captured at class start, then every {CAPTURE_INTERVAL_MINUTES}{" "}
                  minutes for {SESSION_DURATION_MINUTES / 60} hour ({TOTAL_CAPTURES} total).
                </li>
                <li>3. AI detects trainer presence, students and classroom objects.</li>
                <li>4. Ending the session generates the report and flag.</li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
