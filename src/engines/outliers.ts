// ============================================================
// LedgerSpy — Outlier Detection Engine
// PRD Section 7.3 — OutlierScatterPlot data source
// ============================================================

import type { LedgerEntry, OutlierResult } from '@/types';

const Z_OUTLIER_THRESHOLD = 2.5;

/**
 * Compute mean of an array.
 */
function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

/**
 * Compute standard deviation (population).
 */
function stdDev(arr: number[], mu: number): number {
  if (arr.length === 0) return 0;
  const variance =
    arr.reduce((sum, x) => sum + Math.pow(x - mu, 2), 0) / arr.length;
  return Math.sqrt(variance);
}

/**
 * Compute percentile rank of a value in an array.
 */
function percentileRank(value: number, sortedArr: number[]): number {
  if (sortedArr.length === 0) return 0;
  let count = 0;
  for (const v of sortedArr) {
    if (v < value) count++;
    else if (v === value) count += 0.5;
  }
  return (count / sortedArr.length) * 100;
}

/**
 * Detect statistical outliers using Z-score method.
 * Operates independently on Debit and Credit sides.
 */
export function detectOutliers(
  debit: LedgerEntry[],
  credit: LedgerEntry[]
): OutlierResult[] {
  const results: OutlierResult[] = [];

  const processSide = (entries: LedgerEntry[], side: 'Dr' | 'Cr'): void => {
    if (entries.length === 0) return;

    const amounts = entries.map((e) => Math.abs(e.amount));
    const mu = mean(amounts);
    const sigma = stdDev(amounts, mu);

    // Sort for percentile calculation
    const sorted = [...amounts].sort((a, b) => a - b);

    entries.forEach((entry, _i) => {
      const amt = Math.abs(entry.amount);
      const zScore = sigma > 0 ? Math.abs(amt - mu) / sigma : 0;
      const isOutlier = zScore >= Z_OUTLIER_THRESHOLD;
      const percentile = percentileRank(amt, sorted);

      results.push({
        entry,
        zScore,
        side,
        isOutlier,
        percentile,
      });
    });
  };

  processSide(debit, 'Dr');
  processSide(credit, 'Cr');

  return results;
}
