import { useGetAnalyticsTrends, useGetAnomalies, useGetCategoryBreakdown, useGetAnalyticsSummary } from "@workspace/api-client-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell,
} from "recharts";
import { AlertTriangle, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { format } from "date-fns";

const CATEGORY_COLORS = [
  "#00e5ff", "#7c3aed", "#10b981", "#f59e0b",
  "#ef4444", "#3b82f6", "#ec4899", "#84cc16",
  "#f97316", "#8b5cf6",
];

export default function Analytics() {
  const { data: trends } = useGetAnalyticsTrends();
  const { data: anomalies } = useGetAnomalies();
  const { data: breakdown } = useGetCategoryBreakdown();
  const { data: summary } = useGetAnalyticsSummary();

  const trendData = trends?.map((t) => ({
    ...t,
    label: format(new Date(t.month + "-01"), "MMM"),
  })) ?? [];

  const changeVal = summary?.change_percentage ?? 0;
  const ChangeIcon = changeVal > 0 ? TrendingUp : changeVal < 0 ? TrendingDown : Minus;
  const changeColor = changeVal > 5 ? "text-red-400" : changeVal < -5 ? "text-green-400" : "text-muted-foreground";

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Analytics</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Spending patterns and ML insights</p>
      </div>

      {/* Month-over-month pill */}
      {summary && (
        <div className="flex items-center gap-3 flex-wrap">
          <div className={`flex items-center gap-1.5 text-sm font-medium ${changeColor}`}>
            <ChangeIcon size={14} />
            <span>{Math.abs(changeVal).toFixed(1)}% {changeVal >= 0 ? "increase" : "decrease"} vs last month</span>
          </div>
          {summary.top_category && (
            <span className="text-xs text-muted-foreground bg-secondary border border-border px-2.5 py-1 rounded-full">
              Top spend: {summary.top_category}
            </span>
          )}
          <span className="text-xs text-muted-foreground bg-secondary border border-border px-2.5 py-1 rounded-full">
            ${summary.avg_daily_spend.toFixed(2)} / day avg
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Trend Bar Chart */}
        <div className="bg-card border border-border rounded-lg p-4 lg:col-span-2">
          <h2 className="text-sm font-semibold text-foreground mb-4">6-Month Spending Trend</h2>
          {trendData.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={trendData} margin={{ left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  formatter={(val: number) => [`$${val.toFixed(2)}`, "Total"]}
                  labelStyle={{ color: "hsl(var(--foreground))" }}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6, fontSize: 12 }}
                />
                <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                  {trendData.map((_, index) => (
                    <Cell key={index} fill={index === trendData.length - 1 ? "hsl(var(--primary))" : "hsl(var(--primary) / 0.4)"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No trend data yet</div>
          )}
        </div>

        {/* Category Breakdown Pie */}
        <div className="bg-card border border-border rounded-lg p-4">
          <h2 className="text-sm font-semibold text-foreground mb-4">Category Breakdown</h2>
          {breakdown && breakdown.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={breakdown} cx="50%" cy="50%" outerRadius={75} dataKey="total" nameKey="category_name">
                    {breakdown.map((entry, index) => (
                      <Cell key={index} fill={entry.color || CATEGORY_COLORS[index % CATEGORY_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number) => [`$${val.toFixed(2)}`, ""]}
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6, fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2 mt-3">
                {breakdown.map((cat, index) => (
                  <div key={cat.category_id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full" style={{ background: cat.color || CATEGORY_COLORS[index % CATEGORY_COLORS.length] }} />
                      <span className="text-foreground">{cat.category_name}</span>
                    </div>
                    <div className="flex gap-3">
                      <span className="text-muted-foreground">{cat.percentage}%</span>
                      <span className="font-medium tabular-nums">${cat.total.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">No data this month</div>
          )}
        </div>

        {/* Anomaly Detection */}
        <div className="bg-card border border-border rounded-lg p-4">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle size={14} className="text-yellow-400" />
            <h2 className="text-sm font-semibold text-foreground">Anomaly Detection</h2>
          </div>
          <p className="text-xs text-muted-foreground mb-4">
            ML-detected expenses that are statistically unusual compared to your typical spending patterns.
          </p>
          {anomalies && anomalies.length > 0 ? (
            <div className="space-y-2">
              {anomalies.map((exp) => (
                <div key={exp.id} className="flex items-center justify-between p-2.5 bg-yellow-500/5 border border-yellow-500/20 rounded-md">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{exp.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {exp.category?.name} · {exp.date}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-yellow-400 tabular-nums ml-3 shrink-0">
                    ${Number(exp.amount).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-8 text-muted-foreground">
              <div className="w-10 h-10 rounded-full bg-green-400/10 flex items-center justify-center">
                <TrendingDown size={18} className="text-green-400" />
              </div>
              <p className="text-sm">No anomalies detected</p>
              <p className="text-xs text-center">Your spending patterns look consistent. Add more expenses for better ML insights.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
