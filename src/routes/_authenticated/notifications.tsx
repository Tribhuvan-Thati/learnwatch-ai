import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { PageHeader, EmptyState } from "@/components/StatCard";
import { FlagBadge } from "@/components/FlagBadge";

export const Route = createFileRoute("/_authenticated/notifications")({
  component: NotificationsPage,
});

function NotificationsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const { data: rows } = await supabase
        .from("notifications")
        .select("id, title, message, flag, read, created_at")
        .order("created_at", { ascending: false })
        .limit(60);
      return rows ?? [];
    },
  });

  if (isLoading) return <EmptyState title="Loading notifications…" />;

  return (
    <div>
      <PageHeader title="Notifications" subtitle="Alerts raised for yellow and red flagged sessions" />
      {!data?.length ? (
        <EmptyState title="No notifications" description="Flag alerts will appear here." />
      ) : (
        <div className="space-y-3">
          {data.map((item) => (
            <div key={item.id} className="surface animate-fade-up flex items-start gap-4 p-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="font-medium">{item.title}</p>
                  {item.flag ? <FlagBadge flag={item.flag} size="sm" /> : null}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{item.message}</p>
              </div>
              <span className="text-xs text-muted-foreground">
                {new Date(item.created_at).toLocaleDateString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
