// ============================================================
// LedgerSpy — Phase 4: AI Audit Memo Panel
// Ollama phi3:latest local LLM integration
// ============================================================

import React, { useCallback } from 'react';
import { useLedgerStore } from '@/store/ledger';
import { ADVANCED_ANALYTICS_API_BASE } from '@/lib/api';

const API_BASE = ADVANCED_ANALYTICS_API_BASE;

async function fetchWithTimeout(url: string, options: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const tid = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(tid);
  }
}

// ── Ollama Status Indicator ───────────────────────────────────

const OllamaStatus: React.FC<{
  online: boolean;
  phi3: boolean;
}> = ({ online, phi3 }) => {
  if (!online) {
    return (
      <div
        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs"
        style={{
          background: 'rgba(220,38,38,0.08)',
          border: '1px solid rgba(220,38,38,0.25)',
          color: 'var(--color-crimson)',
        }}
      >
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-crimson)', display: 'inline-block' }} />
        <span>
          <strong>Ollama offline</strong> — Start with:{' '}
          <code
            className="mono-data"
            style={{
              background: 'rgba(220,38,38,0.12)',
              padding: '1px 5px',
              borderRadius: 4,
              fontSize: '0.7rem',
            }}
          >
            ollama serve
          </code>
        </span>
      </div>
    );
  }

  if (!phi3) {
    return (
      <div
        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs"
        style={{
          background: 'rgba(245,158,11,0.08)',
          border: '1px solid rgba(245,158,11,0.25)',
          color: '#b45309',
        }}
      >
        <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--color-amber)', display: 'inline-block' }} />
        <span>
          Ollama online but <strong>phi3:latest</strong> not found — Pull with:{' '}
          <code
            className="mono-data"
            style={{
              background: 'rgba(245,158,11,0.12)',
              padding: '1px 5px',
              borderRadius: 4,
              fontSize: '0.7rem',
            }}
          >
            ollama pull phi3
          </code>
        </span>
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs"
      style={{
        background: 'rgba(34,197,94,0.08)',
        border: '1px solid rgba(34,197,94,0.25)',
        color: '#16a34a',
      }}
    >
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: 'var(--color-green)',
          display: 'inline-block',
          animation: 'pulse-green 2s infinite',
        }}
      />
      <span>
        <strong>Ollama online</strong> — phi3:latest available · Air-gapped · localhost:11434
      </span>
    </div>
  );
};

// ── Download Helper ───────────────────────────────────────────

const downloadMemo = (text: string) => {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ledgerspy_audit_memo_${new Date().toISOString().slice(0, 10)}.txt`;
  a.click();
  URL.revokeObjectURL(url);
};

// ── Loading Animation ─────────────────────────────────────────

const SpinnerIcon: React.FC = () => (
  <svg
    className="animate-spin"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <line x1="12" y1="2" x2="12" y2="6" />
    <line x1="12" y1="18" x2="12" y2="22" />
    <line x1="4.93" y1="4.93" x2="7.76" y2="7.76" />
    <line x1="16.24" y1="16.24" x2="19.07" y2="19.07" />
    <line x1="2" y1="12" x2="6" y2="12" />
    <line x1="18" y1="12" x2="22" y2="12" />
    <line x1="4.93" y1="19.07" x2="7.76" y2="16.24" />
    <line x1="16.24" y1="7.76" x2="19.07" y2="4.93" />
  </svg>
);

// ── Main Component ────────────────────────────────────────────

const AuditMemoPanel: React.FC = () => {
  const {
    advancedAnalytics,
    setAdvancedMemoLoading,
    setAdvancedMemo,
  } = useLedgerStore();

  const {
    status,
    benchmarkStats,
    monteCarlo,
    anomalySummary,
    anomalyRecords,
    auditMemo,
    isGeneratingMemo,
  } = advancedAnalytics;

  const canGenerate =
    Boolean(status?.ollama) &&
    Boolean(benchmarkStats?.success) &&
    Boolean(monteCarlo?.success) &&
    !isGeneratingMemo;

  const handleGenerate = useCallback(async () => {
    if (!benchmarkStats || !monteCarlo || !anomalySummary) return;
    setAdvancedMemoLoading(true);

    const topFactors = anomalyRecords
      .slice(0, 3)
      .map((r) => r.shap_explanation);

    try {
      const response = await fetchWithTimeout(
        `${API_BASE}/api/generate-memo`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            survival_rate: monteCarlo.survival_rate,
            anomaly_count: anomalySummary.total_flagged,
            top_factors: topFactors,
            benchmark_stats: benchmarkStats,
            datasets_used: monteCarlo.datasets_used,
          }),
        },
        200_000, // 3+ minutes for LLM generation
      );

      if (!response.ok) {
        let detail = `Server error ${response.status}`;
        try {
          const errBody = await response.json() as { detail?: string };
          if (errBody.detail) detail = errBody.detail;
        } catch { /* ignore */ }
        throw new Error(detail);
      }

      const data = await response.json() as {
        success: boolean;
        memo: string | null;
        error: string | null;
      };
      setAdvancedMemo(data);
    } catch (err: unknown) {
      let message = 'Unknown error';
      if (err instanceof Error) {
        message = err.name === 'AbortError'
          ? 'Request timed out. Ollama may still be generating — try again with a shorter prompt.'
          : err.message;
      }
      if (message.toLowerCase().includes('failed to fetch') || message.toLowerCase().includes('networkerror')) {
        message = 'Cannot reach analytics server. Ensure python server.py is running.';
      }
      setAdvancedMemo({ success: false, memo: null, error: message });
    }
  }, [
    benchmarkStats, monteCarlo, anomalySummary, anomalyRecords,
    setAdvancedMemoLoading, setAdvancedMemo,
  ]);

  const hasPriorResults = Boolean(benchmarkStats) && Boolean(monteCarlo);

  return (
    <div className="flex flex-col gap-4 animate-fade-up">
      {/* Ollama status */}
      <OllamaStatus
        online={Boolean(status?.ollama)}
        phi3={Boolean(status?.phi3_available)}
      />

      {/* Context panel */}
      {hasPriorResults && (
        <div
          className="rounded-xl px-4 py-3"
          style={{ background: 'rgba(30,41,59,0.04)', border: '1px solid rgba(30,41,59,0.08)' }}
        >
          <p className="text-xs font-bold mb-2" style={{ color: '#475569', letterSpacing: '0.05em' }}>
            MEMO CONTEXT SUMMARY
          </p>
          <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(2,1fr)', fontSize: '0.8rem' }}>
            <span style={{ color: '#64748b' }}>Survival Rate:</span>
            <span className="font-semibold" style={{ color: 'var(--color-slate)' }}>
              {monteCarlo?.survival_rate.toFixed(1)}%
            </span>
            <span style={{ color: '#64748b' }}>Anomalies Flagged:</span>
            <span className="font-semibold" style={{ color: 'var(--color-slate)' }}>
              {anomalySummary?.total_flagged ?? 0}
            </span>
            <span style={{ color: '#64748b' }}>Narration Compliance:</span>
            <span
              className="font-semibold"
              style={{
                color: benchmarkStats?.narration_status === 'anomalous'
                  ? 'var(--color-crimson)'
                  : 'var(--color-green)',
              }}
            >
              {benchmarkStats?.narration_status?.toUpperCase() ?? '—'}
            </span>
            <span style={{ color: '#64748b' }}>Volatility Status:</span>
            <span
              className="font-semibold"
              style={{
                color: benchmarkStats?.amount_std_status === 'anomalous'
                  ? 'var(--color-crimson)'
                  : 'var(--color-green)',
              }}
            >
              {benchmarkStats?.amount_std_status?.toUpperCase() ?? '—'}
            </span>
          </div>
        </div>
      )}

      {/* Generate button */}
      <div className="flex items-center gap-3">
        <button
          className={`btn-neu ${canGenerate ? 'btn-teal' : ''} flex items-center gap-2`}
          onClick={() => void handleGenerate()}
          disabled={!canGenerate}
          aria-label="Generate formal audit memo using local Ollama LLM"
        >
          {isGeneratingMemo ? (
            <>
              <SpinnerIcon />
              <span>Generating Memo… (phi3:latest)</span>
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
              Generate Audit Memo
            </>
          )}
        </button>
        {!hasPriorResults && (
          <p className="text-xs" style={{ color: '#475569' }}>
            Upload a CSV and complete Phases 1–3 first
          </p>
        )}
        {hasPriorResults && !status?.ollama && (
          <p className="text-xs" style={{ color: '#475569' }}>
            Start Ollama to enable memo generation
          </p>
        )}
      </div>

      {/* Loading state */}
      {isGeneratingMemo && (
        <div
          className="rounded-xl px-5 py-6 flex flex-col items-center gap-3"
          style={{ background: 'rgba(20,184,166,0.05)', border: '1px solid rgba(20,184,166,0.2)' }}
        >
          <SpinnerIcon />
          <p className="text-sm font-semibold" style={{ color: 'var(--color-teal)' }}>
            phi3:latest is composing your audit memo…
          </p>
          <p className="text-xs" style={{ color: '#64748b' }}>
            Running locally at localhost:11434 · Air-gapped · Timeout: 3 minutes
          </p>
        </div>
      )}

      {/* Error */}
      {auditMemo?.success === false && auditMemo.error && !isGeneratingMemo && (
        <div
          className="rounded-xl px-4 py-3 text-sm"
          style={{
            background: 'rgba(220,38,38,0.08)',
            border: '1px solid rgba(220,38,38,0.25)',
            color: 'var(--color-crimson)',
          }}
        >
          <strong>Error:</strong> {auditMemo.error}
        </div>
      )}

      {/* Generated memo */}
      {auditMemo?.success && auditMemo.memo && !isGeneratingMemo && (
        <div className="flex flex-col gap-3">
          {/* Download bar */}
          <div className="flex items-center justify-between">
            <p
              className="text-xs font-bold"
              style={{ color: 'var(--color-slate)', letterSpacing: '0.05em' }}
            >
              FORMAL AUDIT MEMO — LEDGERSPY AI (phi3:latest)
            </p>
            <button
              className="btn-neu text-xs px-3 py-1.5 flex items-center gap-1.5"
              onClick={() => downloadMemo(auditMemo.memo!)}
              aria-label="Download audit memo as text file"
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Download .txt
            </button>
          </div>

          {/* Memo text */}
          <div
            className="rounded-xl p-4"
            style={{
              background: 'var(--bg-base)',
              boxShadow: 'inset 3px 3px 6px var(--shadow-dark), inset -3px -3px 6px var(--shadow-light)',
              maxHeight: 480,
              overflowY: 'auto',
            }}
          >
            <pre
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.78rem',
                color: 'var(--color-slate)',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                lineHeight: 1.7,
              }}
            >
              {auditMemo.memo}
            </pre>
          </div>

          {/* Disclaimer */}
          <p className="text-xs" style={{ color: '#475569' }}>
            Generated by phi3:latest on localhost:11434 · Air-gapped · Not a substitute for professional audit judgment · FAIS 410 compliant context provided
          </p>
        </div>
      )}
    </div>
  );
};

export default AuditMemoPanel;
