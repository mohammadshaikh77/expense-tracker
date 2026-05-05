import { Router, type IRouter } from "express";
import { eq, and, gte, lte, sql, desc } from "drizzle-orm";
import { db, expensesTable, categoriesTable, budgetsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/analytics/summary", async (_req, res): Promise<void> => {
  const now = new Date();
  const thisMonth = now.toISOString().slice(0, 7);
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonth = lastMonthDate.toISOString().slice(0, 7);

  const [thisMonthData] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${expensesTable.amount}), 0)`,
      count: sql<number>`COUNT(*)`,
    })
    .from(expensesTable)
    .where(
      and(
        gte(expensesTable.date, thisMonth + "-01"),
        lte(expensesTable.date, thisMonth + "-31")
      )
    );

  const [lastMonthData] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${expensesTable.amount}), 0)`,
    })
    .from(expensesTable)
    .where(
      and(
        gte(expensesTable.date, lastMonth + "-01"),
        lte(expensesTable.date, lastMonth + "-31")
      )
    );

  const [anomalyData] = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(expensesTable)
    .where(eq(expensesTable.is_anomaly, true));

  const thisTotal = Number(thisMonthData?.total ?? 0);
  const lastTotal = Number(lastMonthData?.total ?? 0);
  const changePercentage = lastTotal > 0
    ? ((thisTotal - lastTotal) / lastTotal) * 100
    : 0;

  const daysInMonth = now.getDate();
  const avgDailySpend = daysInMonth > 0 ? thisTotal / daysInMonth : 0;

  // Top category this month
  const topCategoryRows = await db
    .select({
      name: categoriesTable.name,
      total: sql<string>`SUM(${expensesTable.amount})`,
    })
    .from(expensesTable)
    .leftJoin(categoriesTable, eq(expensesTable.category_id, categoriesTable.id))
    .where(
      and(
        gte(expensesTable.date, thisMonth + "-01"),
        lte(expensesTable.date, thisMonth + "-31")
      )
    )
    .groupBy(categoriesTable.name)
    .orderBy(desc(sql`SUM(${expensesTable.amount})`))
    .limit(1);

  const topCategory = topCategoryRows[0]?.name ?? null;

  // Budget usage
  const budgets = await db
    .select({ amount: budgetsTable.amount })
    .from(budgetsTable)
    .where(eq(budgetsTable.month, thisMonth));

  const totalBudget = budgets.reduce((sum, b) => sum + Number(b.amount), 0);
  const budgetUsagePercentage = totalBudget > 0
    ? Math.min((thisTotal / totalBudget) * 100, 100)
    : 0;

  res.json({
    total_this_month: Math.round(thisTotal * 100) / 100,
    total_last_month: Math.round(lastTotal * 100) / 100,
    change_percentage: Math.round(changePercentage * 10) / 10,
    total_expenses_count: Number(thisMonthData?.count ?? 0),
    anomaly_count: Number(anomalyData?.count ?? 0),
    top_category: topCategory,
    avg_daily_spend: Math.round(avgDailySpend * 100) / 100,
    budget_usage_percentage: Math.round(budgetUsagePercentage * 10) / 10,
  });
});

router.get("/analytics/trends", async (_req, res): Promise<void> => {
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    months.push(d.toISOString().slice(0, 7));
  }

  const trends = await Promise.all(
    months.map(async (month) => {
      const [data] = await db
        .select({
          total: sql<string>`COALESCE(SUM(${expensesTable.amount}), 0)`,
          count: sql<number>`COUNT(*)`,
        })
        .from(expensesTable)
        .where(
          and(
            gte(expensesTable.date, month + "-01"),
            lte(expensesTable.date, month + "-31")
          )
        );
      return {
        month,
        total: Math.round(Number(data?.total ?? 0) * 100) / 100,
        count: Number(data?.count ?? 0),
      };
    })
  );

  res.json(trends);
});

router.get("/analytics/anomalies", async (_req, res): Promise<void> => {
  const expenses = await db
    .select({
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
    })
    .from(expensesTable)
    .leftJoin(categoriesTable, eq(expensesTable.category_id, categoriesTable.id))
    .where(eq(expensesTable.is_anomaly, true))
    .orderBy(desc(expensesTable.date));

  res.json(expenses);
});

router.get("/analytics/category-breakdown", async (req, res): Promise<void> => {
  const month = (req.query.month as string) || new Date().toISOString().slice(0, 7);

  const breakdown = await db
    .select({
      category_id: categoriesTable.id,
      category_name: categoriesTable.name,
      color: categoriesTable.color,
      icon: categoriesTable.icon,
      total: sql<string>`COALESCE(SUM(${expensesTable.amount}), 0)`,
      count: sql<number>`COUNT(${expensesTable.id})`,
    })
    .from(categoriesTable)
    .leftJoin(
      expensesTable,
      and(
        eq(expensesTable.category_id, categoriesTable.id),
        gte(expensesTable.date, month + "-01"),
        lte(expensesTable.date, month + "-31")
      )
    )
    .groupBy(categoriesTable.id, categoriesTable.name, categoriesTable.color, categoriesTable.icon)
    .orderBy(desc(sql`SUM(${expensesTable.amount})`));

  const totalAll = breakdown.reduce((sum, b) => sum + Number(b.total), 0);

  const result = breakdown
    .filter((b) => Number(b.total) > 0)
    .map((b) => ({
      ...b,
      total: Math.round(Number(b.total) * 100) / 100,
      count: Number(b.count),
      percentage: totalAll > 0
        ? Math.round((Number(b.total) / totalAll) * 1000) / 10
        : 0,
    }));

  res.json(result);
});

export default router;
