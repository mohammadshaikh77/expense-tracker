import { Router, type IRouter } from "express";
import { CategorizeExpenseBody } from "@workspace/api-zod";
import { categorizeExpense } from "../lib/ml";

const router: IRouter = Router();

router.post("/ml/categorize", async (req, res): Promise<void> => {
  const parsed = CategorizeExpenseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { description, amount } = parsed.data;

  const result = await categorizeExpense(description, amount ? Number(amount) : undefined);
  res.json(result);
});

export default router;
