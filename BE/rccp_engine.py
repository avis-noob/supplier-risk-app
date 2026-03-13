"""RCCP (Rough Cut Capacity Planning) analysis logic."""

import pandas as pd


def get_status(utilization_pct: float) -> str:
    """Over-capacity (>90%), At-risk (70-90%), Healthy (<70%)."""
    if utilization_pct > 90:
        return "Over-capacity"
    if utilization_pct >= 70:
        return "At-risk"
    return "Healthy"


def analyze_rccp(df: pd.DataFrame) -> list[dict]:
    """
    Analyze RCCP data and return list of resources with utilization and status.
    Expects columns: Resource Name, Available Hours, Required Hours, Period
    """
    required_cols = ["Resource Name", "Available Hours", "Required Hours", "Period"]
    missing = [c for c in required_cols if c not in df.columns]
    if missing:
        raise ValueError(f"Missing required columns: {', '.join(missing)}")

    results: list[dict] = []
    for _, row in df.iterrows():
        available = float(row["Available Hours"])
        required = float(row["Required Hours"])
        if available <= 0:
            raise ValueError("Available Hours must be greater than 0 for all rows")

        utilization = round((required / available) * 100.0, 2)
        results.append(
            {
                "resource_name": str(row["Resource Name"]),
                "available_hours": available,
                "required_hours": required,
                "utilization_pct": utilization,
                "status": get_status(utilization),
                "period": str(row["Period"]),
            }
        )

    results.sort(key=lambda x: x["utilization_pct"], reverse=True)
    return results

