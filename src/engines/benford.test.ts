// ============================================================
// LedgerSpy — Benford Engine Tests
// PRD AC-02: Deterministic output, AC-04: Z-Score coloring
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  extractLeadingDigit,
  extractF2D,
  computeZScore,
  computeMAD,
  zScoreToAlertLevel,
  alertLevelToColor,
  madToConformityLevel,
  conformityToHealthPct,
  runBenfordAnalysis,
} from './benford';
import type { BenfordDigitResult, LedgerEntry } from '@/types';

// ── Unit Tests ────────────────────────────────────────────────

describe('extractLeadingDigit', () => {
  it('extracts leading digit for whole numbers', () => {
    expect(extractLeadingDigit(1234)).toBe(1);
    expect(extractLeadingDigit(9999)).toBe(9);
    expect(extractLeadingDigit(5)).toBe(5);
    expect(extractLeadingDigit(100)).toBe(1);
  });

  it('extracts leading digit for decimals', () => {
    expect(extractLeadingDigit(0.5)).toBe(5);
    expect(extractLeadingDigit(0.123)).toBe(1);
    expect(extractLeadingDigit(0.987)).toBe(9);
  });

  it('handles negative numbers (absolute value)', () => {
    expect(extractLeadingDigit(-1234)).toBe(1);
    expect(extractLeadingDigit(-500)).toBe(5);
  });

  it('returns 0 for zero', () => {
    expect(extractLeadingDigit(0)).toBe(0);
  });

  it('handles large numbers', () => {
    expect(extractLeadingDigit(9_999_999)).toBe(9);
    expect(extractLeadingDigit(1_000_000)).toBe(1);
    expect(extractLeadingDigit(2_500_000)).toBe(2);
  });
});

describe('extractF2D', () => {
  it('extracts first two digits', () => {
    expect(extractF2D(1234)).toBe(12);
    expect(extractF2D(9876)).toBe(98);
    expect(extractF2D(5000)).toBe(50);
  });

  it('returns 0 for zero', () => {
    expect(extractF2D(0)).toBe(0);
  });
});

describe('computeZScore', () => {
  it('returns 0 for n=0', () => {
    expect(computeZScore(0.3, 0.301, 0)).toBe(0);
  });

  it('computes correct Z-Score', () => {
    // For large N, small deviation should produce moderate Z
    const z = computeZScore(0.35, 0.301, 10000);
    expect(z).toBeGreaterThan(0);
    expect(z).toBeCloseTo(10.57, 0);
  });

  it('returns 0 when observed equals expected', () => {
    const z = computeZScore(0.301, 0.301, 1000);
    expect(z).toBe(0);
  });
});

describe('computeMAD', () => {
  it('computes mean absolute deviation correctly', () => {
    const digits: BenfordDigitResult[] = Array.from({ length: 9 }, (_, i) => ({
      digit: i + 1,
      observed: Math.log10(1 + 1 / (i + 1)), // Perfect match
      expected: Math.log10(1 + 1 / (i + 1)),
      zScore: 0,
      count: 100,
      alertLevel: 'CLEAN' as const,
      color: '#22c55e',
      faisStatus: '',
    }));
    expect(computeMAD(digits)).toBeCloseTo(0, 10);
  });
});

describe('zScoreToAlertLevel', () => {
  it('maps Z < 1.96 to CLEAN', () => {
    expect(zScoreToAlertLevel(0)).toBe('CLEAN');
    expect(zScoreToAlertLevel(1.5)).toBe('CLEAN');
    expect(zScoreToAlertLevel(1.95)).toBe('CLEAN');
  });

  it('maps 1.96 ≤ Z < 2.57 to REVIEW', () => {
    expect(zScoreToAlertLevel(1.96)).toBe('REVIEW');
    expect(zScoreToAlertLevel(2.0)).toBe('REVIEW');
    expect(zScoreToAlertLevel(2.56)).toBe('REVIEW');
  });

  it('maps Z ≥ 2.57 to CRITICAL', () => {
    expect(zScoreToAlertLevel(2.57)).toBe('CRITICAL');
    expect(zScoreToAlertLevel(10.0)).toBe('CRITICAL');
  });
});

describe('alertLevelToColor', () => {
  it('maps CLEAN to green #22c55e', () => {
    expect(alertLevelToColor('CLEAN')).toBe('#22c55e');
  });
  it('maps REVIEW to amber #f59e0b', () => {
    expect(alertLevelToColor('REVIEW')).toBe('#f59e0b');
  });
  it('maps CRITICAL to crimson #dc2626', () => {
    expect(alertLevelToColor('CRITICAL')).toBe('#dc2626');
  });
});

describe('madToConformityLevel', () => {
  it('maps 0.000–0.004 to CLOSE_CONFORMITY', () => {
    expect(madToConformityLevel(0.000)).toBe('CLOSE_CONFORMITY');
    expect(madToConformityLevel(0.004)).toBe('CLOSE_CONFORMITY');
  });
  it('maps 0.004–0.008 to ACCEPTABLE_CONFORMITY', () => {
    expect(madToConformityLevel(0.0041)).toBe('ACCEPTABLE_CONFORMITY');
    expect(madToConformityLevel(0.008)).toBe('ACCEPTABLE_CONFORMITY');
  });
  it('maps 0.008–0.012 to MARGINAL_CONFORMITY', () => {
    expect(madToConformityLevel(0.0081)).toBe('MARGINAL_CONFORMITY');
    expect(madToConformityLevel(0.012)).toBe('MARGINAL_CONFORMITY');
  });
  it('maps > 0.012 to NONCONFORMITY', () => {
    expect(madToConformityLevel(0.013)).toBe('NONCONFORMITY');
    expect(madToConformityLevel(0.100)).toBe('NONCONFORMITY');
  });
});

describe('conformityToHealthPct', () => {
  it('returns ≥ 90 for close conformity', () => {
    const pct = conformityToHealthPct(0.002, 'CLOSE_CONFORMITY');
    expect(pct).toBeGreaterThanOrEqual(90);
    expect(pct).toBeLessThanOrEqual(100);
  });
  it('returns 70–89 for acceptable conformity', () => {
    const pct = conformityToHealthPct(0.006, 'ACCEPTABLE_CONFORMITY');
    expect(pct).toBeGreaterThanOrEqual(70);
    expect(pct).toBeLessThanOrEqual(89);
  });
  it('returns 50–69 for marginal conformity', () => {
    const pct = conformityToHealthPct(0.010, 'MARGINAL_CONFORMITY');
    expect(pct).toBeGreaterThanOrEqual(50);
    expect(pct).toBeLessThanOrEqual(69);
  });
  it('returns < 50 for nonconformity', () => {
    const pct = conformityToHealthPct(0.020, 'NONCONFORMITY');
    expect(pct).toBeLessThan(50);
  });
});

// ── AC-02: Determinism Test ───────────────────────────────────

describe('runBenfordAnalysis — AC-02 Determinism', () => {
  const makeEntry = (amount: number, i: number): LedgerEntry => ({
    id: `entry-${i}`,
    date: '2024-01-01',
    particulars: 'Test',
    jf: 'JF001',
    amount,
  });

  const debit: LedgerEntry[] = [100, 200, 150, 300, 450, 175, 225, 125, 350, 400].map(makeEntry);
  const credit: LedgerEntry[] = [110, 210, 160, 310, 460, 185, 235, 135, 360, 410].map(makeEntry);

  it('produces identical results on repeated runs (AC-02)', () => {
    const result1 = runBenfordAnalysis(debit, credit);
    const result2 = runBenfordAnalysis(debit, credit);
    const result3 = runBenfordAnalysis(debit, credit);

    expect(result1.mad).toBe(result2.mad);
    expect(result2.mad).toBe(result3.mad);
    result1.digits.forEach((d, i) => {
      expect(d.zScore).toBe(result2.digits[i].zScore);
      expect(d.observed).toBe(result2.digits[i].observed);
    });
  });

  it('handles empty arrays gracefully', () => {
    const result = runBenfordAnalysis([], []);
    expect(result.totalTransactions).toBe(0);
    expect(result.mad).toBe(0);
    expect(result.conformityLevel).toBe('CLOSE_CONFORMITY');
  });

  it('produces 9 digit results', () => {
    const result = runBenfordAnalysis(debit, credit);
    expect(result.digits).toHaveLength(9);
    result.digits.forEach((d, i) => {
      expect(d.digit).toBe(i + 1);
    });
  });
});
