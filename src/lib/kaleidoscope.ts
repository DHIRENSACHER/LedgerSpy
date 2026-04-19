// ============================================================
// LedgerSpy — Kaleidoscope Data Bridge
// Typed payload builder + localStorage writer for the WebGL viz
// ============================================================

import type { AnalysisResult, TAccountState } from '@/types';

// ── Payload Types ─────────────────────────────────────────────

export interface KaleidoscopeTransaction {
  id: string;
  date: string;
  vendor: string;
  amount: number;
  jf: string;
  side: 'Dr' | 'Cr';
  anomalyScore: number;
  isFlagged: boolean;
}

export interface KaleidoscopeVortex {
  vendorName: string;
  severity: number;
  transactionIds: string[];
  totalAmount: number;
  avgAmount: number;
  baselineAmount: number;
  txnCount: number;
  baselineTxnCount: number;
  patternBreaks: string[];
  explain: string;
  fais: string;
  period: string;
}

export interface KaleidoscopeMetadata {
  totalTransactions: number;
  totalAnomalies: number;
  highSeverity: number;
  riskScore: number;
  amountAtRisk: number;
  analysisTimestamp: number;
  periodStart: string;
  periodEnd: string;
  isDemo: boolean;
}

export interface KaleidoscopePayload {
  transactions: KaleidoscopeTransaction[];
  vortexes: KaleidoscopeVortex[];
  metadata: KaleidoscopeMetadata;
}

// ── Constants ─────────────────────────────────────────────────

export const KALEIDOSCOPE_LS_KEY = 'ledgerspy_kaleidoscope_data';
export const KALEIDOSCOPE_URL = '/kaleidoscope/kaleidoscope.html';

const MAX_TRANSACTIONS = 2500;
const LS_SIZE_LIMIT = 4_400_000; // safely under 5 MB
const MIN_TRANSACTIONS = 350;

// ── Helpers ───────────────────────────────────────────────────

function isValidDate(s: string): boolean {
  if (!s) return false;
  return !isNaN(new Date(s).getTime());
}

function normalizeVendorName(value: string): string {
  const normalized = value.trim().replace(/\s+/g, ' ');
  return normalized || 'Unknown';
}

function isFiniteAmount(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function sortTransactionsForPriority(a: KaleidoscopeTransaction, b: KaleidoscopeTransaction): number {
  if (a.isFlagged !== b.isFlagged) return a.isFlagged ? -1 : 1;
  if (a.anomalyScore !== b.anomalyScore) return b.anomalyScore - a.anomalyScore;
  return b.amount - a.amount;
}

function sampleTransactionsForRender(
  transactions: KaleidoscopeTransaction[],
  limit: number,
): KaleidoscopeTransaction[] {
  if (transactions.length <= limit) return transactions;

  const sorted = [...transactions].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const selected = new Map<string, KaleidoscopeTransaction>();

  const mustKeep = [...transactions]
    .filter(t => t.isFlagged || t.anomalyScore >= 0.78)
    .sort(sortTransactionsForPriority);

  for (const txn of mustKeep) {
    if (selected.size >= limit) break;
    selected.set(txn.id, txn);
  }

  const bins = Math.min(64, Math.max(12, Math.round(Math.sqrt(limit))));
  const strideTarget = Math.max(1, Math.floor((limit - selected.size) / bins));

  for (let bin = 0; bin < bins && selected.size < limit; bin++) {
    const start = Math.floor((bin / bins) * sorted.length);
    const end = Math.floor(((bin + 1) / bins) * sorted.length);
    const bucket = sorted.slice(start, Math.max(start + 1, end)).sort(sortTransactionsForPriority);

    let added = 0;
    for (const txn of bucket) {
      if (selected.size >= limit || added >= strideTarget) break;
      if (!selected.has(txn.id)) {
        selected.set(txn.id, txn);
        added++;
      }
    }
  }

  if (selected.size < limit) {
    for (const txn of [...transactions].sort(sortTransactionsForPriority)) {
      if (selected.size >= limit) break;
      if (!selected.has(txn.id)) selected.set(txn.id, txn);
    }
  }

  return [...selected.values()].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

export function isKaleidoscopePayload(value: unknown): value is KaleidoscopePayload {
  if (!value || typeof value !== 'object') return false;
  const payload = value as Partial<KaleidoscopePayload>;
  return (
    Array.isArray(payload.transactions) &&
    Array.isArray(payload.vortexes) &&
    !!payload.metadata &&
    typeof payload.metadata === 'object'
  );
}

// ── Payload Builder ───────────────────────────────────────────

export function buildKaleidoscopePayload(
  analysisResult: AnalysisResult,
  tAccount: TAccountState,
): KaleidoscopePayload {
  const allEntries = [
    ...tAccount.debit.map(e => ({ ...e, side: 'Dr' as const })),
    ...tAccount.credit.map(e => ({ ...e, side: 'Cr' as const })),
  ];

  // Anomaly score from z-score outliers
  const anomalyMap = new Map<string, number>();
  for (const o of analysisResult.outliers) {
    anomalyMap.set(o.entry.id, Math.min(1, Math.abs(o.zScore) / 5));
  }

  // Flagged entry IDs from velocity injection groups
  const flaggedIds = new Set<string>();
  for (const g of analysisResult.fabrication.velocityInjection.groups) {
    for (const e of g.entries) flaggedIds.add(e.id);
  }

  // Build base transaction list, filter out entries with unparseable dates
  const fullTransactions: KaleidoscopeTransaction[] = allEntries
    .filter(e => isValidDate(e.date))
    .map(e => ({
      id: e.id,
      date: e.date,
      vendor: normalizeVendorName(e.particulars),
      amount: isFiniteAmount(e.amount) ? e.amount : 0,
      jf: e.jf || '',
      side: e.side,
      anomalyScore: clamp01(anomalyMap.get(e.id) ?? (flaggedIds.has(e.id) ? 0.82 : 0.05)),
      isFlagged: flaggedIds.has(e.id),
    }));

  const transactions = sampleTransactionsForRender(fullTransactions, MAX_TRANSACTIONS);

  // Build vortex clusters from high-anomaly entries
  const vortexMap = new Map<string, KaleidoscopeTransaction[]>();
  for (const t of fullTransactions) {
    if (t.anomalyScore > 0.55) {
      if (!vortexMap.has(t.vendor)) vortexMap.set(t.vendor, []);
      vortexMap.get(t.vendor)!.push(t);
    }
  }

  const vortexes: KaleidoscopeVortex[] = Array.from(vortexMap.entries())
    .filter(([, txns]) => txns.length >= 2)
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 5)
    .map(([vendor, txns]) => {
      const total = txns.reduce((s, t) => s + t.amount, 0);
      const avg = total / txns.length;
      const maxScore = Math.max(...txns.map(t => t.anomalyScore));
      const sortedDates = [...txns.map(t => t.date)].sort();
      const node = analysisResult.entityNodes.find(n => n.name === vendor);
      const baseline = node
        ? node.totalVolume / Math.max(1, node.transactionCount)
        : avg * 0.2;
      const alerts = analysisResult.alerts.filter(
        a => a.entries?.some(e => e.particulars === vendor),
      );

      const patternBreaks: string[] = [];
      if (txns.length > 5)
        patternBreaks.push(`Frequency: ${txns.length}× concentrated in anomaly window`);
      if (avg > baseline * 3)
        patternBreaks.push(`Value: ${(avg / Math.max(1, baseline)).toFixed(1)}× above baseline`);
      for (const a of alerts) patternBreaks.push(a.message.slice(0, 80));

      return {
        vendorName: vendor,
        severity: maxScore,
        transactionIds: txns.map(t => t.id),
        totalAmount: total,
        avgAmount: avg,
        baselineAmount: baseline,
        txnCount: txns.length,
        baselineTxnCount: Math.max(
          1,
          Math.round((node?.transactionCount ?? txns.length) / 13),
        ),
        patternBreaks: patternBreaks.slice(0, 4),
        explain: `Anomalous cluster detected for ${vendor}. ${txns.length} transactions flagged with peak anomaly score ${maxScore.toFixed(2)}. ${alerts.map(a => a.message).join(' ')}`.slice(0, 280),
        fais: alerts[0]?.faisCitation ?? 'ISA 240 — Fraud Risk Assessment',
        period: `${sortedDates[0] ?? ''} – ${sortedDates[sortedDates.length - 1] ?? ''}`,
      };
    });

  const sortedAllDates = fullTransactions.map(t => t.date).sort();
  const anomalies = fullTransactions.filter(t => t.anomalyScore > 0.5);
  const high = fullTransactions.filter(t => t.anomalyScore > 0.75);
  const atRisk = anomalies.reduce((s, t) => s + t.amount, 0);

  return {
    transactions,
    vortexes,
    metadata: {
      totalTransactions: fullTransactions.length,
      totalAnomalies: anomalies.length,
      highSeverity: high.length,
      riskScore: analysisResult.riskScore,
      amountAtRisk: atRisk,
      analysisTimestamp: analysisResult.analysisTimestamp,
      periodStart: sortedAllDates[0] ?? '',
      periodEnd: sortedAllDates[sortedAllDates.length - 1] ?? '',
      isDemo: false,
    },
  };
}

// ── localStorage Writer ───────────────────────────────────────

export function writeKaleidoscopePayload(payload: KaleidoscopePayload): boolean {
  try {
    let reduced = payload;
    let json = JSON.stringify(reduced);

    while (json.length > LS_SIZE_LIMIT && reduced.transactions.length > MIN_TRANSACTIONS) {
      const nextLimit = Math.max(
        MIN_TRANSACTIONS,
        Math.floor(reduced.transactions.length * 0.72),
      );
      reduced = {
        ...reduced,
        transactions: sampleTransactionsForRender(payload.transactions, nextLimit),
      };
      json = JSON.stringify(reduced);
    }

    localStorage.setItem(KALEIDOSCOPE_LS_KEY, json);
    return true;
  } catch {
    clearKaleidoscopePayload();
    return false;
  }
}

export function readKaleidoscopePayload(): KaleidoscopePayload | null {
  try {
    const stored = localStorage.getItem(KALEIDOSCOPE_LS_KEY);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as unknown;
    return isKaleidoscopePayload(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearKaleidoscopePayload(): void {
  try {
    localStorage.removeItem(KALEIDOSCOPE_LS_KEY);
  } catch {
    // Ignore storage failures; the viz will fall back to demo mode.
  }
}

export function syncKaleidoscopePayload(
  analysisResult: AnalysisResult | null | undefined,
  tAccount: TAccountState | null | undefined,
): boolean {
  if (!analysisResult || !tAccount) {
    clearKaleidoscopePayload();
    return false;
  }
  return writeKaleidoscopePayload(buildKaleidoscopePayload(analysisResult, tAccount));
}
