// ============================================================
// LedgerSpy — Benford's Law Engine (Core Engine 1)
// PRD Section 5 — Digital Frequency Profiling
// ============================================================

import type {
  LedgerEntry,
  BenfordResult,
  BenfordDigitResult,
  F2DResult,
  ConformityLevel,
} from '@/types';

// ── Constants ────────────────────────────────────────────────

const Z_THRESHOLD_AMBER = 1.96;
const Z_THRESHOLD_CRIMSON = 2.57;

const COLOR_GREEN = '#22c55e';
const COLOR_AMBER = '#f59e0b';
const COLOR_CRIMSON = '#dc2626';
const COLOR_TEAL = '#14b8a6';

// Pre-computed Benford expected probabilities for digits 1–9
const BENFORD_EXPECTED: Readonly<Record<number, number>> = Object.freeze(
  Object.fromEntries(
    Array.from({ length: 9 }, (_, i) => {
      const d = i + 1;
      return [d, Math.log10(1 + 1 / d)];
    })
  )
);

// ── Core Math Functions ───────────────────────────────────────

/**
 * Extract leading digit using Math-based approach (no string conversion).
 * PRD Section 5.2 — REQUIRED implementation.
 * Uses normalized division to avoid log10 floating-point rounding errors
 * (e.g., Math.pow(10, log10(5000) - 3) ≈ 4.9999... instead of 5).
 */
export function extractLeadingDigit(x: number): number {
  if (x === 0) return 0;
  const absX = Math.abs(x);
  const exp = Math.floor(Math.log10(absX));
  const normalized = absX / Math.pow(10, exp);
  // Clamp to [1, 9] to guard against boundary float imprecision
  return Math.min(9, Math.max(1, Math.floor(normalized + 1e-10)));
}

/**
 * Extract first-two digits (F2D) for advanced analysis.
 * PRD Section 5.2.
 */
export function extractF2D(x: number): number {
  if (x === 0) return 0;
  const absX = Math.abs(x);
  const exp = Math.floor(Math.log10(absX));
  const normalized = absX / Math.pow(10, exp - 1);
  return Math.min(99, Math.max(10, Math.floor(normalized + 1e-10)));
}

/**
 * Compute Z-Score for a single digit.
 * PRD Section 5.3.
 */
export function computeZScore(
  observedFreq: number,
  expectedFreq: number,
  n: number
): number {
  if (n === 0) return 0;
  const stdErr = Math.sqrt((expectedFreq * (1 - expectedFreq)) / n);
  if (stdErr === 0) return 0;
  return Math.abs(observedFreq - expectedFreq) / stdErr;
}

/**
 * Compute Nigrini MAD (Mean Absolute Deviation).
 * PRD Section 5.3.
 */
export function computeMAD(digitResults: BenfordDigitResult[]): number {
  const sum = digitResults.reduce(
    (acc, d) => acc + Math.abs(d.observed - d.expected),
    0
  );
  return sum / digitResults.length;
}

/**
 * Determine alert level from Z-Score per PRD Section 5.4.
 */
export function zScoreToAlertLevel(
  z: number
): BenfordDigitResult['alertLevel'] {
  if (z >= Z_THRESHOLD_CRIMSON) return 'CRITICAL';
  if (z >= Z_THRESHOLD_AMBER) return 'REVIEW';
  return 'CLEAN';
}

/**
 * Map alert level to hex color per PRD Z-Score Alert Matrix.
 */
export function alertLevelToColor(level: BenfordDigitResult['alertLevel']): string {
  switch (level) {
    case 'CRITICAL': return COLOR_CRIMSON;
    case 'REVIEW': return COLOR_AMBER;
    case 'CLEAN': return COLOR_GREEN;
  }
}

/**
 * Map alert level to FAIS narrative string per PRD Section 5.4.
 */
export function alertLevelToFaisStatus(
  level: BenfordDigitResult['alertLevel'],
  digit: number,
  zScore: number
): string {
  switch (level) {
    case 'CRITICAL':
      return `Critical anomaly in digit ${digit} (Z=${zScore.toFixed(3)}). Evidentiary drill-down required. Per FAIS 410 Para 4.5.`;
    case 'REVIEW':
      return `Marginal deviation noted in digit ${digit} (Z=${zScore.toFixed(3)}). Systemic bias check recommended.`;
    case 'CLEAN':
      return `No anomalous frequency detected for digit ${digit}.`;
  }
}

/**
 * Determine conformity level from MAD score per PRD Section 5.5.
 */
export function madToConformityLevel(mad: number): ConformityLevel {
  if (mad <= 0.004) return 'CLOSE_CONFORMITY';
  if (mad <= 0.008) return 'ACCEPTABLE_CONFORMITY';
  if (mad <= 0.012) return 'MARGINAL_CONFORMITY';
  return 'NONCONFORMITY';
}

/**
 * Map conformity level to ledger health percentage per PRD Section 5.5.
 */
export function conformityToHealthPct(
  mad: number,
  level: ConformityLevel
): number {
  switch (level) {
    case 'CLOSE_CONFORMITY':
      // 90–100%: interpolate within 0.000–0.004
      return 100 - (mad / 0.004) * 10;
    case 'ACCEPTABLE_CONFORMITY':
      // 70–89%: interpolate within 0.004–0.008
      return 89 - ((mad - 0.004) / 0.004) * 19;
    case 'MARGINAL_CONFORMITY':
      // 50–69%: interpolate within 0.008–0.012
      return 69 - ((mad - 0.008) / 0.004) * 19;
    case 'NONCONFORMITY':
      // < 50%: extrapolate downward
      return Math.max(0, 49 - ((mad - 0.012) / 0.012) * 49);
  }
}

/**
 * Map conformity level to UI gauge color per PRD Section 5.5.
 */
export function conformityToGaugeColor(level: ConformityLevel): string {
  switch (level) {
    case 'CLOSE_CONFORMITY': return COLOR_GREEN;
    case 'ACCEPTABLE_CONFORMITY': return COLOR_AMBER;
    case 'MARGINAL_CONFORMITY': return COLOR_AMBER;
    case 'NONCONFORMITY': return COLOR_CRIMSON;
  }
}

// ── Main Engine Entry Point ───────────────────────────────────

/**
 * Run full Benford's Law analysis on a set of ledger entries.
 * Pure function — no side effects. Deterministic for identical input.
 * PRD Section 5 — Core Engine 1.
 */
export function runBenfordAnalysis(
  debit: LedgerEntry[],
  credit: LedgerEntry[]
): BenfordResult {
  // Build magnitude vector from Float64Array for performance
  const combined = [...debit, ...credit];
  const magnitudeVector = Float64Array.from(
    combined.map((e) => Math.abs(e.amount))
  );

  const n = magnitudeVector.length;
  if (n === 0) {
    return buildEmptyBenfordResult();
  }

  // Count leading digits
  const digitCounts = new Int32Array(10); // index 0 unused
  for (let i = 0; i < n; i++) {
    const d = extractLeadingDigit(magnitudeVector[i]);
    if (d >= 1 && d <= 9) {
      digitCounts[d]++;
    }
  }

  // Compute per-digit results
  const digits: BenfordDigitResult[] = Array.from(
    { length: 9 },
    (_, i) => {
      const d = i + 1;
      const count = digitCounts[d];
      const observed = count / n;
      const expected = BENFORD_EXPECTED[d];
      const zScore = computeZScore(observed, expected, n);
      const alertLevel = zScoreToAlertLevel(zScore);
      const color = alertLevelToColor(alertLevel);
      const faisStatus = alertLevelToFaisStatus(alertLevel, d, zScore);

      return {
        digit: d,
        observed,
        expected,
        zScore,
        count,
        alertLevel,
        color,
        faisStatus,
      };
    }
  );

  // Compute global MAD
  const mad = computeMAD(digits);
  const conformityLevel = madToConformityLevel(mad);
  const ledgerHealthPct = conformityToHealthPct(mad, conformityLevel);
  const gaugeColor = conformityToGaugeColor(conformityLevel);

  // F2D analysis
  const f2dResults = computeF2DResults(magnitudeVector, n);

  return {
    digits,
    mad,
    conformityLevel,
    ledgerHealthPct,
    gaugeColor,
    totalTransactions: n,
    f2dResults,
  };
}

function computeF2DResults(
  magnitudeVector: Float64Array,
  n: number
): F2DResult[] {
  const f2dCounts = new Int32Array(100);
  for (let i = 0; i < n; i++) {
    const d = extractF2D(magnitudeVector[i]);
    if (d >= 10 && d <= 99) {
      f2dCounts[d]++;
    }
  }

  const results: F2DResult[] = [];
  for (let d = 10; d <= 99; d++) {
    const observed = f2dCounts[d] / n;
    const expected = Math.log10(1 + 1 / d);
    const zScore = computeZScore(observed, expected, n);
    results.push({ digits: d, observed, expected, zScore });
  }
  return results;
}

function buildEmptyBenfordResult(): BenfordResult {
  const digits: BenfordDigitResult[] = Array.from({ length: 9 }, (_, i) => {
    const d = i + 1;
    return {
      digit: d,
      observed: 0,
      expected: BENFORD_EXPECTED[d],
      zScore: 0,
      count: 0,
      alertLevel: 'CLEAN',
      color: COLOR_TEAL,
      faisStatus: 'No data available.',
    };
  });
  return {
    digits,
    mad: 0,
    conformityLevel: 'CLOSE_CONFORMITY',
    ledgerHealthPct: 100,
    gaugeColor: COLOR_GREEN,
    totalTransactions: 0,
  };
}

/**
 * Compute risk contribution from Benford results (0–100).
 * Used in composite risk score.
 */
export function benfordRiskContribution(result: BenfordResult): number {
  // Based on MAD and number of critical digits
  const criticalCount = result.digits.filter(
    (d) => d.alertLevel === 'CRITICAL'
  ).length;
  const reviewCount = result.digits.filter(
    (d) => d.alertLevel === 'REVIEW'
  ).length;

  // MAD contribution: scale 0.000–0.020+ to 0–60
  const madScore = Math.min(60, (result.mad / 0.020) * 60);
  // Digit anomaly contribution: 0–40
  const digitScore = Math.min(40, criticalCount * 15 + reviewCount * 5);

  return Math.round(madScore + digitScore);
}
