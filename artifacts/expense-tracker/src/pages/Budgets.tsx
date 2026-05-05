import { useState } from "react";
import { useListBudgets, useListCategories, useCreateBudget, useDeleteBudget, getListBudgetsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Target, TrendingUp, TrendingDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export default function Budgets() {
  const currentMonth = format(new Date(), "yyyy-MM");
  const [month, setMonth] = useState(currentMonth);
  const [showForm, setShowForm] = useState(false);
  const [formCategoryId, setFormCategoryId] = useState("");
  const [formAmount, setFormAmount] = useState("");

  const { data: budgets, isLoading } = useListBudgets({ month });
  const { data: categories } = useListCategories();
  const createBudget = useCreateBudget();
  const deleteBudget = useDeleteBudget();
  const qc = useQueryClient();
  const { toast } = useToast();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formCategoryId || !formAmount) return;
    await createBudget.mutateAsync({
      data: { category_id: Number(formCategoryId), amount: Number(formAmount), month },
    });
    qc.invalidateQueries({ queryKey: getListBudgetsQueryKey() });
    setShowForm(false);
    setFormCategoryId("");
    setFormAmount("");
    toast({ title: "Budget saved" });
  }

  async function handleDelete(id: number) {
    await deleteBudget.mutateAsync({ id });
    qc.invalidateQueries({ queryKey: getListBudgetsQueryKey() });
    toast({ title: "Budget removed" });
  }

  const totalBudget = budgets?.reduce((s, b) => s + b.amount, 0) ?? 0;
  const totalSpent = budgets?.reduce((s, b) => s + b.spent, 0) ?? 0;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Budgets</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Set monthly spending limits per category</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="px-3 py-2 bg-secondary border border-border rounded-md text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <button
            onClick={() => setShowForm(!showForm)}
            className="flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90 transition-opacity"
          >
            <Plus size={14} />
            Add Budget
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: "Total Budget", value: `$${totalBudget.toFixed(2)}`, icon: Target },
          { label: "Total Spent", value: `$${totalSpent.toFixed(2)}`, icon: TrendingUp },
          { label: "Remaining", value: `$${(totalBudget - totalSpent).toFixed(2)}`, icon: TrendingDown },
        ].map(({ label, value, icon: Icon }) => (
          <div key={label} className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center gap-2 mb-1">
              <Icon size={13} className="text-primary" />
              <span className="text-xs text-muted-foreground uppercase tracking-wider">{label}</span>
            </div>
            <p className="text-xl font-bold tabular-nums">{value}</p>
          </div>
        ))}
      </div>

      {/* Add Budget Form */}
      {showForm && (
        <form onSubmit={handleSubmit} className="bg-card border border-border rounded-lg p-4 flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1">
            <label className="text-xs text-muted-foreground mb-1 block">Category</label>
            <select
              value={formCategoryId}
              onChange={(e) => setFormCategoryId(e.target.value)}
              className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              required
            >
              <option value="">Select category...</option>
              {categories?.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className="text-xs text-muted-foreground mb-1 block">Monthly Limit ($)</label>
            <input
              type="number"
              min="1"
              step="0.01"
              value={formAmount}
              onChange={(e) => setFormAmount(e.target.value)}
              placeholder="500.00"
              className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              required
            />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90">
              Save
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 bg-secondary text-foreground rounded-md text-sm hover:bg-muted">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Budget List */}
      <div className="space-y-3">
        {isLoading ? (
          [...Array(3)].map((_, i) => (
            <div key={i} className="bg-card border border-border rounded-lg p-4 h-20 animate-pulse" />
          ))
        ) : budgets && budgets.length > 0 ? (
          budgets.map((budget) => {
            const overBudget = budget.spent > budget.amount;
            const pct = Math.min((budget.spent / budget.amount) * 100, 100);
            return (
              <div key={budget.id} className="bg-card border border-border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: budget.category?.color ?? "#6366f1" }} />
                    <span className="text-sm font-medium text-foreground">{budget.category?.name}</span>
                    {overBudget && (
                      <span className="text-xs text-red-400 bg-red-400/10 px-2 py-0.5 rounded-full">Over budget</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground tabular-nums">
                      ${budget.spent.toFixed(2)} / ${budget.amount.toFixed(2)}
                    </span>
                    <button
                      onClick={() => handleDelete(budget.id)}
                      className="p-1 text-muted-foreground hover:text-red-400 transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
                <div className="w-full bg-secondary rounded-full h-1.5">
                  <div
                    className="h-1.5 rounded-full transition-all duration-500"
                    style={{
                      width: `${pct}%`,
                      background: overBudget ? "rgb(248, 113, 113)" : budget.category?.color ?? "hsl(var(--primary))",
                    }}
                  />
                </div>
                <div className="flex justify-between mt-1.5">
                  <span className="text-xs text-muted-foreground">{budget.percentage.toFixed(1)}% used</span>
                  <span className={`text-xs font-medium tabular-nums ${overBudget ? "text-red-400" : "text-green-400"}`}>
                    {overBudget ? `-$${Math.abs(budget.remaining).toFixed(2)} over` : `$${budget.remaining.toFixed(2)} left`}
                  </span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="bg-card border border-border rounded-lg p-12 flex flex-col items-center gap-3 text-muted-foreground">
            <Target size={28} className="opacity-30" />
            <p className="text-sm">No budgets set for {format(new Date(month + "-01"), "MMMM yyyy")}</p>
            <button
              onClick={() => setShowForm(true)}
              className="text-xs text-primary hover:underline"
            >
              Create your first budget
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
