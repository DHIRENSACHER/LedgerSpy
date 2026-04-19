// ============================================================
// LedgerSpy — ETL Pipeline (Stages P1–P6)
// PRD Section 4 — ETL & Data Hygiene Pipeline
// ============================================================

import type {
  LedgerEntry,
  TAccountState,
  HygieneStats,
  ColumnMapping,
  ETLResult,
  PipelineProgress,
} from '@/types';
import { generateEntryId } from '@/lib/crypto';

export class ReconciliationError extends Error {
  constructor(
    public readonly variance: number,
    public readonly variancePct: number
  ) {
    super(
      `T-Reconciliation failed. Variance: ₹${variance.toFixed(2)} (${variancePct.toFixed(4)}%). ` +
        'Per FAIS 410 Para 3.2, data reliability tests require balanced accounts.'
    );
    this.name = 'ReconciliationError';
  }
}

export class ColumnMappingError extends Error {
  constructor(public readonly missing: string[]) {
    super(
      `Column Mapping Error: Required columns not found: ${missing.join(', ')}. ` +
        'Please verify the CSV structure and re-map columns.'
    );
    this.name = 'ColumnMappingError';
  }
}

type ProgressCallback = (progress: PipelineProgress) => void;

// ── Amount Sanitization (P2) ──────────────────────────────────

function sanitizeAmount(raw: string | number | undefined | null): number {
  if (raw === undefined || raw === null || raw === '') return NaN;
  const str = String(raw).replace(/[^0-9.]/g, '');
  if (str === '' || str === '.') return NaN;
  return parseFloat(str);
}

// ── Date Validation ───────────────────────────────────────────

function isValidDate(dateStr: string): boolean {
  if (!dateStr) return false;
  // Accept ISO-8601 dates, ISO datetimes, or common Indian formats DD/MM/YYYY, DD-MM-YYYY
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  const isoDateTime = /^\d{4}-\d{2}-\d{2}T/;
  const indian = /^\d{2}[\/\-]\d{2}[\/\-]\d{4}$/;

  if (iso.test(dateStr)) {
    const d = new Date(dateStr);
    return !isNaN(d.getTime());
  }
  if (isoDateTime.test(dateStr)) {
    const d = new Date(dateStr);
    return !isNaN(d.getTime());
  }
  if (indian.test(dateStr)) {
    const parts = dateStr.split(/[\/\-]/);
    const d = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
    return !isNaN(d.getTime());
  }
  return false;
}

function normalizeDate(dateStr: string): string {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  const isoDateTime = /^\d{4}-\d{2}-\d{2}T/;
  if (iso.test(dateStr)) return dateStr;
  if (isoDateTime.test(dateStr)) return dateStr.slice(0, 10);
  // Convert DD/MM/YYYY or DD-MM-YYYY to ISO
  const parts = dateStr.split(/[\/\-]/);
  return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
}

// ── P1: Bilateral Parse ───────────────────────────────────────

export interface RawRow {
  [key: string]: string;
}

export function p1_bilateralParse(
  rows: RawRow[],
  mapping: ColumnMapping,
  onProgress: ProgressCallback
): { rawDebit: RawRow[]; rawCredit: RawRow[] } {
  // Validate that mapped columns exist
  const firstRow = rows[0] ?? {};
  const available = Object.keys(firstRow);
  const missing: string[] = [];

  const required: Array<keyof ColumnMapping> = [
    'date',
    'particulars',
    'jf',
    'debitAmount',
    'creditAmount',
  ];

  for (const field of required) {
    if (mapping[field] && !available.includes(mapping[field])) {
      missing.push(`${field} → "${mapping[field]}"`);
    }
  }

  if (missing.length > 0) throw new ColumnMappingError(missing);

  const rawDebit: RawRow[] = [];
  const rawCredit: RawRow[] = [];

  const total = rows.length;
  for (let i = 0; i < total; i++) {
    const row = rows[i];
    const debitRaw = sanitizeAmount(row[mapping.debitAmount]);
    const creditRaw = sanitizeAmount(row[mapping.creditAmount]);

    if (!isNaN(debitRaw) && debitRaw > 0) rawDebit.push(row);
    if (!isNaN(creditRaw) && creditRaw > 0) rawCredit.push(row);

    if (i % 10_000 === 0) {
      onProgress({
        stage: 'P1',
        label: 'Bilateral Parse',
        rowsProcessed: i,
        totalRows: total,
        pct: Math.round((i / total) * 100),
      });
    }
  }

  return { rawDebit, rawCredit };
}

// ── P2: Sanitization ──────────────────────────────────────────

function p2_sanitize(
  rows: RawRow[],
  mapping: ColumnMapping,
  amountCol: 'debitAmount' | 'creditAmount',
  hygiene: HygieneStats,
  onProgress: ProgressCallback,
  stagePct: (i: number, total: number) => number
): Array<{
  date: string;
  particulars: string;
  jf: string;
  amount: number;
}> {
  const valid: Array<{ date: string; particulars: string; jf: string; amount: number }> = [];
  const total = rows.length;

  for (let i = 0; i < total; i++) {
    const row = rows[i];
    const amount = sanitizeAmount(row[mapping[amountCol]]);

    if (isNaN(amount) || amount === null) {
      hygiene.nullCount++;
      hygiene.droppedRows++;
      continue;
    }

    const dateRaw = (row[mapping.date] ?? '').trim();
    if (!isValidDate(dateRaw)) {
      hygiene.droppedRows++;
      continue;
    }

    const particulars = (row[mapping.particulars] ?? '').trim();
    if (!particulars) {
      hygiene.droppedRows++;
      continue;
    }

    valid.push({
      date: normalizeDate(dateRaw),
      particulars,
      jf: (row[mapping.jf] ?? '').trim(),
      amount,
    });

    if (i % 10_000 === 0) {
      onProgress({
        stage: 'P2',
        label: 'Sanitization',
        rowsProcessed: i,
        totalRows: total,
        pct: stagePct(i, total),
      });
    }
  }

  return valid;
}

// ── P3: T-Reconciliation ──────────────────────────────────────

function p3_reconcile(
  totalDebit: number,
  totalCredit: number,
  allowOverride: boolean
): void {
  const variance = Math.abs(totalDebit - totalCredit);
  const base = Math.max(totalDebit, totalCredit, 1);
  const variancePct = (variance / base) * 100;

  if (variance > 0.01 && !allowOverride) {
    throw new ReconciliationError(variance, variancePct);
  }
}

// ── P4: Context Filter ────────────────────────────────────────

const BALANCE_KEYWORD_RE = /balanc/i;

function p4_contextFilter(
  entries: Array<{ date: string; particulars: string; jf: string; amount: number }>,
  hygiene: HygieneStats
): typeof entries {
  const filtered: typeof entries = [];
  for (const entry of entries) {
    if (entry.amount === 0) {
      hygiene.droppedRows++;
      hygiene.balancingEntries++;
      continue;
    }
    if (BALANCE_KEYWORD_RE.test(entry.particulars)) {
      hygiene.droppedRows++;
      hygiene.balancingEntries++;
      continue;
    }
    filtered.push(entry);
  }
  return filtered;
}

// ── P5: ID Generation ─────────────────────────────────────────

function p5_generateIds(
  entries: Array<{ date: string; particulars: string; jf: string; amount: number }>
): LedgerEntry[] {
  return entries.map((e) => ({
    ...e,
    id: generateEntryId(e.date, e.particulars, e.jf, e.amount),
  }));
}

// ── P6: Duplicate Detection ───────────────────────────────────

function p6_detectDuplicates(
  entries: LedgerEntry[],
  hygiene: HygieneStats
): LedgerEntry[] {
  const idGroups = new Map<string, LedgerEntry[]>();
  for (const entry of entries) {
    const group = idGroups.get(entry.id) ?? [];
    group.push(entry);
    idGroups.set(entry.id, group);
  }

  let duplicateCount = 0;
  const unique: LedgerEntry[] = [];
  idGroups.forEach((group) => {
    if (group.length > 1) {
      duplicateCount += group.length - 1;
    }
    unique.push(group[0]); // Keep first occurrence
  });

  hygiene.duplicateCount += duplicateCount;
  return unique;
}

// ── Main ETL Entry Point ──────────────────────────────────────

/**
 * Run the full P1–P6 ETL pipeline.
 * PRD Section 4 — sequential, each stage halts on failure except P4, P6.
 *
 * @param rows      Raw parsed CSV rows (from PapaParse)
 * @param mapping   Column mapping from user's session
 * @param allowReconciliationOverride  FAIS 410 Para 3.2 override flag
 * @param onProgress  Progress callback for streaming updates
 */
export function runETLPipeline(
  rows: RawRow[],
  mapping: ColumnMapping,
  allowReconciliationOverride: boolean,
  onProgress: ProgressCallback
): ETLResult {
  const hygiene: HygieneStats = {
    totalRows: rows.length,
    nullCount: 0,
    duplicateCount: 0,
    droppedRows: 0,
    orphanCount: 0,
    balancingEntries: 0,
    varianceAmount: 0,
    variancePct: 0,
  };

  // P1 — Bilateral Parse
  const { rawDebit, rawCredit } = p1_bilateralParse(rows, mapping, onProgress);

  // P2 — Sanitization
  const cleanDebit = p2_sanitize(rawDebit, mapping, 'debitAmount', hygiene, onProgress, (i, t) =>
    Math.round(20 + (i / t) * 20)
  );
  const cleanCredit = p2_sanitize(rawCredit, mapping, 'creditAmount', hygiene, onProgress, (i, t) =>
    Math.round(40 + (i / t) * 20)
  );

  // P3 — T-Reconciliation
  const totalDebit = cleanDebit.reduce((s, e) => s + e.amount, 0);
  const totalCredit = cleanCredit.reduce((s, e) => s + e.amount, 0);
  p3_reconcile(totalDebit, totalCredit, allowReconciliationOverride);

  const variance = Math.abs(totalDebit - totalCredit);
  const base = Math.max(totalDebit, totalCredit, 1);
  hygiene.varianceAmount = variance;
  hygiene.variancePct = (variance / base) * 100;

  onProgress({ stage: 'P3', label: 'T-Reconciliation', rowsProcessed: rows.length, totalRows: rows.length, pct: 60 });

  // P4 — Context Filter
  const filteredDebit = p4_contextFilter(cleanDebit, hygiene);
  const filteredCredit = p4_contextFilter(cleanCredit, hygiene);

  onProgress({ stage: 'P4', label: 'Context Filter', rowsProcessed: rows.length, totalRows: rows.length, pct: 70 });

  // P5 — ID Generation
  const idDebit = p5_generateIds(filteredDebit);
  const idCredit = p5_generateIds(filteredCredit);

  onProgress({ stage: 'P5', label: 'ID Generation', rowsProcessed: rows.length, totalRows: rows.length, pct: 85 });

  // P6 — Duplicate Detection
  const finalDebit = p6_detectDuplicates(idDebit, hygiene);
  const finalCredit = p6_detectDuplicates(idCredit, hygiene);

  onProgress({ stage: 'P6', label: 'Duplicate Detection', rowsProcessed: rows.length, totalRows: rows.length, pct: 100 });

  // Compute orphan count (entries with no matching counterpart by date+amount)
  const debitKeys = new Set(finalDebit.map((e) => `${e.date}|${e.amount.toFixed(2)}`));
  const creditKeys = new Set(finalCredit.map((e) => `${e.date}|${e.amount.toFixed(2)}`));
  hygiene.orphanCount =
    finalDebit.filter((e) => !creditKeys.has(`${e.date}|${e.amount.toFixed(2)}`)).length +
    finalCredit.filter((e) => !debitKeys.has(`${e.date}|${e.amount.toFixed(2)}`)).length;

  const finalTotalDebit = finalDebit.reduce((s, e) => s + e.amount, 0);
  const finalTotalCredit = finalCredit.reduce((s, e) => s + e.amount, 0);
  const finalVariance = Math.abs(finalTotalDebit - finalTotalCredit);

  const tAccount: TAccountState = {
    debit: finalDebit,
    credit: finalCredit,
    metadata: {
      totalDebit: finalTotalDebit,
      totalCredit: finalTotalCredit,
      variance: finalVariance,
      isReconciled: finalVariance <= 0.01,
    },
  };

  return { tAccount, hygiene, columnMapping: mapping };
}
