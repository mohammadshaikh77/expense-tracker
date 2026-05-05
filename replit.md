# Spendly — Smart Expense Tracker

## Overview

Full-stack expense tracker with Python ML-powered auto-categorization, anomaly detection, and spending analytics. No API keys required — all ML runs locally via scikit-learn.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/expense-tracker)
- **API framework**: Express 5 (artifacts/api-server)
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **ML**: Python 3 + scikit-learn (TF-IDF + Logistic Regression)
- **Charts**: Recharts

## Features

- **ML Auto-categorization**: Type an expense description and the Python ML model predicts the category with confidence score
- **Anomaly Detection**: IQR-based statistical detection flags unusual expenses automatically
- **Dashboard**: Real-time spending summary, category pie chart, recent transactions, anomaly alerts
- **Expense Management**: Full CRUD with search, date filtering, ML confidence badges
- **Budget Tracking**: Monthly budget limits per category with progress bars
- **Analytics**: 6-month trend chart, category breakdown, anomaly list

## Key Files

- `artifacts/api-server/src/lib/ml_categorizer.py` — Python ML script (no API key needed)
- `artifacts/api-server/src/lib/ml.ts` — Node.js → Python bridge via child_process
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/expense-tracker/src/pages/` — React page components
- `lib/db/src/schema/` — Drizzle DB schema (categories, expenses, budgets)
- `lib/api-spec/openapi.yaml` — API contract (source of truth)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## DB Schema

- `categories` — id, name, color, icon
- `expenses` — id, amount, description, category_id, date, notes, is_anomaly, ml_confidence, created_at
- `budgets` — id, category_id, amount, month

## Default Categories (seeded)

1. Food & Dining, 2. Transportation, 3. Housing, 4. Shopping, 5. Healthcare,
6. Entertainment, 7. Education, 8. Travel, 9. Personal Care, 10. Business

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
