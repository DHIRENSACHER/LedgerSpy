// ============================================================
// LedgerSpy — ExplainableRiskSidebar Component
// PRD Section 8.6 — Fixed right panel, composite risk score
// ============================================================

import React, { useEffect, useState } from 'react';
import { useLedgerStore } from '@/store/ledger';
import { downloadReport } from '@/lib/report';
import { ADVANCED_ANALYTICS_API_BASE } from '@/lib/api';
// RiskFactorBreakdown used via analysisResult.riskFactors

const API_BASE = ADVANCED_ANALYTICS_API_BASE;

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

// ── Circular Risk Gauge ───────────────────────────────────────

interface CircularGaugeProps {
  score: number;
  size?: number;
  bgSize?: number;
}

const CircularGauge: React.FC<CircularGaugeProps> = ({ score, size = 100, bgSize }) => {
  const outerSize = bgSize || size + 40;
  const radius = (size - 28) / 2;
  const circumference = 2 * Math.PI * radius;
  const activeLength = Math.max(0.1, score / 100) * circumference;

  const color =
    score >= 71 ? '#dc2626' : score >= 41 ? '#f59e0b' : score > 0 ? '#14b8a6' : '#22c55e';

  const label =
    score >= 71 ? 'HIGH RISK' : score >= 41 ? 'ELEVATED' : score > 0 ? 'LOW-MOD' : 'CLEAN';

  return (
    <div
      className="relative flex items-center justify-center neu-inset rounded-full shadow-[inset_4px_4px_10px_rgba(0,0,0,0.06),_inset_-4px_-4px_10px_rgba(255,255,255,1)]"
      style={{ width: outerSize, height: outerSize, background: 'var(--bg-base)' }}
      role="img"
      aria-label={`Risk Score: ${score}/100 — ${label}`}
    >
      <div 
        className="absolute flex items-center justify-center rounded-full neu-raised shadow-[8px_8px_16px_var(--shadow-dark),_-8px_-8px_16px_var(--shadow-light)]" 
        style={{ width: size, height: size }} 
      >
        <svg width={size} height={size} aria-hidden="true" className="absolute z-10 w-full h-full rotate-[-90deg]">
          {/* Background track */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(195, 200, 207, 0.4)"
            strokeWidth="10"
            style={{ filter: 'drop-shadow(inset 1px 1px 2px rgba(0,0,0,0.1))' }}
          />
          {/* Score arc */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth="10"
            strokeDasharray={circumference}
            strokeDashoffset={circumference - activeLength}
            strokeLinecap="round"
            style={{ 
              transition: 'stroke-dashoffset 1.2s cubic-bezier(0.34, 1.56, 0.64, 1), stroke 0.4s ease',
              filter: `drop-shadow(2px 4px 6px ${color}66)`
            }}
          />
        </svg>

        {/* Score text inner ring */}
        <div className="absolute text-center z-20 flex flex-col items-center justify-center rounded-full neu-inset-sm" style={{ width: size - 36, height: size - 36, background: 'var(--bg-base)'}}>
          <p
            className="font-bold leading-none tracking-tighter"
            style={{
              fontSize: '2.5rem',
              color: 'var(--color-slate)',
              fontFamily: 'var(--font-heading)',
              textShadow: `0 2px 4px rgba(0,0,0,0.1)`
            }}
            aria-hidden="true"
          >
            {score}
          </p>
          <p className="text-[11px] font-black mt-1 uppercase" style={{ color: color, letterSpacing: '0.1em' }} aria-hidden="true">
            {label}
          </p>
        </div>
      </div>
    </div>
  );
};

// ── Factor Bar ────────────────────────────────────────────────

interface FactorBarProps {
  label: string;
  value: number;
  color: string;
  weight: string;
}

const FactorBar: React.FC<FactorBarProps> = ({ label, value, color, weight }) => (
  <div>
    <div className="flex items-center justify-between mb-1">
      <span className="text-xs font-semibold" style={{ color: '#64748b' }}>
        {label}
      </span>
      <div className="flex items-center gap-2">
        <span className="text-xs" style={{ color: '#475569' }}>({weight})</span>
        <span
          className="font-mono text-xs font-bold"
          style={{ color, fontFamily: 'Courier New, monospace' }}
          aria-label={`${label}: ${value}`}
        >
          {value}
        </span>
      </div>
    </div>
    <div
      className="neu-inset"
      style={{
        height: '8px',
        borderRadius: '999px',
        overflow: 'hidden',
      }}
      role="presentation"
    >
      <div
        className="h-full relative"
        style={{
          width: `${Math.min(value, 100)}%`,
          background: `linear-gradient(90deg, ${color}, ${color}dd)`,
          borderTopRightRadius: '99px',
          borderBottomRightRadius: '99px',
          transition: 'width 1s ease',
          boxShadow: `2px 0 6px ${color}88`,
        }}
        role="meter"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
      />
    </div>
  </div>
);

// ── Alert Item ────────────────────────────────────────────────

interface AlertItemProps {
  rule: string;
  severity: string;
  message: string;
  faisCitation?: string;
  onDismiss: () => void;
}

const AlertItem: React.FC<AlertItemProps> = ({
  rule,
  severity,
  message,
  faisCitation,
  onDismiss,
}) => {
  const color =
    severity === 'CRITICAL' ? '#dc2626' : severity === 'HIGH' ? '#f59e0b' : '#64748b';

  return (
    <div
      className="p-2.5 rounded-lg relative animate-fade-up"
      style={{
        background: `${color}10`,
        border: `1px solid ${color}25`,
        marginBottom: '6px',
      }}
      role="alert"
    >
      <div className="flex items-start justify-between gap-1">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1">
            <span
              className="text-xs font-bold"
              style={{ color, letterSpacing: '0.06em' }}
            >
              {severity}
            </span>
            <span
              className="text-xs px-1.5 py-0.5 rounded"
              style={{
                background: `${color}15`,
                color,
                fontSize: '0.65rem',
                fontWeight: 700,
              }}
            >
              {rule}
            </span>
          </div>
          <p className="text-xs leading-snug" style={{ color: 'var(--color-slate)' }}>
            {message.substring(0, 120)}{message.length > 120 ? '…' : ''}
          </p>
          {faisCitation && (
            <p
              className="text-xs mt-1"
              style={{ color: '#475569', fontStyle: 'italic' }}
            >
              {faisCitation.substring(0, 80)}{faisCitation.length > 80 ? '…' : ''}
            </p>
          )}
        </div>
        <button
          className="flex-shrink-0 text-xs"
          style={{
            background: 'none',
            border: 'none',
            color: '#475569',
            cursor: 'pointer',
            padding: '2px',
            lineHeight: 1,
          }}
          onClick={onDismiss}
          aria-label={`Dismiss ${severity} alert: ${rule}`}
        >
          ✕
        </button>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: '3px',
          background: color,
          borderRadius: '4px 0 0 4px',
        }}
        aria-hidden="true"
      />
    </div>
  );
};

// ── Main Sidebar ──────────────────────────────────────────────

const ExplainableRiskSidebar: React.FC = () => {
  const {
    analysisResult,
    tAccount,
    hygieneStats,
    appPhase,
    dismissAlert,
  } = useLedgerStore();

  const riskScore = analysisResult?.riskScore ?? 0;
  const factors = analysisResult?.riskFactors;
  const alerts = analysisResult?.alerts ?? [];
  const narrative = analysisResult?.narrative ?? '';
  const [aiConclusion, setAiConclusion] = useState<string>('');
  const [isGeneratingConclusion, setIsGeneratingConclusion] = useState(false);
  const [aiConclusionError, setAiConclusionError] = useState<string>('');

  const factorBars = factors
    ? ([
        { label: 'Benford Analysis', value: factors.benford, color: '#14b8a6', weight: '40%' },
        { label: 'Heuristics', value: factors.heuristics, color: '#f59e0b', weight: '30%' },
        { label: 'Relational', value: factors.relational, color: '#dc2626', weight: '30%' },
      ] as const)
    : null;

  const handleExportReport = () => {
    if (!tAccount || !analysisResult || !hygieneStats) return;
    downloadReport(tAccount, analysisResult, hygieneStats);
  };

  useEffect(() => {
    if (appPhase !== 'READY' || !analysisResult || !narrative) {
      setAiConclusion('');
      setIsGeneratingConclusion(false);
      setAiConclusionError('');
      return;
    }

    let cancelled = false;
    const generate = async () => {
      setAiConclusion('');
      setAiConclusionError('');
      setIsGeneratingConclusion(true);
      try {
        const response = await fetchWithTimeout(
          `${API_BASE}/api/generate-sidebar-conclusion`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              risk_score: analysisResult.riskScore,
              baseline_narrative: narrative,
              alert_count: analysisResult.alerts.length,
              benford_mad: analysisResult.benford.mad,
              total_transactions: analysisResult.benford.totalTransactions,
            }),
          },
          180_000,
        );

        if (!response.ok) {
          throw new Error(
            response.status === 404
              ? 'Sidebar phi3 endpoint not found. Restart the LedgerSpy analytics server on port 8010.'
              : `Sidebar phi3 request failed (${response.status}).`,
          );
        }

        const data = await response.json() as {
          success: boolean;
          conclusion?: string | null;
          error?: string | null;
        };

        if (!cancelled) {
          if (data.success && data.conclusion) {
            setAiConclusion(data.conclusion);
          } else {
            setAiConclusionError(data.error ?? 'phi3:latest did not return a valid sidebar conclusion.');
          }
        }
      } catch (error) {
        if (!cancelled) {
          if (error instanceof Error && error.name === 'AbortError') {
            setAiConclusionError('phi3:latest is taking too long or is stalled. The sidebar waited 180 seconds.');
          } else if (error instanceof Error) {
            setAiConclusionError(error.message);
          } else {
            setAiConclusionError('Unable to generate the sidebar conclusion with phi3:latest.');
          }
        }
      } finally {
        if (!cancelled) {
          setIsGeneratingConclusion(false);
        }
      }
    };

    void generate();

    return () => {
      cancelled = true;
    };
  }, [analysisResult, appPhase, narrative]);

  return (
    <aside
      className="flex flex-col gap-[1.25rem] w-full"
      style={{
        padding: '12px 12px 20px 12px', // Allows box-shadow expansion without clipping
      }}
      aria-label="Explainable Risk Sidebar"
    >
      {/* Alerts Banner */}
      {alerts.length > 0 && (
        <div
          className="card-neu"
          role="region"
          aria-label="Critical Status Banner"
          style={{ background: '#dc262615', border: '1px solid #dc262630' }}
        >
          <div className="flex items-center gap-2 mb-2">
             <span className="font-bold text-sm" style={{ color: '#dc2626' }}>Critical Status</span>
             <span className="pill pill-crimson text-[10px] py-0">{alerts.length} Alerts</span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: '#475569' }}>
             Multiple risk rules triggered. Please export the FAIS report for the full audit trail.
          </p>
        </div>
      )}

      {/* Risk Score Gauge */}
      <div className="card-neu flex flex-col items-center py-6">
        <h2 className="heading-serif font-bold text-base mb-6" style={{ color: 'var(--color-slate)' }}>
          Composite Risk Score
        </h2>
        <div className="relative mb-4">
          <CircularGauge bgSize={180} score={riskScore} size={150} />
        </div>
        <div className="neu-inset-sm mt-5 py-2 px-4 rounded-xl w-full text-center">
          <p className="text-[11px] uppercase tracking-widest font-bold" style={{ color: '#64748b' }}>
            {appPhase !== 'READY'
              ? 'Status: Awaiting Ledger'
              : `Based on ${(analysisResult?.benford.totalTransactions ?? 0).toLocaleString('en-IN')} Txns`}
          </p>
        </div>
      </div>

      {/* Factor Breakdown */}
      {factorBars && (
        <div className="card-neu">
          <h3 className="heading-serif font-semibold text-sm mb-3" style={{ color: 'var(--color-slate)' }}>
            Factor Breakdown
          </h3>
          <div className="space-y-3">
            {factorBars.map((f) => (
              <FactorBar key={f.label} {...f} />
            ))}
          </div>
          <div
            className="mt-3 pt-2 flex justify-between"
            style={{ borderTop: '1px solid rgba(195, 200, 207, 0.4)' }}
          >
            <span className="text-xs font-bold" style={{ color: '#64748b' }}>
              TOTAL
            </span>
            <span
              className="font-mono text-sm font-bold"
              style={{
                color: riskScore >= 71 ? '#dc2626' : riskScore >= 41 ? '#f59e0b' : '#22c55e',
                fontFamily: 'Courier New, monospace',
              }}
            >
              {riskScore} / 100
            </span>
          </div>
        </div>
      )}

      {/* Narrative */}
      {narrative && (
        <div
          className="card-neu"
          role="region"
          aria-label="Risk narrative summary"
        >
          <h3 className="heading-serif font-semibold text-sm mb-2" style={{ color: 'var(--color-slate)' }}>
            AI Conclusion
          </h3>
          {isGeneratingConclusion ? (
            <>
              <p className="text-xs leading-relaxed" style={{ color: '#64748b' }}>
                Waiting for Ollama <strong>`phi3:latest`</strong> to generate the conclusion. This card will populate when the model responds.
              </p>
              <p className="text-[11px] mt-2" style={{ color: '#475569' }}>
                Generating with Ollama `phi3:latest`…
              </p>
            </>
          ) : aiConclusion ? (
            <p
              className="text-xs leading-relaxed"
              style={{ color: '#475569' }}
            >
              {aiConclusion}
            </p>
          ) : (
            <div
              className="text-xs leading-relaxed"
              style={{ color: 'var(--color-crimson)' }}
            >
              <p>phi3:latest conclusion unavailable.</p>
              {aiConclusionError && (
                <p className="mt-2" style={{ color: '#64748b' }}>
                  {aiConclusionError}
                </p>
              )}
            </div>
          )}
        </div>
      )}



      {/* Export Button */}
      <button
        className="btn-neu btn-teal w-full"
        onClick={handleExportReport}
        disabled={appPhase !== 'READY'}
        aria-label="Export FAIS Audit Report as PDF"
        aria-disabled={appPhase !== 'READY'}
        style={{
          padding: '12px 20px',
          fontSize: '0.875rem',
          letterSpacing: '0.03em',
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        Export FAIS Report (PDF)
      </button>

      {/* Processing time */}
      {analysisResult?.processingTimeMs && (
        <p className="text-center text-xs" style={{ color: '#475569' }}>
          Analysis completed in{' '}
          <span className="font-mono font-semibold">
            {analysisResult.processingTimeMs < 1000
              ? `${Math.round(analysisResult.processingTimeMs)}ms`
              : `${(analysisResult.processingTimeMs / 1000).toFixed(2)}s`}
          </span>
        </p>
      )}
    </aside>
  );
};

export default ExplainableRiskSidebar;
