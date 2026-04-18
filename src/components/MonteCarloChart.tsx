// ============================================================
// LedgerSpy — Phase 2: Monte Carlo Going Concern Chart
// Recharts area chart with P5/P50/P95 bands + survival badge
// ============================================================

import React from 'react';
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { useLedgerStore } from '@/store/ledger';
import type { MonteCarloResult } from '@/types';

// ── Survival Badge ────────────────────────────────────────────

const SurvivalBadge: React.FC<{ rate: number }> = ({ rate }) => {
  let bg: string, color: string, label: string;
  if (rate >= 70) {
    bg = 'rgba(34,197,94,0.12)';
    color = '#16a34a';
    label = 'LOW RISK';
  } else if (rate >= 40) {
    bg = 'rgba(245,158,11,0.12)';
    color = '#b45309';
    label = 'MODERATE RISK';
  } else {
    bg = 'rgba(220,38,38,0.12)';
    color = 'var(--color-crimson)';
    label = 'HIGH RISK';
  }

  return (
    <div
      className="flex flex-col items-center justify-center rounded-2xl p-5"
      style={{ background: bg, border: `1px solid ${color}30`, minWidth: 140 }}
    >
      <p className="text-xs font-bold" style={{ color, letterSpacing: '0.06em' }}>
        12-MONTH SURVIVAL
      </p>
      <p
        className="heading-serif font-bold mt-1"
        style={{ fontSize: '2.4rem', color, letterSpacing: '-0.03em' }}
      >
        {rate.toFixed(1)}%
      </p>
      <span
        className="pill mt-2"
        style={{
          background: bg,
          color,
          border: `1px solid ${color}50`,
          fontSize: '0.65rem',
        }}
      >
        {label}
      </span>
    </div>
  );
};

// ── Stat Chip ─────────────────────────────────────────────────

const StatChip: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="card-neu-sm flex flex-col gap-0.5" style={{ minWidth: 110 }}>
    <p className="text-xs" style={{ color: '#94a3b8' }}>{label}</p>
    <p className="text-sm font-bold mono-data" style={{ color: 'var(--color-slate)' }}>
      {value}
    </p>
  </div>
);

// ── Custom Tooltip ────────────────────────────────────────────

const CustomTooltip: React.FC<{
  active?: boolean;
  payload?: Array<{ name: string; value: number; color: string }>;
  label?: string;
}> = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const fmt = (v: number) =>
    v >= 1_000_000
      ? `$${(v / 1_000_000).toFixed(2)}M`
      : v >= 1_000
      ? `$${(v / 1_000).toFixed(0)}K`
      : `$${v.toFixed(0)}`;

  return (
    <div
      className="card-neu-sm"
      style={{ fontSize: '0.75rem', minWidth: 140 }}
    >
      <p className="font-bold mb-1" style={{ color: 'var(--color-slate)' }}>
        {label}
      </p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center justify-between gap-3">
          <span style={{ color: p.color }}>{p.name}</span>
          <span className="font-semibold mono-data" style={{ color: 'var(--color-slate)' }}>
            {fmt(p.value)}
          </span>
        </div>
      ))}
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────

const MonteCarloChart: React.FC = () => {
  const { advancedAnalytics } = useLedgerStore();
  const mc: MonteCarloResult | null = advancedAnalytics.monteCarlo;

  if (!mc) {
    return (
      <div className="neu-inset rounded-xl p-6 text-center">
        <p className="text-sm" style={{ color: '#94a3b8' }}>No simulation data available.</p>
      </div>
    );
  }

  if (!mc.success) {
    return (
      <div
        className="rounded-xl p-4 text-sm"
        style={{
          background: 'rgba(220,38,38,0.08)',
          border: '1px solid rgba(220,38,38,0.25)',
          color: 'var(--color-crimson)',
        }}
      >
        Phase 2 error: {mc.error}
      </div>
    );
  }

  const chartData = mc.months.map((m, i) => ({
    month: m,
    'Median (P50)': mc.p50[i],
    'P95 Band': mc.p95[i],
    'P5 Band': mc.p5[i],
  }));

  const fmtAxis = (v: number) =>
    v >= 1_000_000
      ? `$${(v / 1_000_000).toFixed(1)}M`
      : v >= 1_000
      ? `$${(v / 1_000).toFixed(0)}K`
      : `$${v.toFixed(0)}`;

  const fmtFull = (v: number) =>
    v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

  return (
    <div className="flex flex-col gap-4 animate-fade-up">
      {/* Top row: survival badge + stats */}
      <div className="flex items-start gap-4 flex-wrap">
        <SurvivalBadge rate={mc.survival_rate} />
        <div className="flex flex-wrap gap-2 flex-1">
          <StatChip label="Starting Balance" value={fmtFull(mc.starting_balance)} />
          <StatChip label="Monthly Drift (μ)" value={fmtFull(mc.mu_client)} />
          <StatChip label="Pooled Volatility (σ)" value={fmtFull(mc.sigma_pool)} />
          <StatChip label="Datasets Used" value={`${mc.datasets_used} files`} />
        </div>
      </div>

      {/* Warning */}
      {mc.warning && (
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs"
          style={{
            background: 'rgba(245,158,11,0.08)',
            border: '1px solid rgba(245,158,11,0.25)',
            color: '#b45309',
          }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="var(--color-amber)" aria-hidden="true">
            <path d="M12 2L1 21h22L12 2zm0 3.5L20.5 19h-17L12 5.5zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z" />
          </svg>
          {mc.warning}
        </div>
      )}

      {/* Chart */}
      <div
        className="card-neu"
        style={{ padding: '16px 8px 8px 8px' }}
      >
        <p
          className="text-xs font-bold mb-3 px-2"
          style={{ color: 'var(--color-slate)', letterSpacing: '0.05em' }}
        >
          12-MONTH CASH BALANCE PROJECTION · 5,000 SIMULATIONS
        </p>
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={chartData} margin={{ top: 5, right: 16, left: 16, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--shadow-dark)" opacity={0.4} />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: '#64748b' }}
              axisLine={{ stroke: 'var(--shadow-dark)' }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={fmtAxis}
              tick={{ fontSize: 11, fill: '#64748b' }}
              axisLine={false}
              tickLine={false}
              width={60}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ fontSize: '0.75rem', color: '#64748b', paddingTop: 8 }}
            />

            {/* P5–P95 shaded band */}
            <Area
              type="monotone"
              dataKey="P95 Band"
              stroke="rgba(20,184,166,0.5)"
              strokeDasharray="4 2"
              strokeWidth={1}
              fill="rgba(20,184,166,0.08)"
              dot={false}
              legendType="none"
            />
            <Area
              type="monotone"
              dataKey="P5 Band"
              stroke="rgba(220,38,38,0.4)"
              strokeDasharray="4 2"
              strokeWidth={1}
              fill="rgba(255,255,255,0)"
              dot={false}
              legendType="none"
            />

            {/* Median line — primary */}
            <Line
              type="monotone"
              dataKey="Median (P50)"
              stroke="var(--color-teal)"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 5, fill: 'var(--color-teal)' }}
            />

            {/* Bankruptcy line */}
            <ReferenceLine
              y={0}
              stroke="var(--color-crimson)"
              strokeDasharray="6 3"
              strokeWidth={1.5}
              label={{
                value: 'Bankruptcy Line ($0)',
                fill: 'var(--color-crimson)',
                fontSize: 10,
                position: 'insideBottomRight',
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Legend explainer */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-1.5">
          <div style={{ width: 20, height: 2.5, background: 'var(--color-teal)', borderRadius: 2 }} />
          <span className="text-xs" style={{ color: '#64748b' }}>Median Projection (P50)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div style={{ width: 20, height: 8, background: 'rgba(20,184,166,0.15)', border: '1px dashed rgba(20,184,166,0.5)', borderRadius: 2 }} />
          <span className="text-xs" style={{ color: '#64748b' }}>P5–P95 Confidence Band</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div style={{ width: 20, height: 1.5, background: 'var(--color-crimson)', borderRadius: 2, borderTop: '2px dashed var(--color-crimson)' }} />
          <span className="text-xs" style={{ color: '#64748b' }}>Bankruptcy Threshold</span>
        </div>
      </div>

      <p className="text-xs" style={{ color: '#94a3b8' }}>
        Simulation uses GBM with market-adjusted pooled volatility (σ_pool) derived from {mc.datasets_used} dataset(s). Each path is an independent monthly cash balance trajectory.
      </p>
    </div>
  );
};

export default MonteCarloChart;
