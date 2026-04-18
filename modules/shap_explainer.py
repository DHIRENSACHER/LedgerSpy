# ============================================================
# LedgerSpy — Phase 3: Explainable Risk Insights
# Isolation Forest + SHAP (with graceful fallback)
# PRD v3.0 Section 5.3
# ============================================================

import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

FEATURES = ['amount', 'Hour', 'DayOfWeek', 'Narration_Length']


def detect_and_explain(df: pd.DataFrame) -> tuple:
    try:
        working = df.copy()

        # Ensure required features exist and are numeric
        for col in FEATURES:
            if col not in working.columns:
                working[col] = 0
            working[col] = pd.to_numeric(working[col], errors='coerce')

        working = working.dropna(subset=FEATURES)
        if len(working) == 0:
            return [], {
                "total_flagged": 0,
                "top_global_risk_factor": "amount",
                "shap_available": False,
                "success": True,
                "error": None,
            }

        X = working[FEATURES].values

        # ── Isolation Forest ───────────────────────────────────────
        model = IsolationForest(contamination=0.05, random_state=42)  # type: ignore[call-overload]
        preds = model.fit_predict(X)
        scores = model.decision_function(X)

        mask = preds == -1
        X_flagged = X[mask]
        scores_flagged = scores[mask]
        df_flagged = working[mask].copy()
        df_flagged['anomaly_score'] = scores_flagged

        if len(X_flagged) == 0:
            return [], {
                "total_flagged": 0,
                "top_global_risk_factor": "amount",
                "shap_available": False,
                "success": True,
                "error": None,
            }

        # ── SHAP explainability ────────────────────────────────────
        shap_available = False
        try:
            import shap  # type: ignore[import]
            explainer = shap.TreeExplainer(model)
            shap_values = explainer.shap_values(X_flagged)
            shap_available = True
        except Exception:
            # Graceful fallback: use feature_importances_ from first tree
            try:
                weights = model.estimators_[0].feature_importances_
            except Exception:
                weights = np.ones(len(FEATURES)) / len(FEATURES)
            shap_values = np.tile(weights, (len(X_flagged), 1))

        # ── Per-row explanations ───────────────────────────────────
        flagged_records = []
        for i, (_, row) in enumerate(df_flagged.iterrows()):
            shap_row = np.abs(shap_values[i])
            total_abs = shap_row.sum() or 1.0
            top_idx = int(np.argmax(shap_row))
            top_feat = FEATURES[top_idx]
            pct = float(shap_row[top_idx] / total_abs * 100)

            record: dict = {}
            for col in df_flagged.columns:
                val = row[col]
                if isinstance(val, float) and (np.isnan(val) or np.isinf(val)):
                    record[col] = None
                elif isinstance(val, (np.integer,)):
                    record[col] = int(val)
                elif isinstance(val, (np.floating,)):
                    record[col] = float(val)
                elif hasattr(val, 'isoformat'):
                    record[col] = str(val)
                else:
                    record[col] = val

            record['anomaly_score'] = float(row['anomaly_score'])
            record['shap_explanation'] = f"Risk driven {pct:.0f}% by {top_feat}"
            record['shap_breakdown'] = {
                feat: float(shap_values[i][j])
                for j, feat in enumerate(FEATURES)
            }
            flagged_records.append(record)

        # ── Global summary ─────────────────────────────────────────
        mean_abs_shap = np.abs(shap_values).mean(axis=0)
        top_global_feat = FEATURES[int(np.argmax(mean_abs_shap))]

        summary = {
            "total_flagged": len(flagged_records),
            "top_global_risk_factor": top_global_feat,
            "shap_available": shap_available,
            "success": True,
            "error": None,
        }

        return flagged_records, summary

    except Exception as e:
        return [], {
            "total_flagged": 0,
            "top_global_risk_factor": "amount",
            "shap_available": False,
            "success": False,
            "error": str(e),
        }
