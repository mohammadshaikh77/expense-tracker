import { useState } from "react";
import { useCreateExpense, useListCategories, useCategorizeExpense, getListExpensesQueryKey, getGetAnalyticsSummaryQueryKey, getGetCategoryBreakdownQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Sparkles, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export default function AddExpenseModal() {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [date, setDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [notes, setNotes] = useState("");
  const [mlSuggestion, setMlSuggestion] = useState<{ category_id: number; category_name: string; confidence: number } | null>(null);
  const [mlLoading, setMlLoading] = useState(false);

  const { data: categories } = useListCategories();
  const createExpense = useCreateExpense();
  const categorize = useCategorizeExpense();
  const qc = useQueryClient();
  const { toast } = useToast();

  async function fetchMlSuggestion(desc: string) {
    if (desc.length < 3) return;
    setMlLoading(true);
    try {
      const result = await categorize.mutateAsync({ data: { description: desc, amount: amount ? Number(amount) : undefined } });
      setMlSuggestion(result);
      if (!categoryId) setCategoryId(result.category_id);
    } catch {
      // ignore
    } finally {
      setMlLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!amount || !description || !date) return;
    await createExpense.mutateAsync({
      data: { amount: Number(amount), description, category_id: categoryId ?? undefined, date, notes: notes || undefined },
    });
    qc.invalidateQueries({ queryKey: getListExpensesQueryKey() });
    qc.invalidateQueries({ queryKey: getGetAnalyticsSummaryQueryKey() });
    qc.invalidateQueries({ queryKey: getGetCategoryBreakdownQueryKey() });
    toast({ title: "Expense added", description: `$${amount} logged successfully` });
    setOpen(false);
    setDescription(""); setAmount(""); setCategoryId(null); setNotes(""); setMlSuggestion(null);
    setDate(format(new Date(), "yyyy-MM-dd"));
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90 transition-opacity"
      >
        <Plus size={14} />
        Add Expense
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
      <div className="relative bg-card border border-border rounded-lg p-6 w-full max-w-md mx-4 shadow-xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-base font-semibold text-foreground">Add Expense</h2>
          <button onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground"><X size={16} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Description</label>
            <input
              autoFocus
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              onBlur={() => fetchMlSuggestion(description)}
              placeholder="e.g. Starbucks coffee, Uber ride..."
              className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              required
            />
            {mlLoading && (
              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1"><Sparkles size={10} /> Analyzing...</p>
            )}
            {mlSuggestion && !mlLoading && (
              <p className="text-xs text-primary mt-1 flex items-center gap-1">
                <Sparkles size={10} />
                ML suggests: <strong>{mlSuggestion.category_name}</strong> ({Math.round(mlSuggestion.confidence * 100)}% confident)
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Amount ($)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                required
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                required
              />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Category</label>
            <select
              value={categoryId ?? ""}
              onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}
              className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="">Auto-detect (ML)</option>
              {categories?.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Notes (optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any additional notes..."
              rows={2}
              className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={createExpense.isPending}
              className="flex-1 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {createExpense.isPending ? "Saving..." : "Add Expense"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 bg-secondary text-foreground rounded-md text-sm hover:bg-muted transition-colors">
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
