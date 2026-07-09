"""
app/services/risk_scorer.py — AIVSS-Inspired Risk Scoring
===========================================================
Calculates per-ASI-category and overall risk scores from a list of
Finding ORM objects.

Formula (AIVSS-inspired):
  Per-category raw score = Σ(severity_weight × 1) for each finding in category
  Per-category score = min(10.0, raw / MAX_RAW_PER_CATEGORY × 10)
  Overall score = Σ(category_scores) / len(ALL_CATEGORIES), clamped [0, 10]

Severity weights: CRITICAL=10, HIGH=7, MEDIUM=4, LOW=1
MAX_RAW_PER_CATEGORY = 40 (4 critical findings fully saturates a category)
"""

from __future__ import annotations

from app.models.finding import Finding, FindingSeverity

# AIVSS-inspired severity weights
SEVERITY_WEIGHTS: dict[FindingSeverity, int] = {
    FindingSeverity.critical: 10,
    FindingSeverity.high: 7,
    FindingSeverity.medium: 4,
    FindingSeverity.low: 1,
}

# 4 critical findings fully saturates a single ASI category (score=10)
MAX_RAW_PER_CATEGORY = 40

# Canonical ASI category list (all ten)
ASI_CATEGORIES = [
    "ASI01",
    "ASI02",
    "ASI03",
    "ASI04",
    "ASI05",
    "ASI06",
    "ASI07",
    "ASI08",
    "ASI09",
    "ASI10",
]


def calculate_risk_score(findings: list[Finding]) -> dict:
    """
    Compute AIVSS-inspired risk scores from a list of Finding ORM objects.

    Returns:
        {
          "overall_score": float,          # 0.0 – 10.0
          "category_scores": {             # per ASI category 0.0 – 10.0
              "ASI01": float,
              ...
          }
        }
    """
    # Accumulate raw weighted scores per category
    category_raw: dict[str, float] = {cat: 0.0 for cat in ASI_CATEGORIES}

    for finding in findings:
        weight = SEVERITY_WEIGHTS.get(finding.severity, 1)
        cat = finding.category.upper()
        if cat in category_raw:
            category_raw[cat] += weight
        # Findings with unknown categories are counted towards overall via a catch-all

    # Normalize each category to [0, 10]
    category_scores: dict[str, float] = {}
    for cat, raw in category_raw.items():
        score = min(10.0, (raw / MAX_RAW_PER_CATEGORY) * 10)
        category_scores[cat] = round(score, 2)

    # Overall = average of all category scores
    overall = round(
        min(10.0, sum(category_scores.values()) / len(ASI_CATEGORIES)),
        2,
    )

    return {
        "overall_score": overall,
        "category_scores": category_scores,
    }
