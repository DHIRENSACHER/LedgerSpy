// ============================================================
// LedgerSpy — Canonical Type Definitions
// PRD Section 3.3 — Data Schema
// ============================================================

export interface LedgerEntry {
  id: string;           // SHA-256 hash of (date + particulars + jf + amount.toFixed(2))
  date: string;         // ISO-8601: YYYY-MM-DD
  particulars: string;  // Raw string, trimmed
  jf: string;           // Journal Folio reference
  amount: number;       // Float64, currency symbols stripped
}

export interface TAccountState {
  debit: LedgerEntry[];
  credit: LedgerEntry[];
  metadata: {
    totalDebit: number;
    totalCredit: number;
    variance: number;       // Math.abs(totalDebit - totalCredit)
    isReconciled: boolean;  // variance <= 0.01
  };
}

// ── Benford Engine ────────────────────────────────────────────

export interface BenfordDigitResult {
  digit: number;       // 1–9
  observed: number;    // Observed frequency 0–1
  expected: number;    // Benford expected frequency 0–1
  zScore: number;      // Z-score
  count: number;       // Raw count
  alertLevel: 'CLEAN' | 'REVIEW' | 'CRITICAL';
  color: string;       // Hex color per Z-score matrix
  faisStatus: string;  // FAIS narrative string
}

export interface BenfordResult {
  digits: BenfordDigitResult[];
  mad: number;                          // Nigrini MAD (Mean Absolute Deviation)
  conformityLevel: ConformityLevel;
  ledgerHealthPct: number;              // 0–100
  gaugeColor: string;                   // Hex
  totalTransactions: number;
  f2dResults?: F2DResult[];             // First-Two-Digit analysis (advanced)
}

export type ConformityLevel =
  | 'CLOSE_CONFORMITY'
  | 'ACCEPTABLE_CONFORMITY'
  | 'MARGINAL_CONFORMITY'
  | 'NONCONFORMITY';

export interface F2DResult {
  digits: number;   // 10–99
  observed: number;
  expected: number;
  zScore: number;
}

// ── Fabrication Engine ────────────────────────────────────────

export interface ThresholdEvasionFlag {
  amount: number;
  count: number;
  frequency: number;           // count / totalTxns
  proximityToRound: number;    // 0–1, how close to N×10^x
  roundBase: number;
}

export interface TrailingDigitResult {
  digit: number;               // 0–99
  count: number;
  frequency: number;
}

export interface VelocityGroup {
  key: string;
  date: string;
  particulars: string;
  amount: number;
  side: 'Dr' | 'Cr';
  entries: LedgerEntry[];
  count: number;
}

export interface FabricationResult {
  thresholdEvasion: {
    triggered: boolean;
    flags: ThresholdEvasionFlag[];
    totalFlagged: number;
  };
  trailingDigits: {
    triggered: boolean;
    zeroZeroFrequency: number;
    expectedFrequency: number;
    distribution: TrailingDigitResult[];
    chiSquare: number;
  };
  velocityInjection: {
    triggered: boolean;
    groups: VelocityGroup[];
    totalFlaggedEntries: number;
  };
}

// ── Alert System ──────────────────────────────────────────────

export type AlertSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type AlertRule = 'BENFORD' | 'R1' | 'R2' | 'R3' | 'RECONCILIATION' | 'DUPLICATE' | 'VELOCITY';

export interface Alert {
  id: string;
  rule: AlertRule;
  severity: AlertSeverity;
  message: string;
  faisCitation?: string;
  entries?: LedgerEntry[];
  metadata?: Record<string, unknown>;
  timestamp: number;
}

// ── Outlier Detection ─────────────────────────────────────────

export interface OutlierResult {
  entry: LedgerEntry;
  zScore: number;
  side: 'Dr' | 'Cr';
  isOutlier: boolean;
  percentile: number;
}

// ── Entity / Relational Analysis ──────────────────────────────

export interface EntityNode {
  id: string;
  name: string;
  transactionCount: number;
  totalVolume: number;
  riskScore: number;
}

export interface EntityEdge {
  source: string;
  target: string;
  weight: number;
  transactionCount: number;
  volume: number;
}

export interface EntityMatch {
  entity1: string;
  entity2: string;
  similarityScore: number;  // 0–1 Jaro-Winkler
  matchType: 'EXACT' | 'NEAR_DUPLICATE' | 'PHONETIC';
  sharedAmountPatterns: number;
  sharedDatePatterns: number;
  sharedReferencePatterns: number;
  sharedAmountExamples: number[];
  transactionCount1: number;
  transactionCount2: number;
  totalVolume1: number;
  totalVolume2: number;
  riskScore: number;         // 0–100 pair-level reconciliation risk
  patternScore: number;      // 0–100 shared payment-pattern strength
}

// ── Risk Scoring ──────────────────────────────────────────────

export interface RiskFactorBreakdown {
  benford: number;      // 0–100 contribution
  heuristics: number;   // 0–100 contribution
  relational: number;   // 0–100 contribution
}

export interface AnalysisResult {
  benford: BenfordResult;
  fabrication: FabricationResult;
  outliers: OutlierResult[];
  entityMatches: EntityMatch[];
  entityNodes: EntityNode[];
  entityEdges: EntityEdge[];
  riskScore: number;           // 0–100 composite
  riskFactors: RiskFactorBreakdown;
  alerts: Alert[];
  narrative: string;           // Plain English summary
  analysisTimestamp: number;
  processingTimeMs: number;
}

// ── Data Hygiene ──────────────────────────────────────────────

export interface HygieneStats {
  totalRows: number;
  nullCount: number;
  duplicateCount: number;
  droppedRows: number;
  orphanCount: number;       // Entries with no matching counterpart
  balancingEntries: number;  // 'balanc' filtered entries
  varianceAmount: number;
  variancePct: number;
}

// ── ETL Pipeline ──────────────────────────────────────────────

export type PipelineStage = 'P1' | 'P2' | 'P3' | 'P4' | 'P5' | 'P6';

export interface PipelineProgress {
  stage: PipelineStage;
  label: string;
  rowsProcessed: number;
  totalRows: number;
  pct: number;
}

export interface ColumnMapping {
  date: string;
  particulars: string;
  jf: string;
  debitAmount: string;
  creditAmount: string;
}

export interface ETLResult {
  tAccount: TAccountState;
  hygiene: HygieneStats;
  columnMapping: ColumnMapping;
}

// ── Worker Messages ───────────────────────────────────────────

export type WorkerInMessage =
  | { type: 'PARSE_CSV'; payload: { csv: string; columnMapping: ColumnMapping; allowReconciliationOverride?: boolean } }
  | { type: 'RUN_ANALYSIS'; payload: { tAccount: TAccountState } };

export type WorkerOutMessage =
  | { type: 'PROGRESS'; payload: PipelineProgress }
  | { type: 'ETL_COMPLETE'; payload: ETLResult }
  | { type: 'ANALYSIS_COMPLETE'; payload: AnalysisResult }
  | { type: 'ERROR'; payload: { stage: string; message: string; faisCitation?: string } }
  | { type: 'RECONCILIATION_WARNING'; payload: { variance: number; variancePct: number } };

// ── UI State ──────────────────────────────────────────────────

export type ActivePanel =
  | 'READINESS'
  | 'FREQUENCY_PROFILER'
  | 'FABRICATION'
  | 'NEXUS_MAP'
  | 'FUZZY_MATRIX'
  | 'OUTLIER_SCATTER'
  | 'ADVANCED_ANALYTICS';

export type AppPhase = 'IDLE' | 'MAPPING' | 'PROCESSING' | 'READY' | 'ERROR';

// ── Advanced Analytics (PRD v3.0) ─────────────────────────────

export interface BenchmarkStats {
  client_narration_pct: number;
  bench_narration_pct: number;
  narration_delta: number;
  narration_status: 'normal' | 'anomalous';
  client_amount_std: number;
  bench_amount_std: number;
  amount_std_delta: number;
  amount_std_status: 'normal' | 'anomalous';
  client_amount_mean: number;
  bench_amount_mean: number;
  amount_mean_delta: number;
  amount_mean_status: 'normal' | 'anomalous';
  success: boolean;
  error: string | null;
}

export interface MonteCarloResult {
  survival_rate: number;
  starting_balance: number;
  mu_client: number;
  sigma_pool: number;
  p5: number[];
  p50: number[];
  p95: number[];
  months: string[];
  datasets_used: number;
  warning: string | null;
  success: boolean;
  error: string | null;
}

export interface ShapBreakdown {
  amount: number;
  Hour: number;
  DayOfWeek: number;
  Narration_Length: number;
}

export interface AnomalyRecord {
  txnId?: string;
  amount: number;
  transactionTimestamp?: string;
  narration?: string;
  anomaly_score: number;
  shap_explanation: string;
  shap_breakdown: ShapBreakdown;
  [key: string]: unknown;
}

export interface AnomalySummary {
  total_flagged: number;
  top_global_risk_factor: string;
  shap_available: boolean;
  success: boolean;
  error: string | null;
}

export interface AuditMemoResult {
  success: boolean;
  memo: string | null;
  error: string | null;
}

export interface ServerStatus {
  server: boolean;
  ollama: boolean;
  phi3_available: boolean;
  datasets_found: number;
  benchmark_count: number;
  dataset_warning: string | null;
}

export interface AdvancedAnalyticsState {
  status: ServerStatus | null;
  benchmarkStats: BenchmarkStats | null;
  monteCarlo: MonteCarloResult | null;
  anomalyRecords: AnomalyRecord[];
  anomalySummary: AnomalySummary | null;
  auditMemo: AuditMemoResult | null;
  isLoadingAnalysis: boolean;
  isGeneratingMemo: boolean;
  analysisError: string | null;
  hasRun: boolean;
}
