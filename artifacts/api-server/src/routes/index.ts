import { Router, type IRouter } from "express";
import healthRouter from "./health";
import categoriesRouter from "./categories";
import expensesRouter from "./expenses";
import budgetsRouter from "./budgets";
import analyticsRouter from "./analytics";
import mlRouter from "./ml";

const router: IRouter = Router();

router.use(healthRouter);
router.use(categoriesRouter);
router.use(expensesRouter);
router.use(budgetsRouter);
router.use(analyticsRouter);
router.use(mlRouter);

export default router;
