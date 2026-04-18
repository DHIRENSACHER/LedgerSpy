// ============================================================
// LedgerSpy — FAIS Citation Constants
// PRD Section 9.2 — Auto-Triggered Citation Strings
// ============================================================

export const FAIS_CITATIONS = {
  RECONCILIATION_PASS:
    'In accordance with FAIS 410 (Applying Data Analytics) Para 3.2, data reliability tests, including bilateral reconciliation, were performed.',

  RECONCILIATION_OVERRIDE:
    'FAIS 410 Para 3.2 WARNING: Bilateral reconciliation variance exceeds ±₹0.01 threshold. Analysis proceeds at auditor\'s discretion with heightened professional skepticism.',

  BENFORD_CRITICAL: (digit: number, zScore: number) =>
    `Pursuant to FAIS 410 Para 4.5, a critical deviation (Z=${zScore.toFixed(3)}) in digit ${digit} is flagged for substantive testing per SA 500.`,

  BENFORD_REVIEW: (digit: number, zScore: number) =>
    `Marginal Benford deviation noted for digit ${digit} (Z=${zScore.toFixed(3)}). FAIS 410 Para 4.5 — systemic bias check recommended.`,

  THRESHOLD_EVASION:
    'Threshold evasion pattern detected. FAIS 310 (Fraud Risk) Para 2.1 — professional skepticism heightened. Voucher-level scrutiny for all amounts immediately below approval thresholds is recommended.',

  VELOCITY_INJECTION:
    'Velocity injection pattern per FAIS 410 Para 5.3 — duplicate postings exceeding 3 instances on the same date flagged for inquiry. SA 500 evidentiary standards require corroborating documentation.',

  TRAILING_DIGIT:
    'FAIS 410 Para 4.5 — digit pattern analysis: trailing digit uniformity violation detected. Distribution inconsistent with organic financial data. Artificial number generation suspected.',

  CONFIDENTIALITY:
    'ICAI Code of Ethics Section 140 — All analysis performed on-premise. No client data transmitted externally. Air-gapped session certified.',

  SA_500_EVIDENCE:
    'SA 500 (Audit Evidence) — All flagged transactions require corroborating documentary evidence before reaching a conclusion.',
} as const;
