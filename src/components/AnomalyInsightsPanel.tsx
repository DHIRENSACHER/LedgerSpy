// ============================================================
// LedgerSpy — Phase 3: Anomaly Insights Panel
// Isolation Forest + SHAP explainability table
// ============================================================

import React, { useState } from 'react';
import { useLedgerStore } from '@/store/ledger';
import type { AnomalyRecord } from '@/types';

// ── SHAP Breakdown Bar ────────────────────────────────────────

const ShapBreakdown: React.FC<{ breakdown: AnomalyRecord['shap_breakdown'] }> = ({
  breakdown,
}) => {
  const features = Object.entries(breakdown) as Array<[string, number]>;
  const absVals = features.map(([, v]) => Math.abs(v));
  const total = absVals.reduce((a, b) => a + b, 0) || 1;

  const featureColors: Record<string, string> = {
    amount: 'var(--color-crimson)',
    Hour: '#7c3aed',
    DayOfWeek: 'var(--color-amber)',
    Narration_Length: 'var(--color-teal)',
  };

  const featureLabels: Record<string, string> = {
    amount: 'Transaction Amount',
    Hour: 'Hour of Day',
    DayOfWeek: 'Day of Week',
    Narration_Length: 'Narration Length',
  };

  return (
    <div className="flex flex-col gap-2 px-4 pb-3">
      <p className="text-xs font-bold mt-2" style={{ color: '#64748b', letterSpacing: '0.05em' }}>
        SHAP RISK ATTRIBUTION
      </p>
      {features.map(([feat, val]) => {
        const pct = (Math.abs(val) / total) * 100;
        const color = featureColors[feat] ?? 'var(--color-slate)';
        return (
          <div key={feat} className="flex items-center gap-2">
            <span
              className="text-xs font-medium"
              style={{ color: '#475569', width: 120, flexShrink: 0, textAlign: 'right' }}
            >
              {featureLabels[feat] ?? feat}
            </span>
            <div
              className="flex-1 rounded-full overflow-hidden"
              style={{ height: 8, background: 'var(--bg-base)', boxShadow: 'inset 1px 1px 3px var(--shadow-dark), inset -1px -1px 3px var(--shadow-light)' }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  background: color,
                  borderRadius: 99,
                  transition: 'width 0.4s ease',
                }}
              />
            </div>
            <span
              className="text-xs font-bold mono-data"
              style={{ color, width: 38, textAlign: 'right', flexShrink: 0 }}
            >
              {pct.toFixed(0)}%
            </span>
          </div>
        );
      })}
    </div>
  );
};

// ── Score Cell ────────────────────────────────────────────────

const ScoreCell: React.FC<{ score: number }> = ({ score }) => {
  const normalized = Math.max(0, Math.min(1, (score + 0.5) / 0.5));
  const r = Math.round(220 * (1 - normalized));
  const g = Math.round(38 * (1 - normalized) + 197 * normalized);
  const b = Math.round(38 * (1 - normalized) + 94 * normalized);
  const bg = `rgba(${r},${g},${b},0.12)`;
  const text = `rgb(${r},${g},${b})`;

  return (
    <span
      className="pill mono-data"
      style={{ background: bg, color: text, border: `1px solid ${text}30`, fontSize: '0.7rem' }}
    >
      {score.toFixed(4)}
    </span>
  );
};

// ── Row Component ─────────────────────────────────────────────

const AnomalyRow: React.FC<{ record: AnomalyRecord; index: number }> = ({ record, index }) => {
  const [expanded, setExpanded] = useState(false);

  const fmtDate = (ts?: string) => {
    if (!ts) return '—';
    try {
      return new Date(ts).toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
      });
    } catch {
      return ts;
    }
  };

  const fmtAmt = (v: number) =>
    v.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

  return (
    <>
      <tr
        onClick={() => setExpanded((p) => !p)}
        style={{
          cursor: 'pointer',
          background: expanded ? 'rgba(20,184,166,0.04)' : index % 2 === 0 ? 'transparent' : 'rgba(30,41,59,0.02)',
          transition: 'background 0.15s',
        }}
      >
        <td className="px-3 py-2">
          <span className="text-xs font-bold mono-data" style={{ color: 'var(--color-teal)' }}>
            #{index + 1}
          </span>
        </td>
        <td className="px-3 py-2">
          <span className="text-xs mono-data" style={{ color: '#475569', fontSize: '0.68rem' }}>
            {record.txnId ? record.txnId.slice(0, 12) + '…' : '—'}
          </span>
        </td>
        <td className="px-3 py-2">
          <span className="text-sm font-bold" style={{ color: 'var(--color-slate)' }}>
            {fmtAmt(record.amount)}
          </span>
        </td>
        <td className="px-3 py-2">
          <span className="text-xs" style={{ color: '#64748b' }}>
            {fmtDate(record.transactionTimestamp)}
          </span>
        </td>
        <td className="px-3 py-2">
          <span
            className="text-xs"
            style={{
              color: '#475569',
              maxWidth: 150,
              display: 'block',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {record.narration ?? <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>—</span>}
          </span>
        </td>
        <td className="px-3 py-2">
          <ScoreCell score={record.anomaly_score} />
        </td>
        <td className="px-3 py-2">
          <span className="text-xs" style={{ color: '#64748b' }}>
            {record.shap_explanation}
          </span>
        </td>
        <td className="px-3 py-2 text-center">
          <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>
            {expanded ? '▲' : '▼'}
          </span>
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={8} style={{ background: 'rgba(20,184,166,0.03)', borderBottom: '1px solid rgba(20,184,166,0.15)' }}>
            <ShapBreakdown breakdown={record.shap_breakdown} />
          </td>
        </tr>
      )}
    </>
  );
};

// ── Main Component ────────────────────────────────────────────

const AnomalyInsightsPanel: React.FC = () => {
  const { advancedAnalytics } = useLedgerStore();
  const { anomalyRecords, anomalySummary } = advancedAnalytics;

  if (!anomalySummary) {
    return (
      <div className="neu-inset rounded-xl p-6 text-center">
        <p className="text-sm" style={{ color: '#94a3b8' }}>No anomaly data available.</p>
      </div>
    );
  }

  if (!anomalySummary.success) {
    return (
      <div
        className="rounded-xl p-4 text-sm"
        style={{
          background: 'rgba(220,38,38,0.08)',
          border: '1px solid rgba(220,38,38,0.25)',
          color: 'var(--color-crimson)',
        }}
      >
        Phase 3 error: {anomalySummary.error}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 animate-fade-up">
      {/* Summary banner */}
      <div className="flex items-center gap-4 flex-wrap">
        <div
          className="flex items-center gap-3 rounded-xl px-4 py-3 flex-1"
          style={{
            background: anomalySummary.total_flagged > 0
              ? 'rgba(220,38,38,0.07)'
              : 'rgba(34,197,94,0.07)',
            border: `1px solid ${anomalySummary.total_flagged > 0 ? 'rgba(220,38,38,0.2)' : 'rgba(34,197,94,0.2)'}`,
          }}
        >
          <span
            className="heading-serif font-bold"
            style={{
              fontSize: '2rem',
              color: anomalySummary.total_flagged > 0 ? 'var(--color-crimson)' : 'var(--color-green)',
            }}
          >
            {anomalySummary.total_flagged}
          </span>
          <div>
            <p className="text-sm font-bold" style={{ color: 'var(--color-slate)' }}>
              {anomalySummary.total_flagged === 0
                ? 'No anomalies detected'
                : `Anomalous transaction${anomalySummary.total_flagged > 1 ? 's' : ''} flagged`}
            </p>
            <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
              Top risk driver:{' '}
              <strong style={{ color: 'var(--color-slate)' }}>
                {anomalySummary.top_global_risk_factor}
              </strong>
              {' · '}
              {anomalySummary.shap_available ? 'SHAP values (TreeExplainer)' : 'SHAP fallback (feature importances)'}
            </p>
          </div>
        </div>

        <div className="card-neu-sm text-center" style={{ minWidth: 100 }}>
          <p className="text-xs" style={{ color: '#94a3b8' }}>Contamination</p>
          <p className="text-sm font-bold mono-data" style={{ color: 'var(--color-slate)' }}>5%</p>
          <p className="text-xs" style={{ color: '#94a3b8', marginTop: 2 }}>IsolationForest</p>
        </div>
      </div>

      {/* Table */}
      {anomalyRecords.length > 0 ? (
        <div
          className="card-neu overflow-hidden"
          style={{ overflowX: 'auto' }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid var(--shadow-dark)' }}>
                {['#', 'Txn ID', 'Amount', 'Timestamp', 'Narration', 'Score', 'SHAP Explanation', ''].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-2 text-left"
                    style={{
                      color: '#94a3b8',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {anomalyRecords.map((rec, i) => (
                <AnomalyRow key={`${rec.txnId ?? i}`} record={rec} index={i} />
              ))}
            </tbody>
          </table>
          <p className="text-xs px-3 py-2" style={{ color: '#94a3b8' }}>
            Click any row to expand SHAP risk attribution breakdown
          </p>
        </div>
      ) : (
        <div className="neu-inset rounded-xl p-5 text-center">
          <p className="text-sm font-semibold" style={{ color: 'var(--color-green)' }}>
            No anomalous transactions detected at 5% contamination threshold
          </p>
          <p className="text-xs mt-1" style={{ color: '#94a3b8' }}>
            The Isolation Forest model found no statistically significant outliers in this dataset.
          </p>
        </div>
      )}
    </div>
  );
};

export default AnomalyInsightsPanel;
