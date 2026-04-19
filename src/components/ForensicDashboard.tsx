// ============================================================
// LedgerSpy — ForensicDashboard (ROOT Component)
// PRD Section 7.3 — Component Hierarchy Root
// ============================================================

import React, { useEffect } from 'react';
import { useLedgerStore } from '@/store/ledger';
import StickyHeader from './StickyHeader';
import DataIngestionZone from './DataIngestionZone';
import MainWorkspace from './MainWorkspace';
import ExplainableRiskSidebar from './ExplainableRiskSidebar';
import SecurityFooter from './SecurityFooter';
import { clearKaleidoscopePayload, syncKaleidoscopePayload } from '@/lib/kaleidoscope';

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
      style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#475569' }}
      onClick={onDismiss}
      aria-label="Dismiss error"
    >
      ✕
    </button>
  </div>
);

const WarningBanner: React.FC<{ message: string; onDismiss: () => void }> = ({ message, onDismiss }) => (
  <div
    className="fixed top-[70px] right-6 z-40 flex flex-col justify-center rounded-xl animate-fade-up shadow-[4px_4px_10px_rgba(245,158,11,0.15)]"
    style={{
      background: 'var(--bg-base)',
      border: '1px solid rgba(245, 158, 11, 0.4)',
      padding: '8px 12px',
      maxWidth: '340px'
    }}
    role="status"
    aria-live="polite"
  >
    <div className="flex items-center justify-between gap-2 mb-1">
      <div className="flex items-center gap-2">
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="var(--color-amber)"
          className="flex-shrink-0"
          aria-hidden="true"
        >
          <path d="M12 2L1 21h22L12 2zm0 3.5L20.5 19h-17L12 5.5zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z" />
        </svg>
        <p className="text-[11px] font-bold tracking-wide uppercase" style={{ color: '#b45309' }}>
          Reconciliation Override
        </p>
      </div>
      <button 
        onClick={onDismiss}
        className="flex-shrink-0 hover:bg-black/5 rounded-[4px] p-0.5 transition-colors cursor-pointer"
        aria-label="Dismiss warning"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#b45309" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
    <p className="text-[10px] leading-relaxed pl-5 tracking-wide" style={{ color: '#475569' }}>
      {message}
    </p>
  </div>
);

const ForensicDashboard: React.FC = () => {
  const [warningDismissed, setWarningDismissed] = React.useState(false);
  const {
    appPhase,
    errorMessage,
    errorStage,
    reconciliationOverride,
    analysisResult,
    tAccount,
    hygieneStats,
    setAppPhase,
    setError,
  } = useLedgerStore();

  const dismissError = () => {
    setAppPhase('IDLE');
    setError('', '');
  };

  React.useEffect(() => {
    setWarningDismissed(false);
  }, [tAccount]);

  const showReconWarning =
    !warningDismissed &&
    reconciliationOverride &&
    !!tAccount &&
    !tAccount.metadata.isReconciled;

  useEffect(() => {
    if (appPhase === 'READY' && analysisResult && tAccount) {
      syncKaleidoscopePayload(analysisResult, tAccount);
      return;
    }
    clearKaleidoscopePayload();
  }, [appPhase, analysisResult, tAccount]);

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
          onDismiss={() => setWarningDismissed(true)}
        />
      )}

      {/* Ingestion Zone */}
      {appPhase !== 'READY' && (
        <div
          className="px-4 py-3"
          style={{ flexShrink: 0 }}
        >
          <DataIngestionZone />
        </div>
      )}

      {/* Main Content Area */}
      <div
        className="flex flex-1 overflow-hidden px-6 pt-6 gap-6 pb-6"
        style={{ minHeight: 0 }}
      >
        {/* Left: Main Workspace */}
        <div
          className="flex-1 card-neu overflow-hidden min-w-0 relative"
          style={{ display: 'flex', flexDirection: 'column' }}
        >
          <MainWorkspace />
        </div>

        {/* Right: Risk Sidebar */}
        <div
          className="flex-shrink-0 relative"
          style={{
            width: '344px',
            overflowY: 'auto',
            marginRight: '-12px', // pull the scrollbar to the edge while keeping padding inside
          }}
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
