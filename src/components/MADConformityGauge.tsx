// ============================================================
// LedgerSpy — MADConformityGauge Component
// PRD Section 8.2 — SVG Semi-circle Tachometer
// ============================================================

import React from 'react';
import type { BenfordResult } from '@/types';

interface Props {
  result: BenfordResult | null;
}

const RADIUS = 65;
const CX = 100;
const CY = 100;

// Polar to XY coordinate conversion
function polarToXY(cx: number, cy: number, r: number, angleDeg: number): [number, number] {
  const rad = (angleDeg * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)];
}

// Generate SVG arc path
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
  const clampedHealth = Math.max(0, Math.min(100, healthPct));
  if (clampedHealth === 0) return 180;
  if (clampedHealth === 100) return 0;
  return 180 - (clampedHealth / 100) * 180;
}

const MADConformityGauge: React.FC<Props> = ({ result }) => {
  const healthPct = result?.ledgerHealthPct ?? 0;
  const mad = result?.mad ?? 0;
  const conformity = result?.conformityLevel ?? 'NONCONFORMITY';

  // 0% health = 180deg (left), 100% health = 0deg (right)
  const needleAngle = healthToAngle(healthPct);

  const conformityLabel: Record<string, string> = {
    CLOSE_CONFORMITY: 'Close Conformity',
    ACCEPTABLE_CONFORMITY: 'Acceptable Conformity',
    MARGINAL_CONFORMITY: 'Marginal Conformity',
    NONCONFORMITY: 'Nonconformity',
  };

  // Calculate needle tip
  // Needle points outwards. We'll draw it with a polygon for the tapered shape
  // Let the container's center be 0,0 for easier rotation
  
  return (
    <div className="flex flex-col items-center justify-center p-4 rounded-[20px] shadow-neu-inset relative overflow-hidden" 
         style={{ width: '100%', maxWidth: '240px', margin: '0 auto', background: 'var(--bg-base)', boxShadow: '6px 6px 12px var(--shadow-dark), -6px -6px 12px var(--shadow-light)' }}>
      
      <div className="relative" style={{ width: '200px', height: '140px' }}>
        <svg
          width="200"
          height="140"
          viewBox="0 0 200 140"
          role="img"
          className="overflow-visible"
        >
          <defs>
            {/* INSET SHADOW FILTER FOR ARC TRACKS */}
            <filter id="gaugeInsetShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feOffset dx="2" dy="2"/>
              <feGaussianBlur stdDeviation="3" result="offset-blur"/>
              <feComposite operator="out" in="SourceGraphic" in2="offset-blur" result="inverse"/>
              <feFlood floodColor="black" floodOpacity="0.4" result="color"/>
              <feComposite operator="in" in="color" in2="inverse" result="shadow"/>
              <feComposite operator="over" in="shadow" in2="SourceGraphic"/>
            </filter>

            {/* METALLIC DIAL GRADIENTS */}
            <linearGradient id="metalOuter" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#e5e9ef"/>
              <stop offset="50%" stopColor="#d1d6de"/>
              <stop offset="100%" stopColor="#b4b9c1"/>
            </linearGradient>
            
            <linearGradient id="metalInner" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#c5cad2"/>
              <stop offset="50%" stopColor="#dfe4ea"/>
              <stop offset="100%" stopColor="#f2f5f9"/>
            </linearGradient>

            <linearGradient id="metalCenter" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#878e99"/>
              <stop offset="50%" stopColor="#686e7a"/>
              <stop offset="100%" stopColor="#4a505a"/>
            </linearGradient>

            {/* Drop shadow for the metallic dial */}
            <filter id="dialShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="#9ba1aa" floodOpacity="0.6"/>
            </filter>

            {/* Inner shadow for the center hole matching the dark needle */}
            <filter id="centerHoleShadow">
              <feDropShadow dx="1" dy="1" stdDeviation="1.5" floodColor="black" floodOpacity="0.5"/>
            </filter>

            {/* Drop shadow for the needle */}
            <filter id="needleShadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="2" dy="4" stdDeviation="3" floodColor="#1e293b" floodOpacity="0.4"/>
            </filter>
          </defs>

          {/* BACKGROUND ARCS WITH INSET SHADOW */}
          <g filter="url(#gaugeInsetShadow)">
            {/* Red zone: 0–50% health = 180°–90° */}
            <path
              d={arcPath(CX, CY, RADIUS, 180, 90)}
              fill="none"
              stroke="#b91c1c"
              strokeWidth="16"
              strokeLinecap="butt"
            />
            {/* Amber/Tan zone: 50–80% health = 90°–36° */}
            <path
              d={arcPath(CX, CY, RADIUS, 90, 36)}
              fill="none"
              stroke="#dcb27b"
              strokeWidth="16"
              strokeLinecap="butt"
            />
            {/* Green zone: 80–100% health = 36°–0° */}
            <path
              d={arcPath(CX, CY, RADIUS, 36, 0)}
              fill="none"
              stroke="#9cd0a3"
              strokeWidth="16"
              strokeLinecap="butt"
            />
          </g>

          {/* ZONE LABELS */}
          <text x="35" y="118" fontSize="11" fill="#b91c1c" fontFamily="var(--font-data)" fontWeight="bold" textAnchor="middle">0%</text>
          <text x="100" y="20" fontSize="11" fill="#dcb27b" fontFamily="var(--font-data)" fontWeight="bold" textAnchor="middle">50%</text>
          <text x="165" y="118" fontSize="11" fill="#22c55e" fontFamily="var(--font-data)" fontWeight="bold" textAnchor="middle">100%</text>

          {/* CENTRAL DIAL WITH METALLIC EFFECT */}
          <g transform={`translate(${CX}, ${CY})`}>
            {/* Outer depressed area around dial */}
            <circle cx="0" cy="0" r="46" fill="var(--bg-base)" />
            <circle cx="0" cy="0" r="46" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="1" />
            <circle cx="0" cy="0" r="45" fill="none" stroke="rgba(0,0,0,0.1)" strokeWidth="2" />
            
            {/* Tick marks on outer depressed area */}
            {Array.from({ length: 21 }).map((_, i) => {
              const tickAngle = 180 - (i * 9);
              const [tx1, ty1] = polarToXY(0, 0, 36, tickAngle);
              const [tx2, ty2] = polarToXY(0, 0, 42, tickAngle);
              return (
                <line 
                  key={i} 
                  x1={tx1} y1={ty1} x2={tx2} y2={ty2} 
                  stroke="rgba(0,0,0,0.15)" strokeWidth="1.5" 
                  strokeLinecap="round" 
                />
              );
            })}

            {/* Raised Multi-layered Metallic Hub */}
            <circle cx="0" cy="0" r="32" fill="url(#metalOuter)" filter="url(#dialShadow)" />
            {/* Inner ridge */}
            <circle cx="0" cy="0" r="26" fill="url(#metalInner)" />
            {/* Fine line detail */}
            <circle cx="0" cy="0" r="25.5" fill="none" stroke="rgba(0,0,0,0.15)" strokeWidth="0.5" />
            
            {/* Rotating dark needle mechanism */}
            <g 
              style={{
                transform: `rotate(${-needleAngle}deg)`,
                transition: 'transform 1.2s cubic-bezier(0.34, 1.56, 0.64, 1)',
              }}
            >
              {/* The needle blade itself */}
              <polygon 
                points="0,-4 75,-2 75,2 0,4" 
                fill="#2e343d" 
                filter="url(#needleShadow)"
              />
              {/* Detailed needle center cap / pivot */}
              <circle cx="0" cy="0" r="12" fill="#2e343d" filter="url(#needleShadow)" />
              <circle cx="0" cy="0" r="8" fill="#1b1e24" />
              <circle cx="0" cy="0" r="4" fill="#111317" />
              {/* Cutout line on the needle */}
              <line x1="12" y1="0" x2="35" y2="0" stroke="rgba(0,0,0,0.3)" strokeWidth="1.5" />
            </g>
          </g>
        </svg>
      </div>

      {/* Typography - Placed below exactly like the reference */}
      <div className="flex flex-col items-center justify-center mt-2 pb-2">
        <h2
          className="font-bold tracking-tight mb-1"
          style={{
            fontSize: '32px',
            lineHeight: '1',
            color: '#8e1616', // Dark red from reference
            fontFamily: 'var(--font-data)'
          }}
        >
          {mad.toFixed(3)}%
        </h2>        <p 
          className="font-bold" 
          style={{ 
            fontSize: '18px', 
            color: '#a31d1d', // Slightly brighter red
            letterSpacing: '-0.02em',
            margin: '4px 0 2px 0'
          }}
        >
          {conformityLabel[conformity]}
        </p>
        <p className="text-sm font-medium" style={{ color: '#687588' }}>
          {healthPct.toFixed(1)}% Health
        </p>
      </div>
      
    </div>
  );
};

export default MADConformityGauge;
