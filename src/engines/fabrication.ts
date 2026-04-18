// ============================================================
// LedgerSpy — Human Fabrication Detection Engine (Core Engine 2)
// PRD Section 6 — Heuristic Rules R1, R2, R3
// ============================================================

import type {
  LedgerEntry,
  FabricationResult,
  Alert,
  ThresholdEvasionFlag,
  TrailingDigitResult,
  VelocityGroup,
} from '@/types';

// ── Rule 1 — Threshold Evasion ────────────────────────────────

const THRESHOLD_FREQUENCY_FLOOR = 0.05;       // 5% of total volume
const THRESHOLD_PROXIMITY_TOLERANCE = 0.02;   // Within 2% of round number

/**
 * Detect if an amount is just BELOW a common approval threshold.
 * Checks candidate round bases: 10^d, 2×10^(d-1), 5×10^(d-1)
 * e.g., 4999 → just below 5000; 9999 → just below 10000; 1999 → just below 2000.
 */
function isThresholdAmount(amt: number): boolean {
  if (amt <= 0) return false;
  const exp = Math.floor(Math.log10(amt));
  // Candidate round bases that sit above amt
  const candidates = [
    Math.pow(10, exp + 1),       // e.g., 10000 for any 1000–9999
    5 * Math.pow(10, exp),       // e.g., 5000 for 4000–4999
    2 * Math.pow(10, exp),       // e.g., 2000 for 1000–1999
    Math.pow(10, exp),           // e.g., 1000 for 900–999
    5 * Math.pow(10, exp - 1),   // e.g., 500 for 400–499
  ];

  for (const roundBase of candidates) {
    if (roundBase > amt && (roundBase - amt) / roundBase < THRESHOLD_PROXIMITY_TOLERANCE) {
      return true;
    }
  }
  return false;
}

export function detectThresholdEvasion(
  magnitudeVector: Float64Array
): FabricationResult['thresholdEvasion'] {
  const totalTxns = magnitudeVector.length;
  if (totalTxns === 0) {
    return { triggered: false, flags: [], totalFlagged: 0 };
  }

  // Count by rounded value
  const valueCounts = new Map<number, number>();
  for (let i = 0; i < magnitudeVector.length; i++) {
    const rounded = Math.round(magnitudeVector[i]);
    valueCounts.set(rounded, (valueCounts.get(rounded) ?? 0) + 1);
  }

  const flags: ThresholdEvasionFlag[] = [];

  valueCounts.forEach((count, rounded) => {
    const frequency = count / totalTxns;
    if (frequency > THRESHOLD_FREQUENCY_FLOOR && isThresholdAmount(rounded)) {
      const digits = Math.floor(Math.log10(rounded));
      const roundBase = Math.pow(10, digits);
      const proximityToRound = 1 - (roundBase - rounded) / roundBase;
      flags.push({
        amount: rounded,
        count,
        frequency,
        proximityToRound,
        roundBase,
      });
    }
  });

  // Sort by frequency descending
  flags.sort((a, b) => b.frequency - a.frequency);

  return {
    triggered: flags.length > 0,
    flags,
    totalFlagged: flags.reduce((sum, f) => sum + f.count, 0),
  };
}

// ── Rule 2 — Trailing Digit Uniformity ───────────────────────

const ZERO_ZERO_THRESHOLD = 0.01;  // Expected 1%, flag if < 1%

export function detectTrailingDigitAnomaly(
  magnitudeVector: Float64Array
): FabricationResult['trailingDigits'] {
  const n = magnitudeVector.length;
  if (n === 0) {
    return {
      triggered: false,
      zeroZeroFrequency: 0,
      expectedFrequency: 0.01,
      distribution: [],
      chiSquare: 0,
    };
  }

  const trailingFreq = new Array<number>(100).fill(0);
  for (let i = 0; i < n; i++) {
    const d = Math.floor(magnitudeVector[i]) % 100;
    trailingFreq[d]++;
  }

  const zeroZeroFreq = trailingFreq[0] / n;
  const expectedUniform = 1 / 100; // 1.0%

  // Chi-square statistic for uniformity test
  const expectedCount = n / 100;
  let chiSquare = 0;
  for (let i = 0; i < 100; i++) {
    const observed = trailingFreq[i];
    chiSquare += Math.pow(observed - expectedCount, 2) / expectedCount;
  }

  const distribution: TrailingDigitResult[] = trailingFreq.map((count, digit) => ({
    digit,
    count,
    frequency: count / n,
  }));

  return {
    triggered: zeroZeroFreq < ZERO_ZERO_THRESHOLD,
    zeroZeroFrequency: zeroZeroFreq,
    expectedFrequency: expectedUniform,
    distribution,
    chiSquare,
  };
}

// ── Rule 3 — Velocity Injection ───────────────────────────────

const VELOCITY_THRESHOLD = 3;  // Flag groups with count > 3

export function detectVelocityInjection(
  debit: LedgerEntry[],
  credit: LedgerEntry[]
): FabricationResult['velocityInjection'] {
  type TaggedEntry = LedgerEntry & { side: 'Dr' | 'Cr' };

  const allEntries: TaggedEntry[] = [
    ...debit.map((e): TaggedEntry => ({ ...e, side: 'Dr' })),
    ...credit.map((e): TaggedEntry => ({ ...e, side: 'Cr' })),
  ];

  const velocityMap = new Map<string, TaggedEntry[]>();

  for (const entry of allEntries) {
    const key = `${entry.date}\u2502${entry.particulars}\u2502${entry.amount.toFixed(2)}\u2502${entry.side}`;
    const existing = velocityMap.get(key);
    if (existing) {
      existing.push(entry);
    } else {
      velocityMap.set(key, [entry]);
    }
  }

  const groups: VelocityGroup[] = [];

  velocityMap.forEach((entries, key) => {
    if (entries.length > VELOCITY_THRESHOLD) {
      const [date, particulars, amountStr, side] = key.split('\u2502');
      groups.push({
        key,
        date,
        particulars,
        amount: parseFloat(amountStr),
        side: side as 'Dr' | 'Cr',
        entries: entries.map(({ side: _side, ...e }) => e),
        count: entries.length,
      });
    }
  });

  // Sort by count descending
  groups.sort((a, b) => b.count - a.count);

  const totalFlaggedEntries = groups.reduce((sum, g) => sum + g.count, 0);

  return {
    triggered: groups.length > 0,
    groups,
    totalFlaggedEntries,
  };
}

// ── Main Engine Entry Point ───────────────────────────────────

/**
 * Run all three fabrication heuristic rules.
 * Pure function — no side effects. Deterministic.
 * PRD Section 6 — Core Engine 2.
 */
export function runFabricationAnalysis(
  debit: LedgerEntry[],
  credit: LedgerEntry[]
): FabricationResult {
  const combined = [...debit, ...credit];
  const magnitudeVector = Float64Array.from(
    combined.map((e) => Math.abs(e.amount))
  );

  const thresholdEvasion = detectThresholdEvasion(magnitudeVector);
  const trailingDigits = detectTrailingDigitAnomaly(magnitudeVector);
  const velocityInjection = detectVelocityInjection(debit, credit);

  return {
    thresholdEvasion,
    trailingDigits,
    velocityInjection,
  };
}

/**
 * Generate alerts from fabrication results.
 * Returns Alert[] for consumption by the risk engine.
 */
export function fabricationToAlerts(
  result: FabricationResult,
  timestamp: number
): Alert[] {
  const alerts: Alert[] = [];
  let counter = 0;

  if (result.thresholdEvasion.triggered) {
    const amounts = result.thresholdEvasion.flags
      .slice(0, 3)
      .map((f) => `₹${f.amount.toLocaleString('en-IN')} (${(f.frequency * 100).toFixed(1)}%)`)
      .join(', ');

    alerts.push({
      id: `fab-r1-${timestamp}-${counter++}`,
      rule: 'R1',
      severity: 'HIGH',
      message: `Threshold evasion pattern detected: ${amounts}. Amounts cluster just below round-number approval thresholds.`,
      faisCitation:
        'FAIS 310 (Fraud Risk) Para 2.1 — professional skepticism heightened.',
      metadata: { flags: result.thresholdEvasion.flags },
      timestamp,
    });
  }

  if (result.trailingDigits.triggered) {
    alerts.push({
      id: `fab-r2-${timestamp}-${counter++}`,
      rule: 'R2',
      severity: 'HIGH',
      message: `Trailing digit uniformity violation detected. '00' trailing digits appear at ${(result.trailingDigits.zeroZeroFrequency * 100).toFixed(2)}% (expected ≥ 1.00%). Artificial randomization suspected.`,
      faisCitation:
        'FAIS 410 Para 4.5 — digit pattern analysis indicates synthetic number generation.',
      metadata: {
        zeroZeroFrequency: result.trailingDigits.zeroZeroFrequency,
        chiSquare: result.trailingDigits.chiSquare,
      },
      timestamp,
    });
  }

  if (result.velocityInjection.triggered) {
    alerts.push({
      id: `fab-r3-${timestamp}-${counter++}`,
      rule: 'R3',
      severity: 'CRITICAL',
      message: `Velocity injection: ${result.velocityInjection.groups.length} groups of identical postings exceed 3 instances on the same date. ${result.velocityInjection.totalFlaggedEntries} total suspicious entries.`,
      faisCitation:
        'FAIS 410 Para 5.3 — duplicate postings exceeding 3 instances flagged for inquiry.',
      entries: result.velocityInjection.groups.flatMap((g) => g.entries),
      timestamp,
    });
  }

  return alerts;
}

/**
 * Compute heuristics risk contribution (0–100).
 */
export function heuristicsRiskContribution(result: FabricationResult): number {
  let score = 0;
  if (result.velocityInjection.triggered) score += 40;
  if (result.thresholdEvasion.triggered) score += 30;
  if (result.trailingDigits.triggered) score += 30;

  // Scale by severity
  if (result.velocityInjection.triggered) {
    const groupCount = result.velocityInjection.groups.length;
    score = Math.min(100, score + Math.min(30, groupCount * 5));
  }

  return Math.min(100, score);
}
