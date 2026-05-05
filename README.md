# Spendly — Smart Expense Tracker with Python ML

A full-stack expense tracker that uses **machine learning** to automatically categorize expenses, detect anomalous spending, and provide intelligent financial insights — all without any external API keys.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Machine Learning Model](#machine-learning-model)
3. [How the ML Works — Step by Step](#how-the-ml-works--step-by-step)
4. [Anomaly Detection Algorithm](#anomaly-detection-algorithm)
5. [Tech Stack](#tech-stack)
6. [Architecture](#architecture)
7. [Features](#features)
8. [Project Structure](#project-structure)
9. [Setup & Running Locally](#setup--running-locally)
10. [API Endpoints](#api-endpoints)

---

## Project Overview

Spendly is a smart personal finance tracker that combines a modern React web interface with a Python machine learning backend. When a user adds an expense, the app automatically:

- **Predicts the category** (e.g., "Starbucks coffee" → Food & Dining) using a text classification ML model
- **Detects anomalies** (e.g., a $950 car repair when you normally spend $30 on transport) using statistical ML
- **Visualizes trends** through interactive charts and dashboards

The ML runs entirely **locally** — no OpenAI, no Gemini, no API keys needed. Everything is powered by scikit-learn and standard Python libraries.

---

## Machine Learning Model

### Model: TF-IDF + Logistic Regression Pipeline

The expense categorization uses a **scikit-learn Pipeline** with two stages:

#### Stage 1: TF-IDF Vectorizer (Feature Extraction)

**TF-IDF** stands for **Term Frequency – Inverse Document Frequency**. It converts raw text (expense descriptions) into numerical feature vectors that the model can understand.

- **Term Frequency (TF)**: How often a word appears in this expense description
- **Inverse Document Frequency (IDF)**: Penalizes words that appear very commonly across all descriptions (e.g., "the", "a") and rewards rare, meaningful words (e.g., "netflix", "pharmacy")

**Configuration used:**
```python
TfidfVectorizer(
    ngram_range=(1, 2),    # Uses single words AND pairs of words
    min_df=1,              # Include all words (even if seen once)
    max_features=5000,     # Keep top 5000 most informative features
    analyzer="word",       # Analyze at word level
    lowercase=True,        # Convert everything to lowercase
)
```

The `ngram_range=(1, 2)` is important — it captures **phrases** like "whole foods", "uber eats", "credit card" as single features, not just individual words. This significantly improves accuracy for expense descriptions.

#### Stage 2: Logistic Regression Classifier

**Logistic Regression** is a supervised classification algorithm. Despite its name, it is used for classification (not regression). For multi-class problems (10 expense categories), it uses the **multinomial** variant with **softmax** to output a probability distribution across all categories.

**Configuration used:**
```python
LogisticRegression(
    max_iter=1000,            # Maximum optimization iterations
    C=1.0,                    # Regularization strength (inverse)
    multi_class="multinomial",# One model for all classes simultaneously
    solver="lbfgs",           # L-BFGS optimizer (efficient for multinomial)
)
```

**Why Logistic Regression over a Neural Network?**
- Expense descriptions are short (2–5 words) — neural networks need much more text
- Logistic Regression trains in milliseconds, not minutes
- Highly interpretable — you can see which words drive which categories
- Produces well-calibrated probability scores (our confidence percentages)
- Works perfectly with < 1000 training examples

---

## How the ML Works — Step by Step

### Training Phase (happens at startup)

```
Training Data (labeled examples)
        ↓
"starbucks coffee"  → Food & Dining
"uber ride"         → Transportation
"monthly rent"      → Housing
"amazon shopping"   → Shopping
... (200+ examples across 10 categories)
        ↓
TF-IDF Vectorizer.fit_transform()
        ↓
Numerical Feature Matrix (n_samples × 5000 features)
        ↓
LogisticRegression.fit()
        ↓
Trained Model (weights learned for each category)
```

### Prediction Phase (when user types a description)

```
User Input: "Chipotle burrito bowl"
        ↓
Preprocessing: lowercase + remove punctuation
→ "chipotle burrito bowl"
        ↓
TF-IDF Vectorizer.transform()
→ [0, 0, 0.45, 0, 0.62, 0, 0.38, ...] (sparse vector)
        ↓
LogisticRegression.predict_proba()
→ {Food & Dining: 0.87, Transportation: 0.04, Shopping: 0.03, ...}
        ↓
Output: category="Food & Dining", confidence=87%
```

### Communication: Node.js ↔ Python

The Express.js server communicates with the Python ML script via **child_process**:

```
React Frontend
    ↓ HTTP POST /api/ml/categorize
Express.js (Node.js)
    ↓ spawn("python3", ["ml_categorizer.py"])
    ↓ stdin.write(JSON.stringify({action: "categorize", description: "..."}))
Python scikit-learn Model
    ↓ stdout.write(JSON.stringify({category_id: 1, confidence: 0.87}))
Express.js
    ↓ HTTP Response
React Frontend → Shows "Food & Dining (87% confidence)"
```

**Why this architecture?**
- The ML model is trained once at startup, then reused for every prediction (fast inference)
- JSON over stdin/stdout is a simple, language-agnostic IPC mechanism
- Python ML ecosystem (scikit-learn) is far richer than Node.js ML libraries
- No separate ML server to manage — it's spawned on demand

---

## Anomaly Detection Algorithm

### Method: IQR (Interquartile Range) — Per-Category Statistical Analysis

For each expense category, we compute the **statistical distribution** of spending amounts and flag outliers using the **IQR method** — the same method used in box plots.

**Algorithm:**

```python
for each category:
    amounts = [all expense amounts in this category]
    
    Q1 = 25th percentile of amounts
    Q3 = 75th percentile of amounts
    IQR = Q3 - Q1
    
    upper_fence = Q3 + 1.5 × IQR   # Tukey's fence
    lower_fence = Q1 - 1.5 × IQR
    
    if expense_amount > upper_fence:
        → ANOMALY (unusually HIGH for this category)
    if expense_amount < lower_fence (and lower_fence > 0):
        → ANOMALY (unusually LOW — possible refund/error)
```

**Example:**
```
Your Transportation expenses: [$8, $12, $15, $22, $18, $30, $25, $950]

Q1 = $13.50, Q3 = $26.25
IQR = $12.75
Upper fence = $26.25 + (1.5 × $12.75) = $45.38

$950 >> $45.38 → ANOMALY DETECTED: "Car repair - mechanic $950"
```

**Why IQR over Z-score?**
- IQR is **robust to outliers** — it's based on medians/quartiles, not means
- Z-score is distorted when the data already contains outliers
- IQR works well with as few as 5–10 data points
- The 1.5× IQR rule is the standard used in statistics (Tukey, 1977)

**Fallback**: If a category has fewer than 4 expenses, we fall back to global IQR across all expenses to avoid false positives.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18 + TypeScript |
| UI Framework | Tailwind CSS v4 |
| Charts | Recharts |
| Routing | Wouter |
| State/Data | TanStack React Query |
| Backend | Express.js 5 (Node.js) |
| ML Engine | Python 3 + scikit-learn |
| Database | PostgreSQL |
| ORM | Drizzle ORM |
| API Contract | OpenAPI 3.1 + Orval codegen |
| Validation | Zod |
| Build Tool | Vite (frontend), esbuild (backend) |
| Package Manager | pnpm (monorepo) |

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                  React Frontend                      │
│  Dashboard │ Expenses │ Budgets │ Analytics          │
│            (Vite + TanStack Query)                   │
└─────────────────────┬───────────────────────────────┘
                      │ HTTP (REST API)
                      ▼
┌─────────────────────────────────────────────────────┐
│              Express.js API Server                   │
│  /api/expenses  /api/budgets  /api/analytics         │
│  /api/categories  /api/ml/categorize                 │
└──────────┬──────────────────────┬───────────────────┘
           │ Drizzle ORM          │ child_process spawn
           ▼                      ▼
┌──────────────────┐   ┌─────────────────────────────┐
│   PostgreSQL DB   │   │   Python ML Engine           │
│  categories       │   │   scikit-learn Pipeline      │
│  expenses         │   │   - TF-IDF Vectorizer        │
│  budgets          │   │   - Logistic Regression      │
└──────────────────┘   │   - IQR Anomaly Detection    │
                       └─────────────────────────────┘
```

---

## Features

### Dashboard
- Current month spending summary with month-over-month comparison
- Category breakdown pie chart
- Recent transactions list
- Real-time anomaly alerts
- Budget utilization percentage

### Expense Management
- Add, edit, delete expenses
- **ML auto-categorization** — just type a description
- Confidence score displayed per expense
- Search and date-range filtering
- Anomaly flag indicators

### Budget Tracking
- Set monthly budget limits per category
- Real-time progress bars showing spending vs budget
- Over-budget alerts
- Month selector to view past budgets

### Analytics
- 6-month spending trend bar chart
- Category breakdown with pie chart
- ML anomaly detection list with explanations
- Average daily spend calculation

---

## Project Structure

```
spendly/
├── artifacts/
│   ├── api-server/           # Express.js backend
│   │   └── src/
│   │       ├── lib/
│   │       │   ├── ml_categorizer.py   ← Python ML engine
│   │       │   └── ml.ts               ← Node.js→Python bridge
│   │       └── routes/
│   │           ├── expenses.ts
│   │           ├── categories.ts
│   │           ├── budgets.ts
│   │           ├── analytics.ts
│   │           └── ml.ts
│   └── expense-tracker/      # React frontend
│       └── src/
│           ├── pages/
│           │   ├── Dashboard.tsx
│           │   ├── Expenses.tsx
│           │   ├── Budgets.tsx
│           │   └── Analytics.tsx
│           └── components/
│               ├── AddExpenseModal.tsx
│               └── EditExpenseModal.tsx
├── lib/
│   ├── api-spec/
│   │   └── openapi.yaml      ← API contract (source of truth)
│   ├── api-client-react/     ← Auto-generated React Query hooks
│   ├── api-zod/              ← Auto-generated Zod validators
│   └── db/
│       └── src/schema/       ← Drizzle ORM table definitions
└── README.md
```

---

## Setup & Running Locally

### Prerequisites

- Node.js 18+
- Python 3.9+
- PostgreSQL
- pnpm (`npm install -g pnpm`)

### Installation

```bash
# Clone the repository
git clone https://github.com/mohammadshaikh77/expense-tracker.git
cd expense-tracker

# Install Node.js dependencies
pnpm install

# Install Python ML dependencies (no API keys needed!)
pip install scikit-learn numpy

# Set environment variables
export DATABASE_URL="postgresql://user:password@localhost:5432/spendly"
export SESSION_SECRET="your-secret-key"

# Push database schema
pnpm --filter @workspace/db run push

# Start the API server (terminal 1)
pnpm --filter @workspace/api-server run dev

# Start the frontend (terminal 2)
PORT=3000 BASE_PATH=/ pnpm --filter @workspace/expense-tracker run dev
```

### Running Codegen (after API changes)

```bash
pnpm --filter @workspace/api-spec run codegen
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/expenses` | List expenses (filterable) |
| POST | `/api/expenses` | Create expense (auto-ML categorized) |
| GET | `/api/expenses/:id` | Get single expense |
| PUT | `/api/expenses/:id` | Update expense |
| DELETE | `/api/expenses/:id` | Delete expense |
| GET | `/api/categories` | List all categories |
| POST | `/api/categories` | Create category |
| GET | `/api/budgets` | List budgets with spending |
| POST | `/api/budgets` | Create/update budget |
| DELETE | `/api/budgets/:id` | Delete budget |
| GET | `/api/analytics/summary` | Month summary stats |
| GET | `/api/analytics/trends` | 6-month trend data |
| GET | `/api/analytics/anomalies` | ML-detected anomalies |
| GET | `/api/analytics/category-breakdown` | Category spending breakdown |
| POST | `/api/ml/categorize` | ML categorization endpoint |

---

## ML Model: Training Data Categories

The model is trained on 200+ hand-labeled expense descriptions across 10 categories:

| # | Category | Example Descriptions |
|---|----------|---------------------|
| 1 | Food & Dining | starbucks coffee, pizza delivery, whole foods grocery |
| 2 | Transportation | uber ride, gas station, subway ticket, car repair |
| 3 | Housing | monthly rent, electric bill, internet wifi, plumber |
| 4 | Shopping | amazon purchase, target store, best buy electronics |
| 5 | Healthcare | doctor visit, pharmacy prescription, gym membership |
| 6 | Entertainment | netflix subscription, spotify, movie theater, concert |
| 7 | Education | udemy course, textbook, online certification |
| 8 | Travel | hotel airbnb, flight ticket, vacation resort |
| 9 | Personal Care | haircut salon, spa massage, nail salon |
| 10 | Business | software saas, office rent, accounting service |

---

## College Presentation Notes

### Key Technical Points to Highlight

1. **No External Dependencies for ML** — Unlike ChatGPT-powered apps, this uses classical ML (scikit-learn) entirely on-device. No API costs, no internet required for ML.

2. **Two ML Techniques Combined**:
   - *Supervised Learning* (TF-IDF + Logistic Regression) for categorization
   - *Unsupervised/Statistical ML* (IQR method) for anomaly detection

3. **Real-world Architecture**: The IPC bridge between Node.js and Python demonstrates polyglot microservice communication — a pattern used at companies like Netflix and Uber.

4. **Full-stack Integration**: OpenAPI spec → auto-generated TypeScript types → validated Express routes → validated React Query hooks. This is contract-first API design.

5. **Model Accuracy**: For short text classification with limited training data, TF-IDF + Logistic Regression typically achieves 85–95% accuracy. Neural approaches would require 10–100× more labeled data.

---

*Built with React, Express.js, Python scikit-learn, and PostgreSQL. Zero API keys required.*
