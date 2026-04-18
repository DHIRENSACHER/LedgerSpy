// ============================================================
// LedgerSpy — ForensicDashboard (ROOT Component)
// PRD Section 7.3 — Component Hierarchy Root
// ============================================================

import React from 'react';
import { useLedgerStore } from '@/store/ledger';
import StickyHeader from './StickyHeader';
import DataIngestionZone from './DataIngestionZone';
import MainWorkspace from './MainWorkspace';
import ExplainableRiskSidebar from './ExplainableRiskSidebar';
import SecurityFooter from './SecurityFooter';

const ErrorBanner: React.FC<{ message: string; stage: string; onDismiss: () => void }> = ({
  message,
  stage,
  onDismiss,
}) => (
  <div
    className="flex items-start gap-3 mx-4 my-2 p-4 rounded-xl animate-fade-up"
    style={{
      background: 'rgba(220, 38, 38, 0.08)',
      border: '1px solid rgba(220, 38, 38, 0.25)',
    }}
    role="alert"
    aria-live="assertive"
  >
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="var(--color-crimson)"
      className="flex-shrink-0 mt-0.5"
      aria-hidden="true"
    >
      <path d="M12 2L1 21h22L12 2zm0 3.5L20.5 19h-17L12 5.5zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z" />
    </svg>
    <div className="flex-1 min-w-0">
      <p className="text-sm font-bold" style={{ color: 'var(--color-crimson)' }}>
        Pipeline Error — Stage {stage}
      </p>
      <p className="text-xs mt-1" style={{ color: '#475569' }}>
        {message}
      </p>
    </div>
    <button
      className="flex-shrink-0"
      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
      onClick={onDismiss}
      aria-label="Dismiss error"
    >
      ✕
    </button>
  </div>
);

const WarningBanner: React.FC<{ message: string }> = ({ message }) => (
  <div
    className="flex items-start gap-3 mx-4 my-2 p-4 rounded-xl animate-fade-up"
    style={{
      background: 'rgba(245, 158, 11, 0.08)',
      border: '1px solid rgba(245, 158, 11, 0.25)',
    }}
    role="status"
    aria-live="polite"
  >
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="var(--color-amber)"
      className="flex-shrink-0 mt-0.5"
      aria-hidden="true"
    >
      <path d="M12 2L1 21h22L12 2zm0 3.5L20.5 19h-17L12 5.5zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z" />
    </svg>
    <div className="min-w-0">
      <p className="text-sm font-bold" style={{ color: '#b45309' }}>
        Reconciliation Override Active
      </p>
      <p className="text-xs mt-1" style={{ color: '#475569' }}>
        {message}
      </p>
    </div>
  </div>
);

const ForensicDashboard: React.FC = () => {
  const {
    appPhase,
    errorMessage,
    errorStage,
    reconciliationOverride,
    tAccount,
    hygieneStats,
    setAppPhase,
    setError,
  } = useLedgerStore();

  const dismissError = () => {
    setAppPhase('IDLE');
    setError('', '');
  };

  const showReconWarning =
    reconciliationOverride &&
    !!tAccount &&
    !tAccount.metadata.isReconciled;

  return (
    <div
      className="flex flex-col h-screen overflow-hidden"
      style={{ background: 'var(--bg-base)' }}
      role="application"
      aria-label="LedgerSpy Forensic Audit Intelligence Platform"
    >
      {/* Sticky Header */}
      <StickyHeader />

      {/* Error Banner */}
      {appPhase === 'ERROR' && errorMessage && (
        <ErrorBanner
          message={errorMessage}
          stage={errorStage ?? 'UNKNOWN'}
          onDismiss={dismissError}
        />
      )}

      {showReconWarning && (
        <WarningBanner
          message={`Analysis proceeded with an unreconciled ledger. Variance: ₹${tAccount.metadata.variance.toFixed(2)}${hygieneStats ? ` (${hygieneStats.variancePct.toFixed(4)}%)` : ''}. Treat all findings as override-stamped.`}
        />
      )}

      {/* Ingestion Zone */}
      <div
        className="px-4 py-3"
        style={{ flexShrink: 0 }}
      >
        <DataIngestionZone />
      </div>

      {/* Main Content Area */}
      <div
        className="flex flex-1 overflow-hidden px-4 gap-4 pb-2"
        style={{ minHeight: 0 }}
      >
        {/* Left: Main Workspace */}
        <div
          className="flex-1 card-neu overflow-hidden min-w-0"
          style={{ display: 'flex', flexDirection: 'column' }}
        >
          <MainWorkspace />
        </div>

        {/* Right: Risk Sidebar */}
        <div
          className="overflow-y-auto"
          style={{ flexShrink: 0 }}
        >
          <ExplainableRiskSidebar />
        </div>
      </div>

      {/* Security Footer */}
      <SecurityFooter />
    </div>
  );
};

export default ForensicDashboard;
