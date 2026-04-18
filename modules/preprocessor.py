# ============================================================
# LedgerSpy — Phase 1: Data Pre-Processing & Benchmarking
# PRD v3.0 Section 5.1
# ============================================================

from pathlib import Path
import numpy as np
import pandas as pd

REQUIRED_COLUMNS = {
    'mode', 'amount', 'currentBalance', 'transactionTimestamp',
    'Debit', 'Credit',
}


def discover_datasets(data_dir: str) -> dict:
    try:
        dir_path = Path(data_dir)
        client_files = sorted(dir_path.glob('client_*.csv'))
        benchmark_files = sorted(dir_path.glob('benchmark_*.csv'))
        all_files = list(client_files) + list(benchmark_files)

        warning = None
        if len(all_files) < 4:
            warning = (
                f"Only {len(all_files)} file(s) found; "
                "4 recommended for Monte Carlo pooled volatility."
            )

        return {
            "client": client_files[0] if client_files else None,
            "benchmarks": list(benchmark_files),
            "all": all_files,
            "count": len(all_files),
            "warning": warning,
        }
    except Exception as e:
        return {
            "client": None, "benchmarks": [], "all": [],
            "count": 0, "warning": str(e),
        }


def load_and_prep_data(filepath) -> pd.DataFrame:
    """Load CSV, validate schema, engineer features. Raises on hard failures."""
    df = pd.read_csv(filepath)

    # Schema validation
    missing_cols = REQUIRED_COLUMNS - set(df.columns)
    if missing_cols:
        fname = getattr(filepath, 'name', None) or (
            Path(filepath).name if isinstance(filepath, (str, Path)) else '<uploaded CSV>'
        )
        raise ValueError(
            f"Schema mismatch in '{fname}' — missing columns: {sorted(missing_cols)}"
        )

    # Parse timestamps
    df['transactionTimestamp'] = pd.to_datetime(
        df['transactionTimestamp'], errors='coerce', utc=True
    )

    # Zero-fill financial legs
    df['Debit'] = pd.to_numeric(df['Debit'], errors='coerce').fillna(0.0)  # type: ignore[union-attr]
    df['Credit'] = pd.to_numeric(df['Credit'], errors='coerce').fillna(0.0)  # type: ignore[union-attr]
    df['amount'] = pd.to_numeric(df['amount'], errors='coerce').fillna(0.0)  # type: ignore[union-attr]
    df['currentBalance'] = (
        pd.to_numeric(df['currentBalance'], errors='coerce').fillna(0.0)  # type: ignore[union-attr]
    )

    # Feature engineering
    df['Net_Cash'] = df['Credit'] - df['Debit']
    df['Hour'] = df['transactionTimestamp'].apply(
        lambda x: x.hour if pd.notna(x) else 12
    ).astype(int)
    df['DayOfWeek'] = df['transactionTimestamp'].apply(
        lambda x: x.dayofweek if pd.notna(x) else 0
    ).astype(int)
    narration_col = df['narration'] if 'narration' in df.columns else pd.Series([''] * len(df))
    df['Narration_Length'] = narration_col.fillna('').str.len()

    return df


def _per_file_metric(dfs: list, metric_fn) -> list:
    return [float(metric_fn(df)) for df in dfs if len(df) > 0]


def compute_benchmark_stats(
    df_client: pd.DataFrame,
    benchmark_dfs: list,
) -> dict:
    try:
        if not benchmark_dfs:
            benchmark_dfs = [df_client.copy()]

        df_bench = pd.concat(benchmark_dfs, ignore_index=True)

        # ── Client metrics ────────────────────────────────────────
        narr_client = df_client['narration'] if 'narration' in df_client.columns else pd.Series(dtype=str)
        client_narration_pct = float(narr_client.isna().mean() * 100)
        client_amount_std = float(df_client['amount'].std())
        client_amount_mean = float(df_client['amount'].mean())

        # ── Benchmark metrics ─────────────────────────────────────
        narr_bench = df_bench['narration'] if 'narration' in df_bench.columns else pd.Series(dtype=str)
        bench_narration_pct = float(narr_bench.isna().mean() * 100)
        bench_amount_std = float(df_bench['amount'].std())
        bench_amount_mean = float(df_bench['amount'].mean())

        # ── Per-file benchmark variability (used as threshold) ────
        narration_vals = _per_file_metric(
            benchmark_dfs,
            lambda d: (
                d['narration'].isna().mean() * 100
                if 'narration' in d.columns
                else 0.0
            ),
        )
        amount_std_vals = _per_file_metric(benchmark_dfs, lambda d: d['amount'].std())
        amount_mean_vals = _per_file_metric(benchmark_dfs, lambda d: d['amount'].mean())

        def _thresh(vals, fallback_pct, ref):
            if len(vals) > 1:
                return float(np.std(vals))
            return max(fallback_pct, abs(ref) * 0.10)

        narr_thresh = _thresh(narration_vals, 5.0, bench_narration_pct)
        std_thresh = _thresh(amount_std_vals, 100.0, bench_amount_std)
        mean_thresh = _thresh(amount_mean_vals, 100.0, bench_amount_mean)

        def classify(delta, thresh):
            return "anomalous" if abs(delta) > thresh else "normal"

        return {
            "client_narration_pct": client_narration_pct,
            "bench_narration_pct": bench_narration_pct,
            "narration_delta": client_narration_pct - bench_narration_pct,
            "narration_status": classify(
                client_narration_pct - bench_narration_pct, narr_thresh
            ),
            "client_amount_std": client_amount_std,
            "bench_amount_std": bench_amount_std,
            "amount_std_delta": client_amount_std - bench_amount_std,
            "amount_std_status": classify(
                client_amount_std - bench_amount_std, std_thresh
            ),
            "client_amount_mean": client_amount_mean,
            "bench_amount_mean": bench_amount_mean,
            "amount_mean_delta": client_amount_mean - bench_amount_mean,
            "amount_mean_status": classify(
                client_amount_mean - bench_amount_mean, mean_thresh
            ),
            "success": True,
            "error": None,
        }
    except Exception as e:
        return {"success": False, "error": str(e)}
