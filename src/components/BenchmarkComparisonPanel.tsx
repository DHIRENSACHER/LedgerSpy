// ============================================================
// LedgerSpy — Phase 1: Benchmark Comparison Panel
// 3-column metrics display with anomaly status
// ============================================================

import React from 'react';
import { useLedgerStore } from '@/store/ledger';
import type { BenchmarkStats } from '@/types';

// ── Metric Card ───────────────────────────────────────────────

interface MetricCardProps {
  title: string;
  clientValue: string;
  benchValue: string;
  delta: string;
  deltaRaw: number;
  status: 'normal' | 'anomalous';
  unit?: string;
  icon: React.ReactNode;
}

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  clientValue,
  benchValue,
  delta,
  deltaRaw,
  status,
  unit = '',
  icon,
}) => {
  const isAnomalous = status === 'anomalous';
  const statusColor = isAnomalous ? 'var(--color-crimson)' : 'var(--color-green)';
  const statusBg = isAnomalous ? 'rgba(220,38,38,0.08)' : 'rgba(34,197,94,0.08)';
  const statusBorder = isAnomalous ? 'rgba(220,38,38,0.25)' : 'rgba(34,197,94,0.25)';

  return (
    <div
      className="card-neu flex flex-col gap-3"
      style={{ flex: 1, minWidth: 0 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span style={{ color: 'var(--color-teal)' }}>{icon}</span>
          <span className="text-xs font-bold" style={{ color: 'var(--color-slate)', letterSpacing: '0.04em' }}>
            {title}
          </span>
        </div>
        <span
          className="pill"
          style={{
            fontSize: '0.65rem',
            background: statusBg,
            color: statusColor,
            border: `1px solid ${statusBorder}`,
          }}
        >
          {isAnomalous ? '⚠ ANOMALOUS' : '✓ NORMAL'}
        </span>
      </div>

      {/* Client value — prominent */}
      <div>
        <p className="text-xs font-medium" style={{ color: '#475569', marginBottom: 2 }}>
          Client
        </p>
        <p
          className="heading-serif font-bold"
          style={{ fontSize: '1.6rem', color: 'var(--color-slate)', letterSpacing: '-0.02em' }}
        >
          {clientValue}
          {unit && (
            <span className="text-sm font-normal ml-1" style={{ color: '#64748b' }}>
              {unit}
            </span>
          )}
        </p>
      </div>

      {/* Benchmark comparison row */}
      <div
        className="flex items-center justify-between rounded-lg px-3 py-2"
        style={{ background: 'rgba(30,41,59,0.04)', border: '1px solid rgba(30,41,59,0.08)' }}
      >
        <div>
          <p className="text-xs" style={{ color: '#475569' }}>Industry Benchmark</p>
          <p className="text-sm font-semibold" style={{ color: '#475569' }}>
            {benchValue}{unit}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs" style={{ color: '#475569' }}>Delta</p>
          <p
            className="text-sm font-bold mono-data"
            style={{ color: deltaRaw > 0 ? 'var(--color-crimson)' : 'var(--color-green)' }}
          >
            {deltaRaw > 0 ? '+' : ''}{delta}{unit}
          </p>
        </div>
      </div>
    </div>
  );
};

// ── Formatting helpers ────────────────────────────────────────

const fmtPct = (v: number) => v.toFixed(1) + '%';
const fmtCurrency = (v: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    notation: 'compact',
    maximumFractionDigits: v >= 1_000_000 ? 2 : 1,
  }).format(v);

// ── Main Component ────────────────────────────────────────────

const BenchmarkComparisonPanel: React.FC = () => {
  const { advancedAnalytics } = useLedgerStore();
  const stats: BenchmarkStats | null = advancedAnalytics.benchmarkStats;

  if (!stats) {
    return (
      <div className="neu-inset rounded-xl p-6 text-center">
        <p className="text-sm" style={{ color: '#475569' }}>No benchmark data available.</p>
      </div>
    );
  }

  if (!stats.success) {
    return (
      <div
        className="rounded-xl p-4 text-sm"
        style={{
          background: 'rgba(220,38,38,0.08)',
          border: '1px solid rgba(220,38,38,0.25)',
          color: 'var(--color-crimson)',
        }}
      >
        Phase 1 error: {stats.error}
      </div>
    );
  }

  const metrics: MetricCardProps[] = [
    {
      title: 'Missing Narration Rate',
      clientValue: fmtPct(stats.client_narration_pct),
      benchValue: fmtPct(stats.bench_narration_pct),
      delta: Math.abs(stats.narration_delta).toFixed(1) + '%',
      deltaRaw: stats.narration_delta,
      status: stats.narration_status,
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      ),
    },
    {
      title: 'Transaction Volatility (σ)',
      clientValue: fmtCurrency(stats.client_amount_std),
      benchValue: fmtCurrency(stats.bench_amount_std),
      delta: fmtCurrency(Math.abs(stats.amount_std_delta)),
      deltaRaw: stats.amount_std_delta,
      status: stats.amount_std_status,
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
        </svg>
      ),
    },
    {
      title: 'Average Transaction',
      clientValue: fmtCurrency(stats.client_amount_mean),
      benchValue: fmtCurrency(stats.bench_amount_mean),
      delta: fmtCurrency(Math.abs(stats.amount_mean_delta)),
      deltaRaw: stats.amount_mean_delta,
      status: stats.amount_mean_status,
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      ),
    },
  ];

  const anomalousCount = metrics.filter((m) => m.status === 'anomalous').length;

  return (
    <div className="flex flex-col gap-4 animate-fade-up">
      {/* Summary banner */}
      <div
        className="flex items-center justify-between rounded-xl px-4 py-3"
        style={{
          background: anomalousCount > 0 ? 'rgba(220,38,38,0.06)' : 'rgba(34,197,94,0.06)',
          border: `1px solid ${anomalousCount > 0 ? 'rgba(220,38,38,0.2)' : 'rgba(34,197,94,0.2)'}`,
        }}
      >
        <div>
          <p
            className="text-sm font-bold"
            style={{ color: anomalousCount > 0 ? 'var(--color-crimson)' : '#16a34a' }}
          >
            {anomalousCount === 0
              ? 'All metrics within industry norms'
              : `${anomalousCount} metric${anomalousCount > 1 ? 's' : ''} flagged as anomalous`}
          </p>
          <p className="text-xs mt-0.5" style={{ color: '#64748b' }}>
            Client data benchmarked against industry composite ({advancedAnalytics.status?.benchmark_count ?? 0} reference datasets)
          </p>
        </div>
        <span
          className="heading-serif font-bold"
          style={{
            fontSize: '1.75rem',
            color: anomalousCount > 0 ? 'var(--color-crimson)' : 'var(--color-green)',
          }}
        >
          {anomalousCount}/{metrics.length}
        </span>
      </div>

      {/* 3-column metric cards */}
      <div className="flex gap-4" style={{ flexWrap: 'wrap' }}>
        {metrics.map((m) => (
          <MetricCard key={m.title} {...m} />
        ))}
      </div>

      {/* FAIS attribution */}
      <p className="text-xs text-right" style={{ color: '#475569' }}>
        Benchmark comparison per FAIS 410 §6.2 — Industry composite baseline
      </p>
    </div>
  );
};

export default BenchmarkComparisonPanel;
