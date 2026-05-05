import { useGetAnalyticsSummary, useListExpenses, useGetAnomalies, useGetCategoryBreakdown } from "@workspace/api-client-react";
import { TrendingUp, TrendingDown, AlertTriangle, DollarSign, Activity, Target, Calendar } from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { format } from "date-fns";
import AddExpenseModal from "@/components/AddExpenseModal";

function StatCard({ label, value, sub, icon: Icon, trend }: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  trend?: "up" | "down" | "neutral";
}) {
  return (
    <div className="bg-card border border-border rounded-lg p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground font-medium uppercase tracking-wider">{label}</span>
        <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center">
          <Icon size={14} className="text-primary" />
        </div>
      </div>
      <div>
        <p className="text-2xl font-bold text-foreground tabular-nums">{value}</p>
        {sub && (
          <p className={`text-xs mt-1 flex items-center gap-1 ${
            trend === "up" ? "text-red-400" : trend === "down" ? "text-green-400" : "text-muted-foreground"
          }`}>
            {trend === "up" && <TrendingUp size={11} />}
            {trend === "down" && <TrendingDown size={11} />}
            {sub}
          </p>
        )}
      </div>
    </div>
  );
}

const RADIAN = Math.PI / 180;
function CustomLabel({ cx, cy, midAngle, innerRadius, outerRadius, name, percent }: any) {
  if (percent < 0.05) return null;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize={10} fontWeight="600">
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
}

export default function Dashboard() {
  const { data: summary, isLoading: loadingSummary } = useGetAnalyticsSummary();
  const { data: recentExpenses } = useListExpenses({ limit: 8 });
  const { data: anomalies } = useGetAnomalies();
  const { data: breakdown } = useGetCategoryBreakdown();

  const currentMonth = format(new Date(), "MMMM yyyy");

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">{currentMonth}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Financial overview</p>
        </div>
        <AddExpenseModal />
      </div>

      {/* Stats */}
      {loadingSummary ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-card border border-border rounded-lg p-4 h-28 animate-pulse" />
          ))}
        </div>
      ) : summary ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="This Month"
            value={`$${summary.total_this_month.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
            sub={`${summary.change_percentage >= 0 ? "+" : ""}${summary.change_percentage.toFixed(1)}% vs last month`}
            icon={DollarSign}
            trend={summary.change_percentage > 5 ? "up" : summary.change_percentage < -5 ? "down" : "neutral"}
          />
          <StatCard
            label="Transactions"
            value={String(summary.total_expenses_count)}
            sub={`Avg $${summary.avg_daily_spend.toFixed(2)}/day`}
            icon={Activity}
            trend="neutral"
          />
          <StatCard
            label="Budget Used"
            value={`${summary.budget_usage_percentage.toFixed(1)}%`}
            sub={summary.budget_usage_percentage > 90 ? "Over budget warning" : "On track"}
            icon={Target}
            trend={summary.budget_usage_percentage > 90 ? "up" : "neutral"}
          />
          <StatCard
            label="Anomalies"
            value={String(summary.anomaly_count)}
            sub={summary.anomaly_count > 0 ? "Unusual spending detected" : "All normal"}
            icon={AlertTriangle}
            trend={summary.anomaly_count > 0 ? "up" : "neutral"}
          />
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Category Breakdown */}
        <div className="lg:col-span-2 bg-card border border-border rounded-lg p-4">
          <h2 className="text-sm font-semibold text-foreground mb-4">Spending by Category</h2>
          {breakdown && breakdown.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={breakdown}
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    innerRadius={35}
                    dataKey="total"
                    nameKey="category_name"
                    labelLine={false}
                    label={CustomLabel}
                  >
                    {breakdown.map((entry, index) => (
                      <Cell key={index} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number) => [`$${val.toFixed(2)}`, ""]}
                    contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 6, fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2 mt-2">
                {breakdown.slice(0, 5).map((cat) => (
                  <div key={cat.category_id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: cat.color }} />
                      <span className="text-foreground">{cat.category_name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-muted-foreground">{cat.percentage}%</span>
                      <span className="text-foreground font-medium tabular-nums">${cat.total.toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
              No expenses this month
            </div>
          )}
        </div>

        {/* Right column */}
        <div className="lg:col-span-3 space-y-4">
          {/* Anomaly Alert */}
          {anomalies && anomalies.length > 0 && (
            <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle size={14} className="text-yellow-400" />
                <h3 className="text-sm font-semibold text-yellow-400">Unusual Spending Detected</h3>
              </div>
              <div className="space-y-1.5">
                {anomalies.slice(0, 3).map((exp) => (
                  <div key={exp.id} className="flex items-center justify-between text-xs">
                    <span className="text-foreground">{exp.description}</span>
                    <span className="text-yellow-400 font-medium tabular-nums">${Number(exp.amount).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Expenses */}
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-foreground">Recent Transactions</h2>
              <Calendar size={14} className="text-muted-foreground" />
            </div>
            {recentExpenses && recentExpenses.length > 0 ? (
              <div className="space-y-2">
                {recentExpenses.map((exp) => (
                  <div key={exp.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ background: exp.category?.color ?? "#6366f1" }}
                      />
                      <div className="min-w-0">
                        <p className="text-sm text-foreground truncate">{exp.description}</p>
                        <p className="text-xs text-muted-foreground">{exp.category?.name} · {exp.date}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      {exp.is_anomaly && <AlertTriangle size={11} className="text-yellow-400" />}
                      <span className="text-sm font-semibold tabular-nums">${Number(exp.amount).toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-32 flex flex-col items-center justify-center text-muted-foreground text-sm gap-2">
                <DollarSign size={24} className="opacity-30" />
                <p>No expenses yet. Add your first one.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
