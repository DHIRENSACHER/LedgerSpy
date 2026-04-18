// ============================================================
// LedgerSpy — Advanced Analytics Dashboard (PRD v3.0)
// Phases 1-4 container with sub-navigation and server polling
// ============================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useLedgerStore } from '@/store/ledger';
import type { ServerStatus } from '@/types';
import BenchmarkComparisonPanel from './BenchmarkComparisonPanel';
import MonteCarloChart from './MonteCarloChart';
import AnomalyInsightsPanel from './AnomalyInsightsPanel';
import AuditMemoPanel from './AuditMemoPanel';

const API_BASE = 'http://localhost:8000';

type SubTab = 'benchmark' | 'montecarlo' | 'anomaly' | 'memo';

const SUB_TABS: Array<{ id: SubTab; label: string; phase: string; icon: React.ReactNode }> = [
  {
    id: 'benchmark',
    label: 'Benchmark Analysis',
    phase: 'Phase 1',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
        <line x1="2" y1="20" x2="22" y2="20" />
      </svg>
    ),
  },
  {
    id: 'montecarlo',
    label: 'Monte Carlo Stress Test',
    phase: 'Phase 2',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
  },
  {
    id: 'anomaly',
    label: 'Anomaly Insights',
    phase: 'Phase 3',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
        <line x1="11" y1="8" x2="11" y2="12" />
        <line x1="11" y1="16" x2="11.01" y2="16" />
      </svg>
    ),
  },
  {
    id: 'memo',
    label: 'AI Audit Memo',
    phase: 'Phase 4',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    ),
  },
];

// ── Fetch with manual timeout (more compatible than AbortSignal.timeout) ─────

async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

// ── Server Status Badge ───────────────────────────────────────

const ServerStatusBadge: React.FC<{
  checking: boolean;
  online: boolean;
  onRetry: () => void;
}> = ({ checking, online, onRetry }) => {
  if (checking) {
    return (
      <div className="flex items-center gap-1.5">
        <span
          className="inline-block w-2 h-2 rounded-full"
          style={{ background: '#475569', animation: 'pulse-green 1.2s infinite' }}
          aria-hidden="true"
        />
        <span style={{ fontSize: '0.7rem', color: '#475569', fontWeight: 600 }}>
          Connecting to server…
        </span>
      </div>
    );
  }
  if (online) {
    return (
      <div className="flex items-center gap-1.5">
        <span
          className="inline-block w-2 h-2 rounded-full"
          style={{ background: 'var(--color-green)', animation: 'pulse-green 2s infinite' }}
          aria-hidden="true"
        />
        <span style={{ fontSize: '0.7rem', color: '#16a34a', fontWeight: 600 }}>
          Analytics Server Online
        </span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <span
        className="inline-block w-2 h-2 rounded-full"
        style={{ background: 'var(--color-crimson)' }}
        aria-hidden="true"
      />
      <span style={{ fontSize: '0.7rem', color: 'var(--color-crimson)', fontWeight: 600 }}>
        Server Offline
      </span>
      <button
        onClick={onRetry}
        className="btn-neu"
        style={{ fontSize: '0.65rem', padding: '2px 8px' }}
        aria-label="Retry server connection"
      >
        Retry
      </button>
    </div>
  );
};

// ── Spinner ───────────────────────────────────────────────────

const Spinner: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg
    style={{ animation: 'aa-spin 1s linear infinite' }}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <path d="M21 12a9 9 0 1 1-6.219-8.56" />
  </svg>
);

// ── File Upload Zone ──────────────────────────────────────────

const FileUploadZone: React.FC<{
  onFile: (csv: string, filename: string) => void;
  isLoading: boolean;
}> = ({ onFile, isLoading }) => {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const readFile = useCallback(
    (file: File) => {
      if (!file.name.toLowerCase().endsWith('.csv')) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        const text = e.target?.result;
        if (typeof text === 'string') onFile(text, file.name);
      };
      reader.onerror = () => console.error('FileReader error');
      reader.readAsText(file, 'utf-8');
    },
    [onFile],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) readFile(file);
    },
    [readFile],
  );

  return (
    <div
      className="neu-inset rounded-xl p-6 flex flex-col items-center justify-center gap-3 transition-all"
      style={{
        minHeight: 160,
        border: dragging ? '2px dashed var(--color-teal)' : '2px dashed transparent',
        cursor: isLoading ? 'not-allowed' : 'pointer',
        opacity: isLoading ? 0.65 : 1,
        pointerEvents: isLoading ? 'none' : 'auto',
      }}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      onClick={() => !isLoading && inputRef.current?.click()}
      role="button"
      aria-label="Upload bank statement CSV for analysis"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) readFile(file);
          e.target.value = ''; // allow re-uploading same file
        }}
      />

      {isLoading ? (
        <>
          <span style={{ color: 'var(--color-teal)' }}>
            <Spinner size={28} />
          </span>
          <p className="text-sm font-semibold" style={{ color: 'var(--color-teal)' }}>
            Running ML pipeline…
          </p>
          <p className="text-xs" style={{ color: '#64748b' }}>
            Isolation Forest · Monte Carlo · SHAP — this may take 15–30 seconds
          </p>
        </>
      ) : (
        <>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--color-teal)" strokeWidth="1.5" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          <div className="text-center">
            <p className="text-sm font-semibold" style={{ color: 'var(--color-slate)' }}>
              Drop bank statement CSV here, or click to browse
            </p>
            <p className="text-xs mt-1" style={{ color: '#64748b' }}>
              Required columns: <span className="mono-data" style={{ fontSize: '0.7rem' }}>mode · amount · currentBalance · transactionTimestamp · Debit · Credit</span>
            </p>
          </div>
          <button
            className="btn-neu text-xs px-4 py-2"
            onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
            aria-label="Browse for CSV file"
          >
            Browse File
          </button>
        </>
      )}
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────

const AdvancedAnalyticsDashboard: React.FC = () => {
  const {
    advancedAnalytics,
    setAdvancedStatus,
    setAdvancedAnalysisLoading,
    setAdvancedAnalysisResult,
    setAdvancedAnalysisError,
  } = useLedgerStore();

  const [subTab, setSubTab] = useState<SubTab>('benchmark');
  const [serverChecking, setServerChecking] = useState(true);
  const [filename, setFilename] = useState<string | null>(null);
  const reUploadRef = useRef<HTMLInputElement>(null);

  const checkServerStatus = useCallback(async () => {
    setServerChecking(true);
    try {
      const r = await fetchWithTimeout(`${API_BASE}/api/status`, {}, 5000);
      if (r.ok) {
        const data = await r.json() as Partial<ServerStatus>;
        setAdvancedStatus({
          server: Boolean(data.server),
          ollama: Boolean(data.ollama),
          phi3_available: Boolean(data.phi3_available),
          datasets_found: Number(data.datasets_found) || 0,
          benchmark_count: Number(data.benchmark_count) || 0,
          dataset_warning: data.dataset_warning ?? null,
        });
      } else {
        setAdvancedStatus(null);
      }
    } catch {
      setAdvancedStatus(null);
    } finally {
      setServerChecking(false);
    }
  }, [setAdvancedStatus]);

  // Check server on mount
  useEffect(() => {
    void checkServerStatus();
  }, [checkServerStatus]);

  const handleFileUpload = useCallback(
    async (csv: string, fname: string) => {
      setFilename(fname);
      setAdvancedAnalysisLoading(true);
      setSubTab('benchmark');

      try {
        const response = await fetchWithTimeout(
          `${API_BASE}/api/advanced-analyze`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ client_csv: csv }),
          },
          180_000, // 3 minutes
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
          benchmark: Parameters<typeof setAdvancedAnalysisResult>[0];
          monte_carlo: Parameters<typeof setAdvancedAnalysisResult>[1];
          anomaly: {
            records: Parameters<typeof setAdvancedAnalysisResult>[2];
            summary: Parameters<typeof setAdvancedAnalysisResult>[3];
          };
        };

        setAdvancedAnalysisResult(
          data.benchmark,
          data.monte_carlo,
          data.anomaly.records,
          data.anomaly.summary,
        );

        // Also refresh server status (updates ollama/phi3 info for memo panel)
        void checkServerStatus();
      } catch (err: unknown) {
        let message = 'Unknown error';
        if (err instanceof Error) {
          message = err.name === 'AbortError'
            ? 'Request timed out. The ML pipeline may need more time — try again.'
            : err.message;
        }
        if (message.toLowerCase().includes('failed to fetch') || message.toLowerCase().includes('networkerror')) {
          message = 'Cannot reach the analytics server. Ensure python server.py is running.';
        }
        setAdvancedAnalysisError(message);
      }
    },
    [setAdvancedAnalysisLoading, setAdvancedAnalysisResult, setAdvancedAnalysisError, checkServerStatus],
  );

  const handleReUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result;
      if (typeof text === 'string') void handleFileUpload(text, file.name);
    };
    reader.readAsText(file, 'utf-8');
  }, [handleFileUpload]);

  const { isLoadingAnalysis, analysisError, hasRun } = advancedAnalytics;
  const serverOnline = advancedAnalytics.status?.server === true;

  return (
    <>
      {/* Inject spin keyframe (fallback for non-Tailwind envs) */}
      <style>{`@keyframes aa-spin { to { transform: rotate(360deg); } }`}</style>

      <div className="flex flex-col gap-4 animate-fade-up">
        {/* ── Header ── */}
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2
              className="heading-serif font-bold"
              style={{ fontSize: '1.1rem', color: 'var(--color-slate)' }}
            >
              Advanced Analytics
            </h2>
            <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
              ML-powered forensic insights — Isolation Forest · Monte Carlo · SHAP · Ollama LLM
            </p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            {filename && hasRun && (
              <span className="pill pill-slate" style={{ fontSize: '0.68rem', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {filename}
              </span>
            )}
            <ServerStatusBadge
              checking={serverChecking}
              online={serverOnline}
              onRetry={() => void checkServerStatus()}
            />
          </div>
        </div>

        {/* ── Dataset warning ── */}
        {advancedAnalytics.status?.dataset_warning && (
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs"
            style={{
              background: 'rgba(245,158,11,0.08)',
              border: '1px solid rgba(245,158,11,0.25)',
              color: '#b45309',
            }}
            role="status"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="var(--color-amber)" aria-hidden="true">
              <path d="M12 2L1 21h22L12 2zm0 3.5L20.5 19h-17L12 5.5zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z" />
            </svg>
            {advancedAnalytics.status.dataset_warning}
          </div>
        )}

        {/* ── Error banner ── */}
        {analysisError && (
          <div
            className="flex items-start gap-2 px-4 py-3 rounded-xl text-xs"
            style={{
              background: 'rgba(220,38,38,0.08)',
              border: '1px solid rgba(220,38,38,0.25)',
              color: 'var(--color-crimson)',
            }}
            role="alert"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="flex-shrink-0 mt-0.5" aria-hidden="true">
              <path d="M12 2L1 21h22L12 2zm0 3.5L20.5 19h-17L12 5.5zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z" />
            </svg>
            <div>
              <p className="font-bold">Analysis Error</p>
              <p className="mt-0.5">{analysisError}</p>
            </div>
          </div>
        )}

        {/* ── Upload area ── */}
        {!hasRun ? (
          <FileUploadZone onFile={handleFileUpload} isLoading={isLoadingAnalysis} />
        ) : (
          <div
            className="flex items-center justify-between px-4 py-2.5 rounded-xl"
            style={{ background: 'rgba(20,184,166,0.05)', border: '1px solid rgba(20,184,166,0.2)' }}
          >
            <div className="flex items-center gap-2">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--color-teal)" strokeWidth="2" aria-hidden="true">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span className="text-xs font-medium" style={{ color: 'var(--color-teal)' }}>
                Analysis complete
              </span>
              <span className="text-xs" style={{ color: '#64748b' }}>
                — upload a new file to re-run all phases
              </span>
            </div>
            <div>
              <button
                className="btn-neu text-xs px-3 py-1.5 flex items-center gap-1.5"
                onClick={() => reUploadRef.current?.click()}
                disabled={isLoadingAnalysis}
                aria-label="Upload a new CSV file"
              >
                {isLoadingAnalysis ? <><Spinner /><span>Running…</span></> : 'Upload New CSV'}
              </button>
              <input
                ref={reUploadRef}
                type="file"
                accept=".csv,text/csv"
                style={{ display: 'none' }}
                onChange={handleReUpload}
              />
            </div>
          </div>
        )}

        {/* ── Sub-tab navigation ── */}
        {hasRun && (
          <>
            <nav
              className="flex gap-2 overflow-x-auto px-4 py-3"
              role="tablist"
              aria-label="Advanced analytics phases"
              style={{ flexShrink: 0, margin: '0 -8px' }}
            >
              {SUB_TABS.map((tab) => {
                const isActive = subTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={`aa-panel-${tab.id}`}
                    id={`aa-tab-${tab.id}`}
                    onClick={() => setSubTab(tab.id)}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap rounded-lg transition-all"
                    style={{
                      background: isActive ? 'var(--bg-base)' : 'transparent',
                      color: isActive ? 'var(--color-teal)' : '#64748b',
                      boxShadow: isActive
                        ? '4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light)'
                        : 'none',
                      border: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    <span style={{ color: isActive ? 'var(--color-teal)' : '#475569' }}>
                      {tab.icon}
                    </span>
                    <span
                      className="flex items-center justify-center rounded-full font-bold uppercase tracking-wider"
                      style={{
                        fontSize: '0.6rem',
                        padding: '2px 8px',
                        background: isActive ? 'rgba(20,184,166,0.15)' : 'rgba(30,41,59,0.06)',
                        color: isActive ? 'var(--color-teal)' : '#475569',
                        border: isActive ? '1px solid rgba(20,184,166,0.4)' : '1px solid transparent',
                        lineHeight: 1,
                      }}
                    >
                      {tab.phase}
                    </span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            <div
              style={{
                height: '1px',
                background: 'linear-gradient(to right, transparent, var(--shadow-dark), transparent)',
                flexShrink: 0,
              }}
              aria-hidden="true"
            />

            <div
              id={`aa-panel-${subTab}`}
              role="tabpanel"
              aria-labelledby={`aa-tab-${subTab}`}
              className="panel-enter"
            >
              {subTab === 'benchmark' && <BenchmarkComparisonPanel />}
              {subTab === 'montecarlo' && <MonteCarloChart />}
              {subTab === 'anomaly' && <AnomalyInsightsPanel />}
              {subTab === 'memo' && <AuditMemoPanel />}
            </div>
          </>
        )}

        {/* ── Empty state ── */}
        {!hasRun && !isLoadingAnalysis && (
          <div className="neu-raised-sm rounded-xl p-6 text-center">
            <p className="text-sm font-semibold" style={{ color: 'var(--color-slate)' }}>
              {serverOnline
                ? 'Drop a bank statement CSV above to run all 4 analysis phases'
                : 'Start the analytics server, then upload a CSV'}
            </p>
            <div className="flex items-center justify-center gap-4 mt-3 flex-wrap">
              {(['Phase 1 · Benchmark', 'Phase 2 · Monte Carlo', 'Phase 3 · SHAP Anomaly', 'Phase 4 · AI Memo'] as const).map((label) => (
                <span key={label} className="pill pill-slate" style={{ fontSize: '0.68rem' }}>
                  {label}
                </span>
              ))}
            </div>
            {!serverOnline && !serverChecking && (
              <p className="text-xs mt-3 mono-data" style={{ color: '#475569' }}>
                python server.py
              </p>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default AdvancedAnalyticsDashboard;
