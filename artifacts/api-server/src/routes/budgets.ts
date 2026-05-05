import { Router, type IRouter } from "express";
import { eq, and, sql } from "drizzle-orm";
import { db, budgetsTable, categoriesTable, expensesTable } from "@workspace/db";
import {
  CreateBudgetBody,
  ListBudgetsQueryParams,
  DeleteBudgetParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/budgets", async (req, res): Promise<void> => {
  const query = ListBudgetsQueryParams.safeParse(req.query);
  const month = (query.success && query.data.month)
    ? (query.data.month as string)
    : new Date().toISOString().slice(0, 7);

  const budgets = await db
    .select({
      id: budgetsTable.id,
      category_id: budgetsTable.category_id,
      amount: budgetsTable.amount,
      month: budgetsTable.month,
      category: {
        id: categoriesTable.id,
        name: categoriesTable.name,
        color: categoriesTable.color,
        icon: categoriesTable.icon,
      },
    })
    .from(budgetsTable)
    .leftJoin(categoriesTable, eq(budgetsTable.category_id, categoriesTable.id))
    .where(eq(budgetsTable.month, month));

  const result = await Promise.all(
    budgets.map(async (budget) => {
      const [spending] = await db
        .select({ total: sql<string>`COALESCE(SUM(${expensesTable.amount}), 0)` })
        .from(expensesTable)
        .where(
          and(
            eq(expensesTable.category_id, budget.category_id),
            sql`${expensesTable.date} >= ${month + "-01"}`,
            sql`${expensesTable.date} <= ${month + "-31"}`
          )
        );

      const spent = Number(spending?.total ?? 0);
      const budgetAmount = Number(budget.amount);
      const remaining = budgetAmount - spent;
      const percentage = budgetAmount > 0 ? Math.min((spent / budgetAmount) * 100, 100) : 0;

      return {
        ...budget,
        amount: budgetAmount,
        spent,
        remaining,
        percentage: Math.round(percentage * 10) / 10,
      };
    })
  );

  res.json(result);
});

router.post("/budgets", async (req, res): Promise<void> => {
  const parsed = CreateBudgetBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const existing = await db
    .select()
    .from(budgetsTable)
    .where(
      and(
        eq(budgetsTable.category_id, parsed.data.category_id),
        eq(budgetsTable.month, parsed.data.month as string)
      )
    );

  let budget;
  if (existing.length > 0) {
    [budget] = await db
      .update(budgetsTable)
      .set({ amount: String(parsed.data.amount) })
      .where(eq(budgetsTable.id, existing[0].id))
      .returning();
  } else {
    [budget] = await db
      .insert(budgetsTable)
      .values({
        category_id: parsed.data.category_id,
        amount: String(parsed.data.amount),
        month: parsed.data.month as string,
      })
      .returning();
  }

  res.status(201).json({ ...budget, amount: Number(budget.amount) });
});

router.delete("/budgets/:id", async (req, res): Promise<void> => {
  const params = DeleteBudgetParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(budgetsTable).where(eq(budgetsTable.id, params.data.id));
  res.sendStatus(204);
});

export default router;
