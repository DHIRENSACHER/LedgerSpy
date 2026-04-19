// ============================================================
// LedgerSpy — ReadinessDashboard Component
// PRD Section 7.3 — 4 metric quadrants + MAD Gauge
// ============================================================

import React from 'react';
import { useLedgerStore } from '@/store/ledger';
import MADConformityGauge from './MADConformityGauge';

interface MetricCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  alertLevel?: 'CLEAN' | 'WARN' | 'CRITICAL' | 'NEUTRAL';
  icon?: React.ReactNode;
}

const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  subtitle,
  alertLevel = 'NEUTRAL',
  icon,
}) => {
  const borderColor = {
    CLEAN: '#22c55e',
    WARN: '#f59e0b',
    CRITICAL: '#dc2626',
    NEUTRAL: 'transparent',
  }[alertLevel];

  const valueColor = {
    CLEAN: '#22c55e',
    WARN: '#f59e0b',
    CRITICAL: '#dc2626',
    NEUTRAL: 'var(--color-slate)',
  }[alertLevel];

  return (
    <div
      className="card-neu-sm flex flex-col gap-1"
      style={{
        borderLeft: `3px solid ${borderColor}`,
        minHeight: '72px',
      }}
    >
      <div className="flex items-center gap-2">
        {icon && (
          <span aria-hidden="true" style={{ color: borderColor === 'transparent' ? '#475569' : borderColor }}>
            {icon}
          </span>
        )}
        <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: '#64748b' }}>
          {label}
        </span>
      </div>
      <p
        className="font-mono text-2xl font-bold leading-none"
        style={{ color: valueColor, fontFamily: 'Courier New, monospace' }}
        aria-label={`${label}: ${value}`}
      >
        {value}
      </p>
      {subtitle && (
        <p className="text-xs" style={{ color: '#475569' }}>
          {subtitle}
        </p>
      )}
    </div>
  );
};

const ReadinessDashboard: React.FC = () => {
  const { hygieneStats, analysisResult, tAccount, appPhase } = useLedgerStore();
  const isReady = appPhase === 'READY';

  const benford = analysisResult?.benford ?? null;

  const nullCount = hygieneStats?.nullCount ?? 0;
  const dupCount = hygieneStats?.duplicateCount ?? 0;
  const orphanCount = hygieneStats?.orphanCount ?? 0;
  const varianceAmt = tAccount?.metadata.variance ?? 0;
  const isReconciled = tAccount?.metadata.isReconciled ?? false;
  const totalRows = hygieneStats?.totalRows ?? 0;
  const droppedRows = hygieneStats?.droppedRows ?? 0;

  const metrics: MetricCardProps[] = [
    {
      label: 'Null / Invalid',
      value: isReady ? nullCount.toLocaleString('en-IN') : '—',
      subtitle: isReady ? `${droppedRows} rows dropped total` : 'Awaiting ledger',
      alertLevel: nullCount > 0 ? 'NEUTRAL' : isReady ? 'CLEAN' : 'NEUTRAL',
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <line x1="15" y1="9" x2="9" y2="15" />
          <line x1="9" y1="9" x2="15" y2="15" />
        </svg>
      ),
    },
    {
      label: 'Orphans',
      value: isReady ? orphanCount.toLocaleString('en-IN') : '—',
      subtitle: 'Unmatched Dr/Cr pairs',
      alertLevel: orphanCount > 0 ? 'CRITICAL' : isReady ? 'CLEAN' : 'NEUTRAL',
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      ),
    },
    {
      label: 'Duplicates',
      value: isReady ? dupCount.toLocaleString('en-IN') : '—',
      subtitle: isReady ? `Of ${totalRows.toLocaleString('en-IN')} total rows` : 'Awaiting ledger',
      alertLevel: dupCount > 0 ? 'WARN' : isReady ? 'CLEAN' : 'NEUTRAL',
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="9" y="9" width="13" height="13" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      ),
    },
    {
      label: 'Variance',
      value: isReady
        ? varianceAmt < 0.01
          ? '✓ Reconciled'
          : `₹${varianceAmt.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
        : '—',
      subtitle: isReady
        ? isReconciled
          ? 'FAIS 410 Para 3.2 — Passed'
          : `${hygieneStats?.variancePct.toFixed(4)}% imbalance`
        : 'Awaiting T-Account',
      alertLevel: !isReady
        ? 'NEUTRAL'
        : isReconciled
        ? 'CLEAN'
        : varianceAmt > 100
        ? 'CRITICAL'
        : 'WARN',
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      ),
    },
  ];

  // Reconciliation FAIS citation
  const faisCitation = isReady && isReconciled
    ? 'FAIS 410 Para 3.2 — Bilateral reconciliation passed. Data reliability confirmed.'
    : isReady && !isReconciled
    ? 'FAIS 410 Para 3.2 — WARNING: Reconciliation override applied. Findings require heightened professional skepticism.'
    : null;

  return (
    <div className="flex flex-col gap-4">
      <h2 className="heading-serif font-semibold text-base" style={{ color: 'var(--color-slate)' }}>
        Data Readiness
      </h2>

      {/* 4 Metric Quadrants */}
      <div className="grid grid-cols-2 gap-3">
        {metrics.map((m) => (
          <MetricCard key={m.label} {...m} />
        ))}
      </div>

      {/* FAIS Citation */}
      {faisCitation && (
        <div
          className="p-3 rounded-lg text-xs"
          style={{
            background: isReconciled ? 'rgba(34, 197, 94, 0.08)' : 'rgba(220, 38, 38, 0.08)',
            border: `1px solid ${isReconciled ? 'rgba(34, 197, 94, 0.2)' : 'rgba(220, 38, 38, 0.2)'}`,
            color: isReconciled ? '#16a34a' : '#b91c1c',
            fontStyle: 'italic',
          }}
          role="note"
          aria-label="FAIS compliance citation"
        >
          {faisCitation}
        </div>
      )}

      {/* MAD Gauge */}
      <div
        className="card-neu-sm flex justify-center py-2"
        role="region"
        aria-label="Nigrini MAD Conformity Gauge"
      >
        <MADConformityGauge 
  result={benford ? { ...benford, mad: Number((benford.mad * 100).toFixed(3)) } : null} 
/>
      </div>

      {/* Row Summary */}
      {isReady && tAccount && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs" style={{ color: '#64748b' }}>
            <span>Debit entries</span>
            <span className="font-mono font-semibold" style={{ color: 'var(--color-slate)' }}>
              {tAccount.debit.length.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="flex justify-between text-xs" style={{ color: '#64748b' }}>
            <span>Credit entries</span>
            <span className="font-mono font-semibold" style={{ color: 'var(--color-slate)' }}>
              {tAccount.credit.length.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="flex justify-between text-xs" style={{ color: '#64748b' }}>
            <span>Total debit (₹)</span>
            <span className="font-mono font-semibold" style={{ color: 'var(--color-slate)' }}>
              {tAccount.metadata.totalDebit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </span>
          </div>
          <div className="flex justify-between text-xs" style={{ color: '#64748b' }}>
            <span>Total credit (₹)</span>
            <span className="font-mono font-semibold" style={{ color: 'var(--color-slate)' }}>
              {tAccount.metadata.totalCredit.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReadinessDashboard;
