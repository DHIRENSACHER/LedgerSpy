// ============================================================
// LedgerSpy — FrequencyProfilerChart Component
// PRD Section 8.3 — Recharts ComposedChart, Benford Bar+Line
// ============================================================

import React, { useCallback } from 'react';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { useLedgerStore } from '@/store/ledger';
import type { BenfordDigitResult } from '@/types';

// ── Custom Tooltip ────────────────────────────────────────────

interface TooltipPayload {
  name: string;
  value: number;
  color: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipPayload[];
  label?: string;
  digitResults?: BenfordDigitResult[];
}

const CustomTooltip: React.FC<CustomTooltipProps> = ({ active, payload, label, digitResults }) => {
  if (!active || !payload?.length || !label) return null;

  const digit = parseInt(label, 10);
  const result = digitResults?.find((d) => d.digit === digit);
  if (!result) return null;

  const alertLabels = {
    CLEAN: 'No anomaly',
    REVIEW: 'Review required',
    CRITICAL: 'Critical anomaly',
  };

  return (
    <div
      className="card-neu-sm text-xs"
      style={{ minWidth: '200px', padding: '10px 12px' }}
      role="tooltip"
    >
      <p className="font-bold mb-2" style={{ color: 'var(--color-slate)', fontSize: '0.85rem' }}>
        Leading Digit: {digit}
      </p>
      <div className="space-y-1">
        <div className="flex justify-between gap-4">
          <span style={{ color: '#64748b' }}>Observed:</span>
          <span className="font-mono font-semibold" style={{ color: 'var(--color-slate)' }}>
            {(result.observed * 100).toFixed(2)}%
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span style={{ color: '#64748b' }}>Expected:</span>
          <span className="font-mono font-semibold" style={{ color: '#64748b' }}>
            {(result.expected * 100).toFixed(2)}%
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span style={{ color: '#64748b' }}>Z-Score:</span>
          <span className="font-mono font-semibold" style={{ color: result.color }}>
            {result.zScore.toFixed(4)}
          </span>
        </div>
        <div className="flex justify-between gap-4">
          <span style={{ color: '#64748b' }}>Count:</span>
          <span className="font-mono font-semibold" style={{ color: 'var(--color-slate)' }}>
            {result.count.toLocaleString('en-IN')}
          </span>
        </div>
        <hr style={{ borderColor: 'rgba(195, 200, 207, 0.5)', margin: '4px 0' }} />
        <div className="flex justify-between gap-4">
          <span style={{ color: '#64748b' }}>Status:</span>
          <span
            className="font-semibold pill"
            style={{
              color: result.color,
              background: `${result.color}20`,
              border: `1px solid ${result.color}40`,
              padding: '1px 6px',
              borderRadius: '999px',
              fontSize: '0.7rem',
            }}
          >
            {alertLabels[result.alertLevel]}
          </span>
        </div>
      </div>
      <p
        className="mt-2 text-xs"
        style={{ color: '#475569', fontStyle: 'italic', borderTop: '1px solid rgba(195, 200, 207, 0.5)', paddingTop: '4px' }}
      >
        {result.faisStatus.substring(0, 80)}{result.faisStatus.length > 80 ? '…' : ''}
      </p>
    </div>
  );
};

// ── Custom Legend ─────────────────────────────────────────────

const CustomLegend: React.FC = () => (
  <div className="flex items-center justify-center gap-6 mt-2" role="list" aria-label="Chart legend">
    <div className="flex items-center gap-2" role="listitem">
      <div className="w-4 h-4 rounded" style={{ background: 'var(--color-teal)' }} aria-hidden="true" />
      <span className="text-xs" style={{ color: '#64748b' }}>Observed Frequency</span>
    </div>
    <div className="flex items-center gap-2" role="listitem">
      <div
        className="w-6"
        style={{ borderTop: '2px dashed #64748b', transform: 'translateY(-1px)' }}
        aria-hidden="true"
      />
      <span className="text-xs" style={{ color: '#64748b' }}>Benford Expected</span>
    </div>
    <div className="flex items-center gap-4" role="list" aria-label="Z-Score legend">
      {[
        { color: '#22c55e', label: 'Z < 1.96' },
        { color: '#f59e0b', label: '1.96 ≤ Z < 2.57' },
        { color: '#dc2626', label: 'Z ≥ 2.57' },
      ].map(({ color, label }) => (
        <div key={label} className="flex items-center gap-1" role="listitem">
          <div className="w-3 h-3 rounded-sm" style={{ background: color }} aria-hidden="true" />
          <span className="text-xs" style={{ color: '#475569' }}>{label}</span>
        </div>
      ))}
    </div>
  </div>
);

// ── Main Component ────────────────────────────────────────────

const FrequencyProfilerChart: React.FC = () => {
  const { analysisResult, setSelectedDigitFilter, selectedDigitFilter } = useLedgerStore();

  const benford = analysisResult?.benford;

  const chartData = benford?.digits.map((d) => ({
    digit: String(d.digit),
    observed: parseFloat((d.observed * 100).toFixed(4)),
    expected: parseFloat((d.expected * 100).toFixed(4)),
    color: d.color,
    alertLevel: d.alertLevel,
    zScore: d.zScore,
  })) ?? [];

  const handleBarClick = useCallback(
    (data: { digit: string }) => {
      const digit = parseInt(data.digit, 10);
      setSelectedDigitFilter(selectedDigitFilter === digit ? null : digit);
    },
    [setSelectedDigitFilter, selectedDigitFilter]
  );

  if (!benford) {
    return (
      <div
        className="neu-inset flex items-center justify-center"
        style={{ height: '620px' }}
        aria-label="Frequency Profiler Chart — awaiting data"
        role="img"
      >
        <div className="text-center">
          <div className="skeleton mb-3" style={{ width: '200px', height: '120px', margin: '0 auto' }} aria-hidden="true" />
          <p className="text-sm" style={{ color: '#475569' }}>
            Load a ledger to see Benford frequency analysis
          </p>
        </div>
      </div>
    );
  }

  return (
    <div role="region" aria-label="Benford's Law Frequency Profiler">
      <div className="flex items-center justify-between mb-3">
        <h3 className="heading-serif font-semibold text-sm" style={{ color: 'var(--color-slate)' }}>
          Digital Frequency Profiler
        </h3>
        <div className="flex items-center gap-2">
          <span className="text-xs" style={{ color: '#475569' }}>
            MAD: <strong style={{ fontFamily: 'monospace', color: benford.gaugeColor }}>
              {benford.mad.toFixed(4)}
            </strong>
          </span>
          {selectedDigitFilter !== null && (
            <button
              className="pill pill-slate text-xs cursor-pointer"
              onClick={() => setSelectedDigitFilter(null)}
              aria-label="Clear digit filter"
              style={{ border: 'none', background: 'rgba(30, 41, 59, 0.1)', cursor: 'pointer' }}
            >
              Digit {selectedDigitFilter} ✕
            </button>
          )}
        </div>
      </div>

      <div
        className="neu-inset p-3 rounded-xl"
        style={{ height: '500px' }}
        aria-label="Bar chart: observed vs expected Benford frequencies for leading digits 1–9"
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={chartData}
            margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
            onClick={(data) => {
              if (data?.activePayload?.[0]) {
                handleBarClick(data.activePayload[0].payload as { digit: string });
              }
            }}
          >
            <CartesianGrid
              strokeDasharray="3 3"
              stroke="rgba(195, 200, 207, 0.4)"
              vertical={false}
            />
            <XAxis
              dataKey="digit"
              tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
              axisLine={{ stroke: 'rgba(195, 200, 207, 0.6)' }}
              tickLine={false}
              label={{
                value: 'Leading Digit',
                position: 'insideBottom',
                offset: -2,
                fontSize: 10,
                fill: '#475569',
              }}
            />
            <YAxis
              tick={{ fontSize: 10, fill: '#475569', fontFamily: 'Inter, sans-serif' }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => `${v.toFixed(0)}%`}
              domain={[0, 35]}
            />
            <Tooltip
              content={
                <CustomTooltip digitResults={benford.digits} />
              }
              cursor={{ fill: 'transparent' }}
            />
            <ReferenceLine y={0} stroke="rgba(195, 200, 207, 0.6)" />

            <Bar
              dataKey="observed"
              name="Observed %"
              radius={20}
              barSize={24}
              cursor="pointer"
              aria-label="Observed frequency bars"
              background={(props: any) => {
                const { x, y, width, height } = props;
                return (
                  <foreignObject x={x} y={y} width={width} height={height}>
                    <div 
                      className="neu-inset"
                      style={{ 
                        width: '100%', 
                        height: '100%', 
                        borderRadius: '999px',
                        background: 'var(--bg-base)'
                      }} 
                    />
                  </foreignObject>
                );
              }}
            >
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={entry.color}
                  opacity={
                    selectedDigitFilter === null || selectedDigitFilter === parseInt(entry.digit, 10)
                      ? 1
                      : 0.35
                  }
                  style={{
                    filter: `drop-shadow(1px 2px 2px rgba(0, 0, 0, 0.3))` // Depth on the active bar
                  }}
                  aria-label={`Digit ${entry.digit}: ${entry.observed}% observed`}
                />
              ))}
            </Bar>

            <Line
              type="monotone"
              dataKey="expected"
              name="Benford Expected %"
              stroke="#64748b"
              strokeDasharray="6 3"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, fill: '#64748b' }}
              aria-label="Benford expected frequency curve"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <CustomLegend />

      {/* Alert summary */}
      {benford.digits.some((d) => d.alertLevel !== 'CLEAN') && (
        <div className="mt-3 space-y-1">
          {benford.digits
            .filter((d) => d.alertLevel !== 'CLEAN')
            .map((d) => (
              <div
                key={d.digit}
                className="flex items-start gap-2 p-2 rounded-lg text-xs"
                style={{
                  background: `${d.color}12`,
                  border: `1px solid ${d.color}30`,
                }}
                role="alert"
              >
                <span
                  className="font-bold flex-shrink-0"
                  style={{ color: d.color, fontFamily: 'monospace', minWidth: '20px' }}
                >
                  D{d.digit}
                </span>
                <span style={{ color: 'var(--color-slate)' }}>
                  {d.faisStatus}
                </span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
};

export default FrequencyProfilerChart;
