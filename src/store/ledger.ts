// ============================================================
// LedgerSpy — Zustand Store
// PRD Section 3.2 — State Management
// ============================================================

import { create } from 'zustand';
import type {
  TAccountState,
  AnalysisResult,
  HygieneStats,
  ColumnMapping,
  PipelineProgress,
  AppPhase,
  ActivePanel,
  Alert,
  AdvancedAnalyticsState,
  ServerStatus,
  BenchmarkStats,
  MonteCarloResult,
  AnomalyRecord,
  AnomalySummary,
  AuditMemoResult,
} from '@/types';

interface LedgerStore {
  // ── Core Data ────────────────────────────────────────────────
  tAccount: TAccountState | null;
  analysisResult: AnalysisResult | null;
  hygieneStats: HygieneStats | null;
  columnMapping: ColumnMapping | null;
  sourceCsv: string | null;
  sourceFilename: string | null;

  // ── UI State ─────────────────────────────────────────────────
  appPhase: AppPhase;
  activePanel: ActivePanel;
  selectedDigitFilter: number | null;
  traceSearchQuery: string;
  pipelineProgress: PipelineProgress | null;
  reconciliationOverride: boolean;

  // ── Error State ──────────────────────────────────────────────
  errorMessage: string | null;
  errorStage: string | null;

  // ── Advanced Analytics (PRD v3.0) ────────────────────────────
  advancedAnalytics: AdvancedAnalyticsState;

  // ── Actions ──────────────────────────────────────────────────
  setColumnMapping: (mapping: ColumnMapping) => void;
  setAppPhase: (phase: AppPhase) => void;
  setActivePanel: (panel: ActivePanel) => void;
  setSelectedDigitFilter: (digit: number | null) => void;
  setTraceSearchQuery: (query: string) => void;
  setPipelineProgress: (progress: PipelineProgress | null) => void;
  setTAccount: (tAccount: TAccountState) => void;
  setHygieneStats: (stats: HygieneStats) => void;
  setAnalysisResult: (result: AnalysisResult) => void;
  setSourceLedger: (csv: string, filename: string) => void;
  setError: (stage: string, message: string) => void;
  setReconciliationOverride: (override: boolean) => void;
  dismissAlert: (alertId: string) => void;
  reset: () => void;

  // Advanced analytics actions
  setAdvancedStatus: (status: ServerStatus | null) => void;
  setAdvancedAnalysisLoading: (loading: boolean) => void;
  setAdvancedAnalysisResult: (
    benchmark: BenchmarkStats,
    monteCarlo: MonteCarloResult,
    records: AnomalyRecord[],
    summary: AnomalySummary,
  ) => void;
  setAdvancedAnalysisError: (error: string) => void;
  setAdvancedMemoLoading: (loading: boolean) => void;
  setAdvancedMemo: (memo: AuditMemoResult) => void;
  resetAdvancedAnalytics: () => void;
}

const initialAdvancedState: AdvancedAnalyticsState = {
  status: null,
  benchmarkStats: null,
  monteCarlo: null,
  anomalyRecords: [],
  anomalySummary: null,
  auditMemo: null,
  isLoadingAnalysis: false,
  isGeneratingMemo: false,
  analysisError: null,
  hasRun: false,
};

const initialState = {
  tAccount: null,
  analysisResult: null,
  hygieneStats: null,
  columnMapping: null,
  sourceCsv: null,
  sourceFilename: null,
  appPhase: 'IDLE' as AppPhase,
  activePanel: 'READINESS' as ActivePanel,
  selectedDigitFilter: null,
  traceSearchQuery: '',
  pipelineProgress: null,
  reconciliationOverride: false,
  errorMessage: null,
  errorStage: null,
  advancedAnalytics: initialAdvancedState,
};

export const useLedgerStore = create<LedgerStore>((set) => ({
  ...initialState,

  setColumnMapping: (mapping) =>
    set({ columnMapping: mapping }),

  setAppPhase: (phase) =>
    set({ appPhase: phase }),

  setActivePanel: (panel) =>
    set({ activePanel: panel }),

  setSelectedDigitFilter: (digit) =>
    set({ selectedDigitFilter: digit }),

  setTraceSearchQuery: (query) =>
    set({ traceSearchQuery: query }),

  setPipelineProgress: (progress) =>
    set({ pipelineProgress: progress }),

  setTAccount: (tAccount) =>
    set({ tAccount }),

  setHygieneStats: (stats) =>
    set({ hygieneStats: stats }),

  setAnalysisResult: (result) =>
    set({ analysisResult: result }),

  setSourceLedger: (csv, filename) =>
    set({ sourceCsv: csv, sourceFilename: filename }),

  setError: (stage, message) =>
    set(
      message
        ? { errorMessage: message, errorStage: stage, appPhase: 'ERROR' }
        : { errorMessage: null, errorStage: null }
    ),

  setReconciliationOverride: (override) =>
    set({ reconciliationOverride: override }),

  dismissAlert: (alertId) =>
    set((state) => {
      if (!state.analysisResult) return state;
      return {
        analysisResult: {
          ...state.analysisResult,
          alerts: state.analysisResult.alerts.filter((a: Alert) => a.id !== alertId),
        },
      };
    }),

  reset: () => set(initialState),

  // ── Advanced analytics ──────────────────────────────────────
  setAdvancedStatus: (status) =>
    set((s) => ({ advancedAnalytics: { ...s.advancedAnalytics, status } })),

  setAdvancedAnalysisLoading: (loading) =>
    set((s) => ({
      advancedAnalytics: {
        ...s.advancedAnalytics,
        isLoadingAnalysis: loading,
        analysisError: loading ? null : s.advancedAnalytics.analysisError,
      },
    })),

  setAdvancedAnalysisResult: (benchmark, monteCarlo, records, summary) =>
    set((s) => ({
      advancedAnalytics: {
        ...s.advancedAnalytics,
        benchmarkStats: benchmark,
        monteCarlo,
        anomalyRecords: records,
        anomalySummary: summary,
        isLoadingAnalysis: false,
        analysisError: null,
        hasRun: true,
      },
    })),

  setAdvancedAnalysisError: (error) =>
    set((s) => ({
      advancedAnalytics: {
        ...s.advancedAnalytics,
        isLoadingAnalysis: false,
        analysisError: error,
      },
    })),

  setAdvancedMemoLoading: (loading) =>
    set((s) => ({
      advancedAnalytics: { ...s.advancedAnalytics, isGeneratingMemo: loading },
    })),

  setAdvancedMemo: (memo) =>
    set((s) => ({
      advancedAnalytics: {
        ...s.advancedAnalytics,
        auditMemo: memo,
        isGeneratingMemo: false,
      },
    })),

  resetAdvancedAnalytics: () =>
    set((s) => ({ advancedAnalytics: { ...initialAdvancedState, status: s.advancedAnalytics.status } })),
}));
