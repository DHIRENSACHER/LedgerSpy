# ============================================================
# LedgerSpy — Phase 4: Local Audit Memo Assistant (Ollama)
# PRD v3.0 Section 5.4
# ============================================================

import requests


def build_prompt(
    survival_rate: float,
    anomaly_count: int,
    top_factors: list,
    benchmark_stats: dict,
    datasets_used: int,
) -> str:
    factors_str = ', '.join(str(f) for f in top_factors[:3]) if top_factors else 'N/A'

    prompt = f"""You are a senior forensic financial auditor preparing a formal, legally defensible audit memo.

AUDIT FINDINGS SUMMARY:
- Going Concern 12-Month Cash Survival Rate: {survival_rate:.1f}% (based on {datasets_used} dataset(s))
- Anomalous Transactions Flagged by Isolation Forest: {anomaly_count}
- Top SHAP Risk Drivers: {factors_str}
- Client Missing Narration Rate: {benchmark_stats['client_narration_pct']:.1f}% vs. Industry: {benchmark_stats['bench_narration_pct']:.1f}%
- Client Transaction Volatility (Std Dev): ${benchmark_stats['client_amount_std']:,.2f} vs. Industry: ${benchmark_stats['bench_amount_std']:,.2f}
- Narration Compliance Status: {benchmark_stats['narration_status'].upper()}
- Volatility Status: {benchmark_stats['amount_std_status'].upper()}

Write a complete, formal audit memo with the following sections:
1. EXECUTIVE SUMMARY (2-3 sentences: overall risk verdict)
2. RISK INDICATORS (bullet list of flagged anomalies and their SHAP drivers)
3. BENCHMARK COMPARISON (compare client metrics against industry; cite the numbers above)
4. GOING CONCERN ASSESSMENT (interpret the survival rate; quantify bankruptcy risk)
5. RECOMMENDATIONS (3-5 numbered, concrete action items for management)

Use formal auditing language. Be specific. Cite the numbers provided. Do not use filler text."""
    return prompt


def generate_memo(
    survival_rate: float,
    anomaly_count: int,
    top_factors: list,
    benchmark_stats: dict,
    datasets_used: int,
) -> dict:
    try:
        prompt = build_prompt(
            survival_rate, anomaly_count, top_factors, benchmark_stats, datasets_used
        )
        response = requests.post(
            "http://localhost:11434/api/generate",
            json={"model": "phi3:latest", "prompt": prompt, "stream": False},
            timeout=180,
        )
        response.raise_for_status()
        return {
            "success": True,
            "memo": response.json().get("response", ""),
            "error": None,
        }
    except requests.exceptions.ConnectionError:
        return {
            "success": False,
            "memo": None,
            "error": "Ollama is not running. Start it with: ollama serve",
        }
    except requests.exceptions.Timeout:
        return {
            "success": False,
            "memo": None,
            "error": "Ollama timed out (180s). Try a smaller model or reduce prompt size.",
        }
    except Exception as e:
        return {"success": False, "memo": None, "error": str(e)}


def build_sidebar_conclusion_prompt(
    risk_score: int,
    baseline_narrative: str,
    alert_count: int,
    benford_mad: float,
    total_transactions: int,
) -> str:
    return f"""You are a forensic audit assistant writing a short executive conclusion for a compact dashboard card.

INPUTS:
- Composite risk score: {risk_score}/100
- Alert count: {alert_count}
- Benford MAD: {benford_mad:.4f}
- Total transactions analysed: {total_transactions}
- Baseline findings: {baseline_narrative}

TASK:
Write exactly one short paragraph for an "AI Conclusion" card.
Requirements:
- Keep the output between 45 and 70 words.
- Use formal forensic-audit language.
- Start with one of these labels only: HIGH RISK:, ELEVATED RISK:, LOW-MODERATE RISK:, or CLEAN:
- Mention the core anomaly pattern and the recommended next action.
- Do not use bullet points.
- Do not add headings, markdown, or explanations outside the paragraph."""


def generate_sidebar_conclusion(
    risk_score: int,
    baseline_narrative: str,
    alert_count: int,
    benford_mad: float,
    total_transactions: int,
) -> dict:
    try:
        prompt = build_sidebar_conclusion_prompt(
            risk_score=risk_score,
            baseline_narrative=baseline_narrative,
            alert_count=alert_count,
            benford_mad=benford_mad,
            total_transactions=total_transactions,
        )
        response = requests.post(
            "http://localhost:11434/api/generate",
            json={"model": "phi3:latest", "prompt": prompt, "stream": False},
            timeout=90,
        )
        response.raise_for_status()
        text = (response.json().get("response", "") or "").strip()
        return {
            "success": True,
            "conclusion": " ".join(text.split()),
            "error": None,
        }
    except requests.exceptions.ConnectionError:
        return {
            "success": False,
            "conclusion": None,
            "error": "Ollama is not running. Start it with: ollama serve",
        }
    except requests.exceptions.Timeout:
        return {
            "success": False,
            "conclusion": None,
            "error": "Ollama timed out while generating the sidebar conclusion.",
        }
    except Exception as e:
        return {"success": False, "conclusion": None, "error": str(e)}
