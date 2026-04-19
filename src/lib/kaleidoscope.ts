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
export const KALEIDOSCOPE_URL = '/kaleidoscope/';

const MAX_TRANSACTIONS = 2500;
const LS_SIZE_LIMIT = 4_400_000; // safely under 5 MB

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
  let transactions: KaleidoscopeTransaction[] = allEntries
    .filter(e => isValidDate(e.date))
    .map(e => ({
      id: e.id,
      date: e.date,
      vendor: normalizeVendorName(e.particulars),
      amount: isFiniteAmount(e.amount) ? e.amount : 0,
      jf: e.jf || '',
      side: e.side,
      anomalyScore: anomalyMap.get(e.id) ?? (flaggedIds.has(e.id) ? 0.82 : 0.05),
      isFlagged: flaggedIds.has(e.id),
    }));

  // Cap: keep all flagged entries, then highest anomaly score
  if (transactions.length > MAX_TRANSACTIONS) {
    const flagged = transactions.filter(t => t.isFlagged);
    const rest = transactions
      .filter(t => !t.isFlagged)
      .sort((a, b) => b.anomalyScore - a.anomalyScore);
    transactions = [...flagged, ...rest].slice(0, MAX_TRANSACTIONS);
  }

  // Build vortex clusters from high-anomaly entries
  const vortexMap = new Map<string, KaleidoscopeTransaction[]>();
  for (const t of transactions) {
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

  const sortedAllDates = transactions.map(t => t.date).sort();
  const anomalies = transactions.filter(t => t.anomalyScore > 0.5);
  const high = transactions.filter(t => t.anomalyScore > 0.75);
  const atRisk = anomalies.reduce((s, t) => s + t.amount, 0);

  return {
    transactions,
    vortexes,
    metadata: {
      totalTransactions: transactions.length,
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
    let json = JSON.stringify(payload);

    // If too large, reduce transaction count to fit within 5 MB limit
    if (json.length > LS_SIZE_LIMIT) {
      const reduced: KaleidoscopePayload = {
        ...payload,
        transactions: [...payload.transactions]
          .sort((a, b) => b.anomalyScore - a.anomalyScore)
          .slice(0, 1000),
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
