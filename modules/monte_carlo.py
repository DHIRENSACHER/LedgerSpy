# ============================================================
# LedgerSpy — Phase 2: Monte Carlo Going Concern Stress Test
# PRD v3.0 Section 5.2
# ============================================================

import numpy as np
import pandas as pd


def _monthly_series(df: pd.DataFrame) -> pd.Series:
    """Resample Net_Cash to calendar-month sums."""
    ts_col = df['transactionTimestamp']
    if ts_col.dtype == object:
        ts_col = pd.to_datetime(ts_col, errors='coerce', utc=True)

    tmp = df.copy()
    tmp['transactionTimestamp'] = ts_col
    tmp = tmp.dropna(subset=['transactionTimestamp'])
    tmp = tmp.sort_values('transactionTimestamp')
    tmp = tmp.set_index('transactionTimestamp')

    try:
        monthly = tmp['Net_Cash'].resample('ME').sum()
    except ValueError:
        # Older pandas uses 'M'
        monthly = tmp['Net_Cash'].resample('M').sum()

    return monthly


def run_simulation(
    all_dfs: list,
    n_simulations: int = 5000,
    n_months: int = 12,
) -> dict:
    try:
        if not all_dfs:
            raise ValueError("all_dfs must contain at least one DataFrame.")

        df_client = all_dfs[0]

        # ── Step 1 — Client time-series ────────────────────────────
        client_monthly = _monthly_series(df_client)
        mu_client = float(client_monthly.mean()) if len(client_monthly) > 0 else 0.0
        sigma_client = float(client_monthly.std()) if len(client_monthly) > 1 else abs(mu_client) * 0.3

        # ── Step 2 — Pooled volatility across all datasets ─────────
        all_monthly_values = []
        for df in all_dfs:
            try:
                series = _monthly_series(df)
                all_monthly_values.extend(series.dropna().tolist())
            except Exception:
                continue

        sigma_pool = float(np.std(all_monthly_values)) if len(all_monthly_values) > 1 else sigma_client
        if sigma_pool == 0:
            sigma_pool = max(abs(mu_client) * 0.15, 1.0)

        # ── Step 3 — Starting balance ──────────────────────────────
        df_sorted = df_client.copy()
        df_sorted['transactionTimestamp'] = pd.to_datetime(
            df_sorted['transactionTimestamp'], errors='coerce', utc=True
        )
        df_sorted = df_sorted.dropna(subset=['transactionTimestamp']).sort_values(
            'transactionTimestamp'
        )
        starting_balance = float(
            df_sorted['currentBalance'].iloc[-1] if len(df_sorted) > 0 else 0.0
        )

        # ── Step 4 — Simulation ────────────────────────────────────
        np.random.seed(42)
        shocks = np.random.normal(mu_client, sigma_pool, (n_months, n_simulations))
        paths = starting_balance + np.cumsum(shocks, axis=0)

        # ── Step 5 — Survival rate ────────────────────────────────
        survival_rate = float(np.mean(np.all(paths >= 0, axis=0)) * 100)

        # ── Step 6 — Percentile bands ──────────────────────────────
        p5 = np.percentile(paths, 5, axis=1).tolist()
        p50 = np.percentile(paths, 50, axis=1).tolist()
        p95 = np.percentile(paths, 95, axis=1).tolist()

        datasets_used = len(all_dfs)
        warning = None
        if datasets_used < 4:
            warning = (
                f"Simulation used {datasets_used} dataset(s). "
                "4 datasets recommended for a statistically robust sigma_pool."
            )

        return {
            "survival_rate": survival_rate,
            "starting_balance": starting_balance,
            "mu_client": mu_client,
            "sigma_pool": sigma_pool,
            "p5": [float(v) for v in p5],
            "p50": [float(v) for v in p50],
            "p95": [float(v) for v in p95],
            "months": [f"M{i+1}" for i in range(n_months)],
            "datasets_used": datasets_used,
            "warning": warning,
            "success": True,
            "error": None,
        }
    except Exception as e:
        return {"success": False, "error": str(e)}
