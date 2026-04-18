// ============================================================
// LedgerSpy — MADConformityGauge Component
// PRD Section 8.2 — SVG Semi-circle Tachometer
// ============================================================

import React, { useEffect, useRef } from 'react';
import type { BenfordResult } from '@/types';

interface Props {
  result: BenfordResult | null;
}

const RADIUS = 70;
const CX = 90;
const CY = 90;

// Zone boundaries (as angles from left=180° to right=0°)
// 0–50% health → left arc  (Crimson)   180–130°
// 50–70%       → mid arc   (Amber)     130–108°
// 70–100%      → right arc (Teal/Green) 108–0°

function polarToXY(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)];
}

function arcPath(
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string {
  const [sx, sy] = polarToXY(cx, cy, r, startDeg);
  const [ex, ey] = polarToXY(cx, cy, r, endDeg);
  const large = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  const sweep = endDeg > startDeg ? 0 : 1;
  return `M ${sx} ${sy} A ${r} ${r} 0 ${large} ${sweep} ${ex} ${ey}`;
}

function healthToAngle(healthPct: number): number {
  // 0% health → 180° (left), 100% health → 0° (right)
  return 180 - (Math.max(0, Math.min(100, healthPct)) / 100) * 180;
}

const MADConformityGauge: React.FC<Props> = ({ result }) => {
  const needleRef = useRef<SVGLineElement>(null);

  const healthPct = result?.ledgerHealthPct ?? 0;
  const mad = result?.mad ?? 0;
  const conformity = result?.conformityLevel ?? 'NONCONFORMITY';

  const needleAngle = healthToAngle(healthPct);

  useEffect(() => {
    if (needleRef.current) {
      needleRef.current.style.transition = 'none';
      needleRef.current.style.transform = `rotate(${needleAngle}deg)`;
      requestAnimationFrame(() => {
        if (needleRef.current) {
          needleRef.current.style.transition = 'transform 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)';
        }
      });
    }
  }, [needleAngle]);

  const conformityLabel: Record<string, string> = {
    CLOSE_CONFORMITY: 'Close Conformity',
    ACCEPTABLE_CONFORMITY: 'Acceptable',
    MARGINAL_CONFORMITY: 'Marginal',
    NONCONFORMITY: 'Nonconformity',
  };

  const conformityColor: Record<string, string> = {
    CLOSE_CONFORMITY: '#22c55e',
    ACCEPTABLE_CONFORMITY: '#f59e0b',
    MARGINAL_CONFORMITY: '#f59e0b',
    NONCONFORMITY: '#dc2626',
  };

  const gaugeColor = result?.gaugeColor ?? '#dc2626';

  const [nx, ny] = polarToXY(CX, CY, RADIUS - 8, needleAngle);

  return (
    <div className="flex flex-col items-center">
      <h3
        className="heading-serif font-semibold text-sm mb-2 text-center"
        style={{ color: 'var(--color-slate)' }}
      >
        Ledger Health
      </h3>

      <svg
        width="180"
        height="100"
        viewBox="0 0 180 100"
        role="img"
        aria-label={`Ledger health gauge: ${healthPct.toFixed(1)}% — ${conformityLabel[conformity]}`}
      >
        {/* Zone arcs */}
        {/* Crimson zone: 0–50% health = angles 180–90° */}
        <path
          d={arcPath(CX, CY, RADIUS, 180, 90)}
          fill="none"
          stroke="#dc2626"
          strokeWidth="14"
          strokeLinecap="butt"
          opacity="0.25"
        />
        {/* Amber zone: 50–70% = 90–54° */}
        <path
          d={arcPath(CX, CY, RADIUS, 90, 54)}
          fill="none"
          stroke="#f59e0b"
          strokeWidth="14"
          strokeLinecap="butt"
          opacity="0.25"
        />
        {/* Green zone: 70–100% = 54–0° */}
        <path
          d={arcPath(CX, CY, RADIUS, 54, 0)}
          fill="none"
          stroke="#22c55e"
          strokeWidth="14"
          strokeLinecap="butt"
          opacity="0.25"
        />

        {/* Filled arc up to health point */}
        {healthPct > 0 && (
          <path
            d={arcPath(CX, CY, RADIUS, 180, needleAngle)}
            fill="none"
            stroke={gaugeColor}
            strokeWidth="14"
            strokeLinecap="butt"
            style={{ transition: 'stroke-dasharray 1.2s ease' }}
          />
        )}

        {/* Zone labels */}
        <text x="8" y="96" fontSize="7" fill="#dc2626" fontFamily="Inter, sans-serif" fontWeight="600">0%</text>
        <text x="83" y="18" fontSize="7" fill="#f59e0b" fontFamily="Inter, sans-serif" fontWeight="600" textAnchor="middle">50%</text>
        <text x="168" y="96" fontSize="7" fill="#22c55e" fontFamily="Inter, sans-serif" fontWeight="600" textAnchor="end">100%</text>

        {/* Needle */}
        <line
          ref={needleRef}
          x1={CX}
          y1={CY}
          x2={nx}
          y2={ny}
          stroke="var(--color-slate)"
          strokeWidth="2.5"
          strokeLinecap="round"
          style={{
            transformOrigin: `${CX}px ${CY}px`,
            transform: `rotate(${needleAngle}deg)`,
            transition: 'transform 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
        />

        {/* Center dot */}
        <circle cx={CX} cy={CY} r="5" fill="var(--color-slate)" />
        <circle cx={CX} cy={CY} r="3" fill="var(--bg-base)" />
      </svg>

      {/* Labels */}
      <div className="text-center mt-1">
        <p
          className="font-mono text-base font-bold"
          style={{ color: gaugeColor, fontFamily: 'Courier New, monospace' }}
          aria-live="polite"
        >
          {mad.toFixed(4)}
        </p>
        <p className="text-xs font-semibold mt-0.5" style={{ color: conformityColor[conformity] }}>
          {conformityLabel[conformity]}
        </p>
        <p className="text-xs" style={{ color: '#475569' }}>
          {healthPct.toFixed(1)}% Health
        </p>
      </div>
    </div>
  );
};

export default MADConformityGauge;
