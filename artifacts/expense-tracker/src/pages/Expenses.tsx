import { useState } from "react";
import { useListExpenses, useDeleteExpense, getListExpensesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Search, Trash2, Filter } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import AddExpenseModal from "@/components/AddExpenseModal";
import EditExpenseModal from "@/components/EditExpenseModal";

export default function Expenses() {
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const { toast } = useToast();
  const qc = useQueryClient();

  const params: Record<string, string | number> = {};
  if (filterCategory) params.category_id = Number(filterCategory);
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;

  const { data: expenses, isLoading } = useListExpenses(params as any);
  const deleteExpense = useDeleteExpense();

  const filtered = expenses?.filter((e) =>
    e.description.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  async function handleDelete(id: number, desc: string) {
    if (!confirm(`Delete "${desc}"?`)) return;
    await deleteExpense.mutateAsync({ id });
    qc.invalidateQueries({ queryKey: getListExpensesQueryKey() });
    toast({ title: "Expense deleted" });
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Expenses</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {filtered.length} transaction{filtered.length !== 1 ? "s" : ""}
          </p>
        </div>
        <AddExpenseModal />
      </div>

      {/* Filters */}
      <div className="bg-card border border-border rounded-lg p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            className="w-full pl-9 pr-3 py-2 bg-secondary border border-border rounded-md text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            placeholder="Search expenses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <input
          type="date"
          className="px-3 py-2 bg-secondary border border-border rounded-md text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <input
          type="date"
          className="px-3 py-2 bg-secondary border border-border rounded-md text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
        {(startDate || endDate || search) && (
          <button
            onClick={() => { setSearch(""); setStartDate(""); setEndDate(""); setFilterCategory(""); }}
            className="px-3 py-2 bg-secondary border border-border rounded-md text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1.5"
          >
            <Filter size={12} />
            Clear
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground text-sm">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-12 flex flex-col items-center gap-3 text-muted-foreground">
            <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
              <Search size={20} className="opacity-40" />
            </div>
            <p className="text-sm">No expenses found</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/50">
                <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium uppercase tracking-wider">Description</th>
                <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium uppercase tracking-wider hidden sm:table-cell">Category</th>
                <th className="text-left px-4 py-3 text-xs text-muted-foreground font-medium uppercase tracking-wider hidden md:table-cell">Date</th>
                <th className="text-right px-4 py-3 text-xs text-muted-foreground font-medium uppercase tracking-wider">Amount</th>
                <th className="px-4 py-3 w-16"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((exp) => (
                <tr key={exp.id} className="border-b border-border last:border-0 hover:bg-secondary/30 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      {exp.is_anomaly && <AlertTriangle size={12} className="text-yellow-400 shrink-0" />}
                      <div>
                        <p className="text-foreground font-medium">{exp.description}</p>
                        {exp.notes && <p className="text-xs text-muted-foreground truncate max-w-[200px]">{exp.notes}</p>}
                        {exp.ml_confidence != null && (
                          <p className="text-xs text-primary/60">ML {Math.round(Number(exp.ml_confidence) * 100)}% confidence</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell">
                    <span className="flex items-center gap-1.5 text-xs">
                      <span className="w-2 h-2 rounded-full" style={{ background: exp.category?.color ?? "#6366f1" }} />
                      <span className="text-muted-foreground">{exp.category?.name ?? "Uncategorized"}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell text-muted-foreground text-xs">{exp.date}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-foreground">
                    ${Number(exp.amount).toFixed(2)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1 justify-end">
                      <EditExpenseModal expense={exp} />
                      <button
                        onClick={() => handleDelete(exp.id, exp.description)}
                        className="p-1.5 rounded-md text-muted-foreground hover:text-red-400 hover:bg-red-400/10 transition-colors"
                        title="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
