// ============================================================
// LedgerSpy — FabricationHeuristicsPanel Component
// PRD Section 8.5 — Rule 1, 2, 3 Cards
// ============================================================

import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ReferenceLine,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { useLedgerStore } from '@/store/ledger';
import type { FabricationResult } from '@/types';

// ── Shared Alert Banner ────────────────────────────────────────

interface AlertBannerProps {
  triggered: boolean;
  rule: string;
  severity?: string;
}

const AlertBanner: React.FC<AlertBannerProps> = ({ triggered, rule, severity }) => (
  <div
    className="flex items-center gap-2 px-3 py-1.5 rounded-lg mb-3"
    style={{
      background: triggered
        ? severity === 'CRITICAL'
          ? 'rgba(220, 38, 38, 0.1)'
          : 'rgba(245, 158, 11, 0.1)'
        : 'rgba(34, 197, 94, 0.1)',
      border: `1px solid ${triggered
        ? severity === 'CRITICAL' ? 'rgba(220, 38, 38, 0.25)' : 'rgba(245, 158, 11, 0.25)'
        : 'rgba(34, 197, 94, 0.25)'}`,
    }}
    role="status"
    aria-label={`${rule}: ${triggered ? 'Triggered' : 'Not triggered'}`}
  >
    <span
      style={{
        color: triggered
          ? severity === 'CRITICAL' ? '#dc2626' : '#f59e0b'
          : '#22c55e',
        fontSize: '0.7rem',
        fontWeight: 700,
        letterSpacing: '0.08em',
      }}
    >
      {triggered ? (severity === 'CRITICAL' ? '● CRITICAL' : '● HIGH') : '✓ CLEAN'}
    </span>
    <span className="text-xs" style={{ color: '#64748b' }}>{rule}</span>
  </div>
);

// ── Rule 1 Card ───────────────────────────────────────────────

const Rule1Card: React.FC<{ result: FabricationResult }> = ({ result }) => {
  const { thresholdEvasion } = result;

  return (
    <div className="card-neu-sm animate-fade-up" role="region" aria-label="Rule 1: Threshold Evasion">
      <div className="flex items-start justify-between mb-2">
        <div>
          <h4 className="text-sm font-bold" style={{ color: 'var(--color-slate)' }}>
            Rule 1 — Threshold Evasion
          </h4>
          <p className="text-xs" style={{ color: '#64748b', marginTop: '2px' }}>
            Amounts clustering below approval thresholds
          </p>
        </div>
        <span className="pill pill-slate text-xs" style={{ fontSize: '0.65rem' }}>
          FAIS 310 §2.1
        </span>
      </div>

      <AlertBanner
        triggered={thresholdEvasion.triggered}
        rule="Threshold Evasion"
        severity="HIGH"
      />

      {thresholdEvasion.triggered ? (
        <div className="space-y-2">
          <p className="text-xs font-semibold" style={{ color: '#64748b' }}>
            Flagged Amounts ({thresholdEvasion.totalFlagged.toLocaleString('en-IN')} transactions):
          </p>
          {thresholdEvasion.flags.slice(0, 5).map((flag) => (
            <div
              key={flag.amount}
              className="flex items-center justify-between px-3 py-2 rounded-lg"
              style={{
                background: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.2)',
              }}
            >
              <div>
                <span className="font-mono font-bold text-sm" style={{ color: 'var(--color-amber)' }}>
                  ₹{flag.amount.toLocaleString('en-IN')}
                </span>
                <p className="text-xs" style={{ color: '#475569' }}>
                  ← ₹{flag.roundBase.toLocaleString('en-IN')} threshold
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-sm font-bold" style={{ color: 'var(--color-crimson)' }}>
                  {(flag.frequency * 100).toFixed(1)}%
                </p>
                <p className="text-xs" style={{ color: '#475569' }}>
                  {flag.count} txns
                </p>
              </div>
            </div>
          ))}
          {thresholdEvasion.flags.length > 5 && (
            <p className="text-xs text-center" style={{ color: '#475569' }}>
              +{thresholdEvasion.flags.length - 5} more flagged amounts
            </p>
          )}
          <div
            className="p-2 rounded text-xs"
            style={{
              background: 'rgba(245, 158, 11, 0.06)',
              color: '#92400e',
              fontStyle: 'italic',
              border: '1px solid rgba(245, 158, 11, 0.15)',
            }}
            role="note"
          >
            Threshold evasion pattern detected. FAIS 310 Para 2.1 — professional skepticism heightened.
          </div>
        </div>
      ) : (
        <p className="text-xs" style={{ color: '#475569' }}>
          No abnormal clustering below approval thresholds detected.
        </p>
      )}
    </div>
  );
};

// ── Rule 2 Card ───────────────────────────────────────────────

const Rule2Card: React.FC<{ result: FabricationResult }> = ({ result }) => {
  const { trailingDigits } = result;

  // Sample every 5th digit for chart readability (0, 5, 10, ... 95)
  const chartData = trailingDigits.distribution
    .filter((_, i) => i % 5 === 0)
    .map((d) => ({
      digit: String(d.digit).padStart(2, '0'),
      frequency: parseFloat((d.frequency * 100).toFixed(3)),
      isZeroZero: d.digit === 0,
    }));

  return (
    <div className="card-neu-sm animate-fade-up" role="region" aria-label="Rule 2: Trailing Digit Uniformity">
      <div className="flex items-start justify-between mb-2">
        <div>
          <h4 className="text-sm font-bold" style={{ color: 'var(--color-slate)' }}>
            Rule 2 — Trailing Digit Uniformity
          </h4>
          <p className="text-xs" style={{ color: '#64748b', marginTop: '2px' }}>
            Artificial randomization via missing round-number entries
          </p>
        </div>
        <span className="pill pill-slate text-xs" style={{ fontSize: '0.65rem' }}>
          FAIS 410 §4.5
        </span>
      </div>

      <AlertBanner
        triggered={trailingDigits.triggered}
        rule="Trailing Digit Anomaly"
        severity="HIGH"
      />

      <div className="flex items-center gap-6 mb-3">
        <div>
          <p className="text-xs" style={{ color: '#64748b' }}>
            '00' frequency
          </p>
          <p
            className="font-mono font-bold text-lg"
            style={{
              color: trailingDigits.triggered ? '#dc2626' : '#22c55e',
              fontFamily: 'Courier New, monospace',
            }}
            aria-label={`Zero-zero trailing digit frequency: ${(trailingDigits.zeroZeroFrequency * 100).toFixed(2)}%`}
          >
            {(trailingDigits.zeroZeroFrequency * 100).toFixed(2)}%
          </p>
        </div>
        <div>
          <p className="text-xs" style={{ color: '#64748b' }}>Expected</p>
          <p className="font-mono font-bold text-lg" style={{ color: '#475569', fontFamily: 'Courier New, monospace' }}>
            1.00%
          </p>
        </div>
        <div>
          <p className="text-xs" style={{ color: '#64748b' }}>χ² Statistic</p>
          <p className="font-mono font-bold" style={{ color: 'var(--color-slate)', fontFamily: 'Courier New, monospace' }}>
            {trailingDigits.chiSquare.toFixed(2)}
          </p>
        </div>
      </div>

      {trailingDigits.distribution.length > 0 && (
        <div
          className="neu-inset p-2 rounded-xl"
          style={{ height: '140px' }} // Increased height to make room for thicker bars vertically
          aria-label="Trailing digit frequency distribution chart"
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -28, bottom: 4 }}>
              <XAxis
                dataKey="digit"
                tick={{ fontSize: 8, fill: '#475569' }}
                interval={3}
                axisLine={false}
                tickLine={false}
              />
              <YAxis 
                tick={{ fontSize: 8, fill: '#475569' }} 
                axisLine={false} 
                tickLine={false} 
              />
              <ReferenceLine y={1.0} stroke="#64748b" strokeDasharray="3 3" strokeWidth={1} />
              <Tooltip
                formatter={(v: number) => [`${v.toFixed(3)}%`, 'Frequency']}
                contentStyle={{
                  background: 'var(--bg-base)',
                  border: '1px solid var(--shadow-dark)',
                  borderRadius: '8px',
                  fontSize: '11px',
                }}
                cursor={{ fill: 'transparent' }}
              />
              <Bar 
                dataKey="frequency" 
                radius={20}
                barSize={14}
                background={(props: any) => {
                  const { x, y, width, height } = props;
                  return (
                    <foreignObject x={x} y={y - 4} width={width} height={height + 4}>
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
                {chartData.map((entry, i) => (
                  <Cell
                    key={i}
                    fill={entry.isZeroZero
                      ? (trailingDigits.triggered ? '#dc2626' : '#22c55e')
                      : 'rgba(100, 116, 139, 0.4)'}
                    style={{
                      filter: `drop-shadow(1px 2px 2px rgba(0, 0, 0, 0.3))` // Depth on the active bar
                    }}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
};

// ── Rule 3 Card ───────────────────────────────────────────────

const Rule3Card: React.FC<{ result: FabricationResult }> = ({ result }) => {
  const { velocityInjection } = result;

  return (
    <div className="card-neu-sm animate-fade-up" role="region" aria-label="Rule 3: Velocity Injection">
      <div className="flex items-start justify-between mb-2">
        <div>
          <h4 className="text-sm font-bold" style={{ color: 'var(--color-slate)' }}>
            Rule 3 — Velocity Injection
          </h4>
          <p className="text-xs" style={{ color: '#64748b', marginTop: '2px' }}>
            Identical postings on same date (count &gt; 3)
          </p>
        </div>
        <span className="pill pill-slate text-xs" style={{ fontSize: '0.65rem' }}>
          FAIS 410 §5.3
        </span>
      </div>

      <AlertBanner
        triggered={velocityInjection.triggered}
        rule="Velocity Injection"
        severity="CRITICAL"
      />

      {velocityInjection.triggered ? (
        <div>
          <div className="flex gap-4 mb-3">
            <div>
              <p className="text-xs" style={{ color: '#64748b' }}>Groups detected</p>
              <p className="font-mono font-bold text-xl" style={{ color: '#dc2626', fontFamily: 'Courier New, monospace' }}>
                {velocityInjection.groups.length}
              </p>
            </div>
            <div>
              <p className="text-xs" style={{ color: '#64748b' }}>Flagged entries</p>
              <p className="font-mono font-bold text-xl" style={{ color: '#dc2626', fontFamily: 'Courier New, monospace' }}>
                {velocityInjection.totalFlaggedEntries.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <div className="space-y-2" role="list" aria-label="Velocity injection groups">
            {velocityInjection.groups.slice(0, 5).map((group) => (
              <div
                key={group.key}
                className="p-2 rounded-lg"
                style={{
                  background: 'rgba(220, 38, 38, 0.06)',
                  border: '1px solid rgba(220, 38, 38, 0.15)',
                }}
                role="listitem"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: 'var(--color-slate)' }}>
                      {group.particulars}
                    </p>
                    <p className="text-xs" style={{ color: '#64748b' }}>
                      {group.date} · {group.side} · ₹{group.amount.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <span
                    className="font-mono font-bold text-sm flex-shrink-0"
                    style={{ color: '#dc2626' }}
                    aria-label={`${group.count} identical entries`}
                  >
                    ×{group.count}
                  </span>
                </div>
              </div>
            ))}
            {velocityInjection.groups.length > 5 && (
              <p className="text-xs text-center" style={{ color: '#475569' }}>
                +{velocityInjection.groups.length - 5} more groups
              </p>
            )}
          </div>

          <div
            className="mt-3 p-2 rounded text-xs"
            style={{
              background: 'rgba(220, 38, 38, 0.06)',
              color: '#991b1b',
              fontStyle: 'italic',
              border: '1px solid rgba(220, 38, 38, 0.15)',
            }}
            role="note"
          >
            FAIS 410 Para 5.3 — duplicate postings exceeding 3 instances flagged for inquiry.
          </div>
        </div>
      ) : (
        <p className="text-xs" style={{ color: '#475569' }}>
          No velocity injection pattern detected. All same-date identical postings ≤ 3.
        </p>
      )}
    </div>
  );
};

// ── Main Panel ────────────────────────────────────────────────

const FabricationHeuristicsPanel: React.FC = () => {
  const { analysisResult, appPhase } = useLedgerStore();
  const fabrication = analysisResult?.fabrication;

  if (!fabrication || appPhase !== 'READY') {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((r) => (
          <div key={r} className="card-neu-sm" style={{ minHeight: '160px' }}>
            <div className="skeleton mb-2" style={{ width: '60%', height: '32px' }} />
            <div className="skeleton" style={{ width: '100%', height: '80px' }} />
            <p className="text-xs mt-2" style={{ color: '#475569' }}>
              Rule {r} — awaiting ledger data
            </p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3" role="region" aria-label="Fabrication Heuristics Panel">
      <h3 className="heading-serif font-semibold text-sm" style={{ color: 'var(--color-slate)' }}>
        Fabrication Heuristics
      </h3>
      <Rule1Card result={fabrication} />
      <Rule2Card result={fabrication} />
      <Rule3Card result={fabrication} />
    </div>
  );
};

export default FabricationHeuristicsPanel;
