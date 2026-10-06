#!/usr/bin/env python3
# ============================================================
# LedgerSpy — Advanced Analytics Server
# FastAPI — serves Phases 1-4 to the React frontend
# Run: python server.py  (or: uvicorn server:app --reload)
# ============================================================

import io
import uuid
from contextlib import asynccontextmanager  # noqa: F401 (used by lifespan decorator)
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pandas as pd
import requests as req_lib
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from modules.llm_memo import generate_memo, generate_sidebar_conclusion
from modules.monte_carlo import run_simulation
from modules.preprocessor import (
    compute_benchmark_stats,
    discover_datasets,
    load_and_prep_data,
)
from modules.shap_explainer import detect_and_explain

# ── App setup ─────────────────────────────────────────────────

DATA_DIR = Path(__file__).parent / "data"
DATA_DIR.mkdir(exist_ok=True)
API_PORT = 8010


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_benchmark_files()
    print(f"[LedgerSpy] Advanced Analytics Server ready on http://localhost:{API_PORT}")
    yield


app = FastAPI(
    title="LedgerSpy Advanced Analytics API",
    version="3.0.0",
    description="Air-gapped forensic audit analytics — Phases 1-4",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Synthetic benchmark data generation ───────────────────────

MODES = ["UPI", "CARD", "NEFT", "RTGS", "IMPS", "ATM", "OTHERS"]
NARRATIONS = [
    "Salary Credit",
    "Rent Payment",
    "Utility Bill",
    "Online Transfer",
    "ATM Withdrawal",
    "Insurance Premium",
    "Loan EMI",
    "Vendor Payment",
    "Tax Refund",
    "Dividend Credit",
    "Subscription Fee",
    "Petrol",
    None,
    None,
    None,  # ~20% missing narrations
]


def _gen_benchmark_csv(filepath: Path, n_rows: int = 2000, seed: int = 42) -> None:
    rng = np.random.default_rng(seed)
    base_ts = datetime(2023, 1, 1, tzinfo=timezone.utc)
    rows = []
    balance = float(rng.integers(10000, 100000))

    for _ in range(n_rows):
        mode = rng.choice(MODES)  # type: ignore[arg-type]
        is_credit = rng.random() > 0.45
        amount = float(rng.lognormal(mean=8.5, sigma=1.2))
        amount = round(amount, 2)

        if is_credit:
            debit, credit = 0.0, amount
            balance += amount
        else:
            debit, credit = amount, 0.0
            balance = max(balance - amount, 0.0)

        ts = base_ts + timedelta(
            days=int(rng.integers(0, 365)),
            hours=int(rng.integers(0, 24)),
            minutes=int(rng.integers(0, 60)),
        )
        rows.append(
            {
                "mode": mode,
                "amount": amount,
                "currentBalance": round(balance, 2),
                "transactionTimestamp": ts.isoformat(),
                "valueDate": ts.date().isoformat(),
                "txnId": str(uuid.UUID(bytes=bytes(rng.integers(0, 256, 16, dtype=np.uint8).tolist()))),
                "narration": rng.choice(NARRATIONS),  # type: ignore[arg-type]
                "reference": f"REF{rng.integers(100000, 999999)}",
                "Debit": debit,
                "Credit": credit,
            }
        )

    pd.DataFrame(rows).to_csv(filepath, index=False)
    print(f"[setup] Generated {n_rows}-row benchmark: {filepath.name}")


def ensure_benchmark_files() -> None:
    existing_benchmarks = list(DATA_DIR.glob("benchmark_*.csv"))
    if len(existing_benchmarks) >= 3:
        return
    needed = 3 - len(existing_benchmarks)
    names = [
        ("benchmark_industry_avg.csv", 42),
        ("benchmark_peer_group_a.csv", 137),
        ("benchmark_peer_group_b.csv", 999),
    ]
    generated = 0
    for fname, seed in names:
        fpath = DATA_DIR / fname
        if not fpath.exists():
            _gen_benchmark_csv(fpath, n_rows=2000, seed=seed)
            generated += 1
            if generated >= needed:
                break


# ── Request/Response models ───────────────────────────────────


class AnalyzeRequest(BaseModel):
    client_csv: str


class MemoRequest(BaseModel):
    survival_rate: float
    anomaly_count: int
    top_factors: list
    benchmark_stats: dict
    datasets_used: int


class SidebarConclusionRequest(BaseModel):
    risk_score: int
    baseline_narrative: str
    alert_count: int
    benford_mad: float
    total_transactions: int


# ── Helpers ───────────────────────────────────────────────────


def _load_benchmarks() -> list:
    benchmark_paths = sorted(DATA_DIR.glob("benchmark_*.csv"))
    dfs = []
    for p in benchmark_paths:
        try:
            dfs.append(load_and_prep_data(p))
        except Exception as exc:
            print(f"[warn] Skipping benchmark {p.name}: {exc}")
    return dfs


def _safe_json(obj):
    """Convert numpy/pandas scalars to JSON-serialisable Python types."""
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating,)):
        return None if (np.isnan(obj) or np.isinf(obj)) else float(obj)
    if isinstance(obj, (np.ndarray,)):
        return obj.tolist()
    if isinstance(obj, dict):
        return {k: _safe_json(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_safe_json(v) for v in obj]
    return obj


# ── Endpoints ─────────────────────────────────────────────────


@app.get("/api/status")
async def get_status():
    """Health check — returns server status, Ollama reachability, dataset count."""
    ollama_ok = False
    phi3_ok = False
    try:
        r = req_lib.get("http://localhost:11434/api/tags", timeout=3)
        if r.status_code == 200:
            ollama_ok = True
            tags = r.json().get("models", [])
            phi3_ok = any("phi3" in m.get("name", "").lower() for m in tags)
    except Exception:
        pass

    datasets = discover_datasets(str(DATA_DIR))
    return {
        "server": True,
        "ollama": ollama_ok,
        "phi3_available": phi3_ok,
        "datasets_found": datasets["count"],
        "benchmark_count": len(datasets["benchmarks"]),
        "dataset_warning": datasets["warning"],
    }


@app.post("/api/advanced-analyze")
async def advanced_analyze(body: AnalyzeRequest):
    """
    Run Phases 1-3 on the submitted client CSV + local benchmark files.
    Phase 4 (memo) is triggered separately via /api/generate-memo.
    """
    try:
        df_client = load_and_prep_data(io.StringIO(body.client_csv))
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Client CSV parse error: {exc}") from exc

    benchmark_dfs = _load_benchmarks()

    # Phase 1 — Benchmark stats
    bench_stats = compute_benchmark_stats(df_client, benchmark_dfs)
    if not bench_stats.get("success"):
        bench_stats.setdefault("error", "Phase 1 failed")

    # Phase 2 — Monte Carlo
    all_dfs = [df_client] + benchmark_dfs
    mc_result = run_simulation(all_dfs)

    # Phase 3 — Anomaly detection
    flagged_records, anomaly_summary = detect_and_explain(df_client)

    return _safe_json(
        {
            "benchmark": bench_stats,
            "monte_carlo": mc_result,
            "anomaly": {
                "records": flagged_records,
                "summary": anomaly_summary,
            },
        }
    )


@app.post("/api/generate-memo")
async def generate_audit_memo(body: MemoRequest):
    """Phase 4 — Generate Ollama audit memo."""
    result = generate_memo(
        survival_rate=body.survival_rate,
        anomaly_count=body.anomaly_count,
        top_factors=body.top_factors,
        benchmark_stats=body.benchmark_stats,
        datasets_used=body.datasets_used,
    )
    return result


@app.post("/api/generate-sidebar-conclusion")
async def generate_ai_sidebar_conclusion(body: SidebarConclusionRequest):
    return generate_sidebar_conclusion(
        risk_score=body.risk_score,
        baseline_narrative=body.baseline_narrative,
        alert_count=body.alert_count,
        benford_mad=body.benford_mad,
        total_transactions=body.total_transactions,
    )


if __name__ == "__main__":
    uvicorn.run("server:app", host="0.0.0.0", port=API_PORT, reload=False)
