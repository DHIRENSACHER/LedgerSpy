// ============================================================
// LedgerSpy — Fabrication Engine Tests
// PRD AC-08: Rule 3 flags count > 3 only (not ≤ 3)
// ============================================================

import { describe, it, expect } from 'vitest';
import {
  detectThresholdEvasion,
  detectTrailingDigitAnomaly,
  detectVelocityInjection,
  runFabricationAnalysis,
} from './fabrication';
import type { LedgerEntry } from '@/types';

const makeEntry = (
  amount: number,
  date = '2024-01-01',
  particulars = 'Test Vendor',
  jf = 'JF001'
): LedgerEntry => ({
  id: `${date}-${particulars}-${jf}-${amount}`,
  date,
  particulars,
  jf,
  amount,
});

// ── Rule 1 Tests ──────────────────────────────────────────────

describe('detectThresholdEvasion', () => {
  it('flags amounts just below round numbers at high frequency', () => {
    // Create vector with many ₹4,999 entries (>5% of total)
    const amounts = new Array(60).fill(4999).concat(new Array(940).fill(1234));
    const magnitudeVector = Float64Array.from(amounts);
    const result = detectThresholdEvasion(magnitudeVector);
    expect(result.triggered).toBe(true);
    expect(result.flags.length).toBeGreaterThan(0);
    expect(result.flags[0].amount).toBe(4999);
  });

  it('does not flag amounts at low frequency', () => {
    // Only a few ₹4,999 among many diverse amounts
    const amounts = [4999, 4999, ...new Array(998).fill(0).map((_, i) => i + 100)];
    const magnitudeVector = Float64Array.from(amounts);
    const result = detectThresholdEvasion(magnitudeVector);
    expect(result.triggered).toBe(false);
  });

  it('does not flag non-threshold amounts at high frequency', () => {
    // Many 1,250 entries (not near a round number)
    const amounts = new Array(100).fill(1250).concat(new Array(900).fill(567));
    const magnitudeVector = Float64Array.from(amounts);
    const result = detectThresholdEvasion(magnitudeVector);
    // 1250 is 25% below 10000 — not within 2% of 10000
    // Actually check: digits = floor(log10(1250)) = 3, roundBase = 1000
    // roundBase - amt = 1000 - 1250 < 0, so isThresholdAmount returns false
    expect(result.triggered).toBe(false);
  });

  it('handles empty vector gracefully', () => {
    const result = detectThresholdEvasion(new Float64Array(0));
    expect(result.triggered).toBe(false);
    expect(result.flags).toHaveLength(0);
  });
});

// ── Rule 2 Tests ──────────────────────────────────────────────

describe('detectTrailingDigitAnomaly', () => {
  it('triggers when 00-ending entries are absent', () => {
    // All amounts end in non-zero trailing digits
    const amounts = new Array(1000)
      .fill(0)
      .map((_, i) => 1001 + (i % 97)); // Never produces x00
    const magnitudeVector = Float64Array.from(amounts);
    const result = detectTrailingDigitAnomaly(magnitudeVector);
    expect(result.zeroZeroFrequency).toBeLessThan(0.01);
    expect(result.triggered).toBe(true);
  });

  it('does not trigger when 00-endings appear normally', () => {
    // Mix with enough round hundreds
    const amounts = [
      ...new Array(20).fill(1000),
      ...new Array(20).fill(2000),
      ...new Array(960).fill(1).map((_, i) => 1001 + i),
    ];
    const magnitudeVector = Float64Array.from(amounts);
    const result = detectTrailingDigitAnomaly(magnitudeVector);
    expect(result.zeroZeroFrequency).toBeGreaterThanOrEqual(0.01);
    expect(result.triggered).toBe(false);
  });

  it('returns 100-bucket distribution', () => {
    const magnitudeVector = Float64Array.from([100, 201, 302]);
    const result = detectTrailingDigitAnomaly(magnitudeVector);
    expect(result.distribution).toHaveLength(100);
  });
});

// ── Rule 3 Tests ──────────────────────────────────────────────

describe('detectVelocityInjection — AC-08', () => {
  it('flags groups with count > 3', () => {
    // 4 identical entries on same date, same particulars, same amount
    const debit: LedgerEntry[] = [
      makeEntry(5000, '2024-01-01', 'ABC Corp', 'JF001'),
      makeEntry(5000, '2024-01-01', 'ABC Corp', 'JF001'),
      makeEntry(5000, '2024-01-01', 'ABC Corp', 'JF001'),
      makeEntry(5000, '2024-01-01', 'ABC Corp', 'JF001'),
    ];
    const result = detectVelocityInjection(debit, []);
    expect(result.triggered).toBe(true);
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0].count).toBe(4);
  });

  it('does NOT flag groups with count ≤ 3 (AC-08)', () => {
    const debit: LedgerEntry[] = [
      makeEntry(5000, '2024-01-01', 'ABC Corp', 'JF001'),
      makeEntry(5000, '2024-01-01', 'ABC Corp', 'JF001'),
      makeEntry(5000, '2024-01-01', 'ABC Corp', 'JF001'),
    ];
    const result = detectVelocityInjection(debit, []);
    expect(result.triggered).toBe(false);
    expect(result.groups).toHaveLength(0);
  });

  it('does NOT flag groups with count exactly 3 (AC-08 boundary)', () => {
    const credit: LedgerEntry[] = [
      makeEntry(3000, '2024-02-15', 'XYZ Ltd', 'JF002'),
      makeEntry(3000, '2024-02-15', 'XYZ Ltd', 'JF002'),
      makeEntry(3000, '2024-02-15', 'XYZ Ltd', 'JF002'),
    ];
    const result = detectVelocityInjection([], credit);
    expect(result.triggered).toBe(false);
  });

  it('separates Dr and Cr sides', () => {
    // Same amount/date/particulars but on different sides — two separate keys
    const debit: LedgerEntry[] = new Array(4)
      .fill(null)
      .map(() => makeEntry(1000, '2024-01-01', 'Test', 'JF001'));
    const credit: LedgerEntry[] = new Array(4)
      .fill(null)
      .map(() => makeEntry(1000, '2024-01-01', 'Test', 'JF001'));
    const result = detectVelocityInjection(debit, credit);
    expect(result.groups).toHaveLength(2); // One Dr group, one Cr group
  });

  it('handles empty arrays', () => {
    const result = detectVelocityInjection([], []);
    expect(result.triggered).toBe(false);
    expect(result.groups).toHaveLength(0);
    expect(result.totalFlaggedEntries).toBe(0);
  });
});

// ── Integration Test ──────────────────────────────────────────

describe('runFabricationAnalysis — determinism', () => {
  const debit: LedgerEntry[] = [
    makeEntry(4999, '2024-01-01', 'Vendor A', 'JF001'),
    makeEntry(4999, '2024-01-01', 'Vendor A', 'JF001'),
    makeEntry(4999, '2024-01-01', 'Vendor A', 'JF001'),
    makeEntry(4999, '2024-01-01', 'Vendor A', 'JF001'),
    makeEntry(5000, '2024-01-02', 'Vendor B', 'JF002'),
  ];
  const credit: LedgerEntry[] = [makeEntry(24995, '2024-01-01', 'Settlement', 'JF003')];

  it('produces identical results on repeated runs', () => {
    const r1 = runFabricationAnalysis(debit, credit);
    const r2 = runFabricationAnalysis(debit, credit);
    expect(r1.velocityInjection.triggered).toBe(r2.velocityInjection.triggered);
    expect(r1.thresholdEvasion.flags.length).toBe(r2.thresholdEvasion.flags.length);
    expect(r1.trailingDigits.zeroZeroFrequency).toBe(r2.trailingDigits.zeroZeroFrequency);
  });
});
