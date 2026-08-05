import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { PageHeader, EmptyState } from "@/components/StatCard";

export const Route = createFileRoute("/_authenticated/live")({
  component: LivePage,
});

function LivePage() {
  const { data, isLoading } = useQuery({
    queryKey: ["live-sessions"],
    refetchInterval: 20_000,
    queryFn: async () => {
      const { data: sessions } = await supabase
        .from("sessions")
        .select(
          "id, topic, status, images_captured, images_expected, trainer_name, started_at, classrooms(name), institutes(name)",
        )
        .order("session_date", { ascending: false })
        .limit(25);
      return sessions ?? [];
    },
  });

  if (isLoading) return <EmptyState title="Loading sessions…" />;

  return (
    <div>
      <PageHeader title="Live classrooms" subtitle="Ongoing and most recent monitored sessions" />
      {!data?.length ? (
        <EmptyState title="No sessions yet" description="Sessions appear here once a trainer starts monitoring." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((session) => {
            const classroom = session.classrooms as { name: string } | null;
            const institute = session.institutes as { name: string } | null;
            const live = session.status === "active";
            return (
              <div key={session.id} className="surface animate-fade-up p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-heading text-base font-semibold">{classroom?.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {institute?.name} · {session.trainer_name}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs capitalize ${
                      live ? "border-danger/30 bg-danger/10 text-danger" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {live ? <span className="animate-pulse-dot size-1.5 rounded-full bg-danger" /> : null}
                    {session.status}
                  </span>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{session.topic ?? "Session"}</p>
                <div className="mt-4 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="gradient-brand h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, (session.images_captured / Math.max(session.images_expected, 1)) * 100)}%`,
                    }}
                  />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {session.images_captured} / {session.images_expected} captures analyzed
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
