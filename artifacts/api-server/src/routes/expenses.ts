import { Router, type IRouter } from "express";
import { eq, and, gte, lte, sql, desc } from "drizzle-orm";
import { db, expensesTable, categoriesTable } from "@workspace/db";
import {
  CreateExpenseBody,
  UpdateExpenseBody,
  ListExpensesQueryParams,
  GetExpenseParams,
  UpdateExpenseParams,
  DeleteExpenseParams,
} from "@workspace/api-zod";
import { categorizeExpense, detectAnomalies } from "../lib/ml";

const router: IRouter = Router();

const expenseWithCategory = {
  id: expensesTable.id,
  amount: expensesTable.amount,
  description: expensesTable.description,
  category_id: expensesTable.category_id,
  date: expensesTable.date,
  notes: expensesTable.notes,
  is_anomaly: expensesTable.is_anomaly,
  ml_confidence: expensesTable.ml_confidence,
  created_at: expensesTable.created_at,
  category: {
    id: categoriesTable.id,
    name: categoriesTable.name,
    color: categoriesTable.color,
    icon: categoriesTable.icon,
  },
};

router.get("/expenses", async (req, res): Promise<void> => {
  const query = ListExpensesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { category_id, start_date, end_date, limit = 100, offset = 0 } = query.data;

  const conditions = [];
  if (category_id) conditions.push(eq(expensesTable.category_id, category_id));
  if (start_date) conditions.push(gte(expensesTable.date, start_date as string));
  if (end_date) conditions.push(lte(expensesTable.date, end_date as string));

  const expenses = await db
    .select(expenseWithCategory)
    .from(expensesTable)
    .leftJoin(categoriesTable, eq(expensesTable.category_id, categoriesTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(desc(expensesTable.date), desc(expensesTable.created_at))
    .limit(limit ?? 100)
    .offset(offset ?? 0);

  res.json(expenses);
});

router.post("/expenses", async (req, res): Promise<void> => {
  const parsed = CreateExpenseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { amount, description, category_id, date, notes } = parsed.data;

  let finalCategoryId = category_id;
  let mlConfidence: number | null = null;

  if (!finalCategoryId) {
    try {
      const mlResult = await categorizeExpense(description, Number(amount));
      finalCategoryId = mlResult.category_id;
      mlConfidence = mlResult.confidence;
    } catch {
      finalCategoryId = 1;
    }
  }

  const [expense] = await db
    .insert(expensesTable)
    .values({
      amount: String(amount),
      description,
      category_id: finalCategoryId,
      date,
      notes: notes ?? null,
      ml_confidence: mlConfidence !== null ? String(mlConfidence) : null,
      is_anomaly: false,
    })
    .returning();

  // Run anomaly detection in background
  runAnomalyDetection().catch(() => {});

  const [result] = await db
    .select(expenseWithCategory)
    .from(expensesTable)
    .leftJoin(categoriesTable, eq(expensesTable.category_id, categoriesTable.id))
    .where(eq(expensesTable.id, expense.id));

  res.status(201).json(result);
});

router.get("/expenses/:id", async (req, res): Promise<void> => {
  const params = GetExpenseParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [expense] = await db
    .select(expenseWithCategory)
    .from(expensesTable)
    .leftJoin(categoriesTable, eq(expensesTable.category_id, categoriesTable.id))
    .where(eq(expensesTable.id, params.data.id));

  if (!expense) {
    res.status(404).json({ error: "Expense not found" });
    return;
  }

  res.json(expense);
});

router.put("/expenses/:id", async (req, res): Promise<void> => {
  const params = UpdateExpenseParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateExpenseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.amount !== undefined) updates.amount = String(parsed.data.amount);
  if (parsed.data.description !== undefined) updates.description = parsed.data.description;
  if (parsed.data.category_id !== undefined) updates.category_id = parsed.data.category_id;
  if (parsed.data.date !== undefined) updates.date = parsed.data.date;
  if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;

  const [updated] = await db
    .update(expensesTable)
    .set(updates)
    .where(eq(expensesTable.id, params.data.id))
    .returning();

  if (!updated) {
    res.status(404).json({ error: "Expense not found" });
    return;
  }

  const [result] = await db
    .select(expenseWithCategory)
    .from(expensesTable)
    .leftJoin(categoriesTable, eq(expensesTable.category_id, categoriesTable.id))
    .where(eq(expensesTable.id, updated.id));

  res.json(result);
});

router.delete("/expenses/:id", async (req, res): Promise<void> => {
  const params = DeleteExpenseParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [deleted] = await db
    .delete(expensesTable)
    .where(eq(expensesTable.id, params.data.id))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Expense not found" });
    return;
  }

  res.sendStatus(204);
});

async function runAnomalyDetection(): Promise<void> {
  const allExpenses = await db
    .select({
      id: expensesTable.id,
      amount: expensesTable.amount,
      category_id: expensesTable.category_id,
    })
    .from(expensesTable);

  if (allExpenses.length < 5) return;

  const anomalyIds = await detectAnomalies(
    allExpenses.map((e) => ({
      id: e.id,
      amount: Number(e.amount),
      category_id: e.category_id,
    }))
  );

  await db
    .update(expensesTable)
    .set({ is_anomaly: false })
    .where(sql`1=1`);

  if (anomalyIds.length > 0) {
    for (const id of anomalyIds) {
      await db
        .update(expensesTable)
        .set({ is_anomaly: true })
        .where(eq(expensesTable.id, id));
    }
  }
}

export { runAnomalyDetection };
export default router;
