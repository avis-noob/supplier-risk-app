"""FastAPI backend for Supply Chain Intelligence Platform."""

from dotenv import load_dotenv
import os
load_dotenv()

import io

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from supabase import create_client

from risk_engine import analyze_suppliers, calculate_risk_score, get_risk_level
from rccp_engine import analyze_rccp, get_status

supabase = create_client(
    os.getenv("SUPABASE_URL"),
    os.getenv("SUPABASE_KEY"),
)

app = FastAPI(title="Supply Chain Intelligence Platform API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/suppliers")
async def get_suppliers():
    """Return suppliers from Supabase with risk scores and levels."""
    if supabase is None:
        raise HTTPException(status_code=500, detail="Supabase is not configured on the server.")

    try:
        response = supabase.table("suppliers").select("*").execute()
        rows = response.data or []
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching suppliers from Supabase: {str(e)}")

    suppliers = []
    for row in rows:
        try:
            otd = float(row.get("on_time_delivery") or 0.0)
            defect = float(row.get("defect_rate") or 0.0)
            lead_time = float(row.get("lead_time_days") or 0.0)
        except (TypeError, ValueError):
            # Skip rows with bad data rather than failing the entire response
            continue

        score = calculate_risk_score(otd, defect, lead_time)
        level = get_risk_level(score)

        suppliers.append(
            {
                "id": row.get("id"),
                "supplier_name": row.get("supplier_name"),
                "on_time_delivery_pct": otd,
                "defect_rate_pct": defect,
                "lead_time_days": lead_time,
                "risk_score": score,
                "risk_level": level,
                "created_at": row.get("created_at"),
            }
        )

    suppliers.sort(key=lambda x: x["risk_score"], reverse=True)
    return {"suppliers": suppliers}


@app.get("/api/rccp")
async def get_rccp():
    """Return RCCP utilization from Supabase."""
    if supabase is None:
        raise HTTPException(status_code=500, detail="Supabase is not configured on the server.")

    try:
        response = supabase.table("rccp_data").select("*").execute()
        rows = response.data or []
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching RCCP data from Supabase: {str(e)}")

    resources = []
    for row in rows:
        try:
            available = float(row.get("available_hours") or 0.0)
            required = float(row.get("required_hours") or 0.0)
        except (TypeError, ValueError):
            continue

        if available <= 0:
            # Skip invalid rows instead of failing everything
            continue

        utilization = round((required / available) * 100.0, 2)
        status = get_status(utilization)

        resources.append(
            {
                "id": row.get("id"),
                "resource_name": row.get("resource_name"),
                "available_hours": available,
                "required_hours": required,
                "utilization_pct": utilization,
                "status": status,
                "period": row.get("period"),
                "created_at": row.get("created_at"),
            }
        )

    resources.sort(key=lambda x: x["utilization_pct"], reverse=True)
    return {"resources": resources}


@app.post("/api/suppliers/upload")
async def analyze(file: UploadFile = File(...)):
    """Accept uploaded Excel file and return suppliers with risk scores and levels."""
    if not file.filename or not file.filename.lower().endswith((".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="File must be an Excel file (.xlsx or .xls)")

    try:
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents))
        suppliers = analyze_suppliers(df)
        return {"suppliers": suppliers}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")


@app.post("/api/rccp/upload")
async def rccp(file: UploadFile = File(...)):
    """Accept uploaded Excel file and return RCCP utilization results."""
    if not file.filename or not file.filename.lower().endswith((".xlsx", ".xls")):
        raise HTTPException(status_code=400, detail="File must be an Excel file (.xlsx or .xls)")

    try:
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents))
        resources = analyze_rccp(df)
        return {"resources": resources}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error processing file: {str(e)}")
