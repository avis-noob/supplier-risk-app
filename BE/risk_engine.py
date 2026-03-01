"""Supplier risk scoring logic."""

import pandas as pd


def get_risk_level(score: float) -> str:
    """Return risk level based on score: Red (>60), Amber (30-60), Green (<30)."""
    if score > 60:
        return "Red"
    if score >= 30:
        return "Amber"
    return "Green"


def calculate_risk_score(otd_pct: float, defect_rate_pct: float, lead_time_days: float) -> float:
    """Calculate risk score: (100 - OTD%) + (Defect Rate% * 2) + (Lead Time Days / 2)."""
    return round((100 - otd_pct) + (defect_rate_pct * 2) + (lead_time_days / 2), 2)


def analyze_suppliers(df: pd.DataFrame) -> list[dict]:
    """
    Analyze supplier data and return list of suppliers with scores and risk levels.
    Expects columns: Supplier Name, On Time Delivery %, Defect Rate %, Lead Time Days
    """
    required_cols = ["Supplier Name", "On Time Delivery %", "Defect Rate %", "Lead Time Days"]
    missing = [c for c in required_cols if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required columns: {', '.join(missing)}")

    results = []
    for _, row in df.iterrows():
        score = calculate_risk_score(
            row["On Time Delivery %"],
            row["Defect Rate %"],
            row["Lead Time Days"],
        )
        results.append({
            "supplier_name": str(row["Supplier Name"]),
            "on_time_delivery_pct": float(row["On Time Delivery %"]),
            "defect_rate_pct": float(row["Defect Rate %"]),
            "lead_time_days": float(row["Lead Time Days"]),
            "risk_score": score,
            "risk_level": get_risk_level(score),
        })

    # Sort by risk score descending (highest risk first)
    results.sort(key=lambda x: x["risk_score"], reverse=True)
    return results
