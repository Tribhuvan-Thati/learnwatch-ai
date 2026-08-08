import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Line, LineChart } from "recharts";

import { supabase } from "@/integrations/supabase/client";
import { PageHeader, EmptyState } from "@/components/StatCard";

export const Route = createFileRoute("/_authenticated/analytics")({
  component: AnalyticsPage,
});

const FLAG_COLORS: Record<string, string> = {
  green: "var(--color-success)",
  yellow: "var(--color-warning)",
  red: "var(--color-danger)",
};

function AnalyticsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["analytics"],
    queryFn: async () => {
      const { data: reports } = await supabase
        .from("reports")
        .select("flag, performance_score, avg_attendance, report_date")
        .is("deleted_at", null)
        .order("report_date");
      return reports ?? [];
    },
  });

  if (isLoading) return <EmptyState title="Loading analytics…" />;
  const reports = data ?? [];

  const byDate = new Map<string, { date: string; score: number; attendance: number; n: number }>();
  reports.forEach((r) => {
    const entry = byDate.get(r.report_date) ?? { date: r.report_date, score: 0, attendance: 0, n: 0 };
    entry.score += r.performance_score;
    entry.attendance += r.avg_attendance;
    entry.n += 1;
    byDate.set(r.report_date, entry);
  });
  const trend = Array.from(byDate.values()).map((e) => ({
    date: e.date.slice(5),
    score: Math.round(e.score / e.n),
    attendance: Math.round((e.attendance / e.n) * 10) / 10,
  }));

  const pie = (["green", "yellow", "red"] as const).map((flag) => ({
    name: flag,
    value: reports.filter((r) => r.flag === flag).length,
  }));

  return (
    <div>
      <PageHeader title="Analytics" subtitle="Performance and attendance trends over time" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="surface animate-fade-up p-5 lg:col-span-2">
          <p className="font-heading mb-4 text-sm font-semibold">Score & attendance trend</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend}>
                <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={11} />
                <YAxis tickLine={false} axisLine={false} fontSize={11} />
                <Tooltip />
                <Line type="monotone" dataKey="score" stroke="var(--color-primary)" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="attendance" stroke="var(--color-accent)" strokeWidth={2.5} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="surface animate-fade-up p-5">
          <p className="font-heading mb-4 text-sm font-semibold">Flag distribution</p>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pie} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={3}>
                  {pie.map((entry) => (
                    <Cell key={entry.name} fill={FLAG_COLORS[entry.name]} />
                  ))}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
