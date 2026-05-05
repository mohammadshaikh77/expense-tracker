#!/usr/bin/env python3
"""
ML-powered expense categorizer using scikit-learn.
No API keys required — runs entirely locally.
Takes JSON input via stdin, outputs JSON to stdout.
"""

import sys
import json
import re

try:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import Pipeline
    import numpy as np
except ImportError:
    sys.stderr.write("scikit-learn not installed. Run: pip install scikit-learn numpy\n")
    sys.exit(1)

# ---------------------------------------------------------------------------
# Training data: (description, category_name) pairs
# These cover common real-world expense descriptions.
# ---------------------------------------------------------------------------
TRAINING_DATA = [
    # Food & Dining
    ("mcdonalds burger meal", "Food & Dining"),
    ("starbucks coffee", "Food & Dining"),
    ("pizza hut delivery", "Food & Dining"),
    ("grocery store whole foods", "Food & Dining"),
    ("restaurant dinner date", "Food & Dining"),
    ("lunch sandwich cafe", "Food & Dining"),
    ("sushi bar", "Food & Dining"),
    ("chipotle burrito", "Food & Dining"),
    ("uber eats delivery", "Food & Dining"),
    ("doordash food delivery", "Food & Dining"),
    ("coffee shop latte", "Food & Dining"),
    ("thai restaurant takeout", "Food & Dining"),
    ("grocery walmart food", "Food & Dining"),
    ("breakfast diner pancakes", "Food & Dining"),
    ("wine bottle spirits", "Food & Dining"),
    ("supermarket produce", "Food & Dining"),
    ("bakery bread pastry", "Food & Dining"),
    ("ice cream dessert", "Food & Dining"),
    ("fast food drive thru", "Food & Dining"),
    ("farmer market vegetables", "Food & Dining"),
    ("drinks bar beer", "Food & Dining"),
    ("dinner reservation", "Food & Dining"),

    # Transportation
    ("uber ride", "Transportation"),
    ("lyft cab", "Transportation"),
    ("gas station fuel", "Transportation"),
    ("subway metro ticket", "Transportation"),
    ("bus pass transit", "Transportation"),
    ("parking garage fee", "Transportation"),
    ("taxi cab ride", "Transportation"),
    ("flight ticket airline", "Transportation"),
    ("train amtrak ticket", "Transportation"),
    ("car wash", "Transportation"),
    ("auto repair mechanic", "Transportation"),
    ("toll road fee", "Transportation"),
    ("rental car enterprise", "Transportation"),
    ("oil change jiffy lube", "Transportation"),
    ("bike share citibike", "Transportation"),
    ("highway toll bridge", "Transportation"),
    ("airport shuttle", "Transportation"),
    ("scooter lime bird", "Transportation"),

    # Housing & Utilities
    ("rent apartment monthly", "Housing"),
    ("mortgage payment home", "Housing"),
    ("electric bill utility", "Housing"),
    ("water bill utility", "Housing"),
    ("internet wifi broadband", "Housing"),
    ("gas heating utility", "Housing"),
    ("phone bill mobile", "Housing"),
    ("cable tv subscription", "Housing"),
    ("trash collection utility", "Housing"),
    ("home insurance policy", "Housing"),
    ("property tax", "Housing"),
    ("landlord rent deposit", "Housing"),
    ("plumber repair home", "Housing"),
    ("electrician home repair", "Housing"),
    ("cleaning service housekeeping", "Housing"),

    # Shopping
    ("amazon online shopping", "Shopping"),
    ("target store clothes", "Shopping"),
    ("walmart retail purchase", "Shopping"),
    ("clothing shoes apparel", "Shopping"),
    ("electronics gadget", "Shopping"),
    ("ebay marketplace", "Shopping"),
    ("best buy laptop computer", "Shopping"),
    ("furniture ikea home decor", "Shopping"),
    ("book amazon kindle", "Shopping"),
    ("gift birthday present", "Shopping"),
    ("online order retail", "Shopping"),
    ("department store purchase", "Shopping"),
    ("jewelry accessories", "Shopping"),
    ("sporting goods equipment", "Shopping"),
    ("home improvement hardware", "Shopping"),
    ("toy game purchase", "Shopping"),
    ("office supplies staples", "Shopping"),

    # Healthcare
    ("doctor visit copay", "Healthcare"),
    ("pharmacy prescription drug", "Healthcare"),
    ("dental cleaning checkup", "Healthcare"),
    ("health insurance premium", "Healthcare"),
    ("gym membership fitness", "Healthcare"),
    ("vision eye doctor glasses", "Healthcare"),
    ("hospital emergency room", "Healthcare"),
    ("therapy counseling mental health", "Healthcare"),
    ("lab test blood work", "Healthcare"),
    ("vitamins supplements", "Healthcare"),
    ("urgent care clinic", "Healthcare"),
    ("physical therapy", "Healthcare"),
    ("chiropractor appointment", "Healthcare"),
    ("yoga class studio", "Healthcare"),
    ("medical equipment", "Healthcare"),

    # Entertainment
    ("netflix subscription streaming", "Entertainment"),
    ("spotify music subscription", "Entertainment"),
    ("movie theater cinema", "Entertainment"),
    ("concert ticket event", "Entertainment"),
    ("video game steam", "Entertainment"),
    ("hulu disney plus streaming", "Entertainment"),
    ("book ebook reading", "Entertainment"),
    ("museum gallery art", "Entertainment"),
    ("sports game ticket", "Entertainment"),
    ("amusement park theme park", "Entertainment"),
    ("amazon prime membership", "Entertainment"),
    ("podcast subscription", "Entertainment"),
    ("comedy club show", "Entertainment"),
    ("gaming playstation xbox", "Entertainment"),
    ("hiking camping outdoor", "Entertainment"),

    # Education
    ("tuition college university fee", "Education"),
    ("online course udemy coursera", "Education"),
    ("textbook school supplies", "Education"),
    ("certification exam test", "Education"),
    ("tutoring lesson", "Education"),
    ("workshop seminar conference", "Education"),
    ("language learning duolingo", "Education"),
    ("software learning subscription", "Education"),

    # Travel
    ("hotel airbnb accommodation", "Travel"),
    ("vacation resort holiday", "Travel"),
    ("travel insurance trip", "Travel"),
    ("luggage baggage", "Travel"),
    ("cruise ship trip", "Travel"),
    ("airfare flight booking", "Travel"),
    ("visa passport fee", "Travel"),
    ("tour guide trip", "Travel"),

    # Personal Care
    ("haircut salon barber", "Personal Care"),
    ("spa massage beauty", "Personal Care"),
    ("makeup cosmetics beauty", "Personal Care"),
    ("skincare lotion cream", "Personal Care"),
    ("nail salon manicure pedicure", "Personal Care"),
    ("gym personal trainer", "Personal Care"),
    ("barber grooming", "Personal Care"),
    ("shampoo hygiene personal", "Personal Care"),

    # Business & Professional
    ("software saas subscription", "Business"),
    ("office rent coworking", "Business"),
    ("accounting tax service", "Business"),
    ("legal attorney fee", "Business"),
    ("marketing advertising", "Business"),
    ("business card printing", "Business"),
    ("domain hosting website", "Business"),
    ("freelancer payment contractor", "Business"),
]

CATEGORIES = [
    "Food & Dining", "Transportation", "Housing", "Shopping",
    "Healthcare", "Entertainment", "Education", "Travel",
    "Personal Care", "Business"
]

# Map category name -> id (1-indexed, matching default DB seed)
CATEGORY_ID_MAP = {name: i + 1 for i, name in enumerate(CATEGORIES)}


def build_pipeline():
    texts = [desc for desc, _ in TRAINING_DATA]
    labels = [cat for _, cat in TRAINING_DATA]
    pipeline = Pipeline([
        ("tfidf", TfidfVectorizer(
            ngram_range=(1, 2),
            min_df=1,
            max_features=5000,
            analyzer="word",
            lowercase=True,
        )),
        ("clf", LogisticRegression(
            max_iter=1000,
            C=1.0,
            multi_class="multinomial",
            solver="lbfgs",
        )),
    ])
    pipeline.fit(texts, labels)
    return pipeline


def preprocess(text: str) -> str:
    text = text.lower()
    text = re.sub(r'[^a-z0-9\s]', ' ', text)
    text = re.sub(r'\s+', ' ', text).strip()
    return text


def categorize(description: str, amount: float | None, pipeline) -> dict:
    processed = preprocess(description)

    proba = pipeline.predict_proba([processed])[0]
    classes = pipeline.classes_
    top_idx = int(np.argmax(proba))
    predicted_category = classes[top_idx]
    confidence = float(proba[top_idx])

    # Boost confidence slightly based on amount (heuristics)
    if amount is not None:
        if amount > 1000 and predicted_category in ("Travel", "Housing"):
            confidence = min(confidence * 1.1, 1.0)
        elif amount < 20 and predicted_category in ("Food & Dining", "Transportation"):
            confidence = min(confidence * 1.05, 1.0)

    category_id = CATEGORY_ID_MAP.get(predicted_category, 1)
    return {
        "category_id": category_id,
        "category_name": predicted_category,
        "confidence": round(confidence, 4),
    }


def detect_anomalies(expenses: list[dict]) -> list[int]:
    """
    Detect anomalous expenses per category using IQR method.
    Returns list of expense IDs that are anomalies.
    """
    from collections import defaultdict
    by_category: dict[int, list] = defaultdict(list)
    for exp in expenses:
        by_category[exp["category_id"]].append(float(exp["amount"]))

    anomaly_ids = []
    category_amounts = {}
    for cat_id, amounts in by_category.items():
        category_amounts[cat_id] = amounts

    for exp in expenses:
        cat_id = exp["category_id"]
        amounts = category_amounts.get(cat_id, [])
        if len(amounts) < 4:
            # Not enough data — use global stats instead
            all_amounts = [float(e["amount"]) for e in expenses]
            if len(all_amounts) < 4:
                continue
            q1, q3 = np.percentile(all_amounts, [25, 75])
        else:
            q1, q3 = np.percentile(amounts, [25, 75])

        iqr = q3 - q1
        upper = q3 + 1.5 * iqr
        lower = q1 - 1.5 * iqr

        amount = float(exp["amount"])
        if amount > upper or (lower > 0 and amount < lower):
            anomaly_ids.append(exp["id"])

    return anomaly_ids


if __name__ == "__main__":
    pipeline = build_pipeline()

    raw = sys.stdin.read().strip()
    if not raw:
        print(json.dumps({"error": "No input"}))
        sys.exit(1)

    try:
        payload = json.loads(raw)
    except json.JSONDecodeError as e:
        print(json.dumps({"error": f"Invalid JSON: {e}"}))
        sys.exit(1)

    action = payload.get("action", "categorize")

    if action == "categorize":
        description = payload.get("description", "")
        amount = payload.get("amount")
        result = categorize(description, amount, pipeline)
        print(json.dumps(result))

    elif action == "anomalies":
        expenses = payload.get("expenses", [])
        anomaly_ids = detect_anomalies(expenses)
        print(json.dumps({"anomaly_ids": anomaly_ids}))

    else:
        print(json.dumps({"error": f"Unknown action: {action}"}))
        sys.exit(1)
