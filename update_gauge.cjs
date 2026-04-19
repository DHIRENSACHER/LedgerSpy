const fs = require('fs');

const path = 'src/components/ExplainableRiskSidebar.tsx';
let code = fs.readFileSync(path, 'utf8');

const regex = /const CircularGauge: React\.FC<CircularGaugeProps> = \(\{ score, size = 100, bgSize \}\) => \{[\s\S]*?return \([\s\S]*?\n\};\n/g;

const newGauge = `const CircularGauge: React.FC<CircularGaugeProps> = ({ score, size = 150 }) => {
  // We use the same size for the whole component, ignoring bgSize for the unified 3D layout.
  const outerSize = size;
  const trackSize = size * 0.9;
  const strokeWidth = size * 0.07;
  const radius = (trackSize / 2) - (strokeWidth / 2);
  const centerSize = trackSize - (strokeWidth * 3);
  
  const circumference = 2 * Math.PI * radius;
  const activeLength = Math.max(0.001, score / 100) * circumference;

  const color =
    score >= 71 ? '#dc2626' : score >= 41 ? '#f59e0b' : score > 0 ? '#14b8a6' : '#22c55e';

  const label =
    score >= 71 ? 'CRITICAL' : score >= 41 ? 'ELEVATED' : score > 0 ? 'LOW-MOD' : 'CLEAN';

  return (
    <div
      className="relative flex items-center justify-center rounded-full transition-all duration-300"
      style={{ 
        width: outerSize, 
        height: outerSize, 
        background: 'var(--bg-base)',
        boxShadow: '8px 8px 16px var(--shadow-dark), -8px -8px 16px var(--shadow-light)'
      }}
      role="img"
      aria-label={\`Risk Score: \${score}/100 — \${label}\`}
    >
      {/* Sunken Track */}
      <div 
        className="absolute flex items-center justify-center rounded-full"
        style={{ 
          width: trackSize, 
          height: trackSize,
          background: 'var(--bg-base)',
          boxShadow: 'inset 6px 6px 12px var(--shadow-dark), inset -6px -6px 12px var(--shadow-light)'
        }}
      >
        <svg 
          width={trackSize} 
          height={trackSize} 
          aria-hidden="true" 
          className="absolute z-10 rotate-[-90deg]"
        >
          {/* We don't need a background track circle because the sunken inset handles the visual track */}
          {/* Score arc */}
          <circle
            cx={trackSize / 2}
            cy={trackSize / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={circumference - activeLength}
            strokeLinecap="round"
            style={{ 
              transition: 'stroke-dashoffset 1.2s cubic-bezier(0.34, 1.56, 0.64, 1), stroke 0.4s ease',
            }}
          />
        </svg>

        {/* Raised Center */}
        <div 
          className="absolute text-center z-20 flex flex-col items-center justify-center rounded-full" 
          style={{ 
            width: centerSize, 
            height: centerSize, 
            background: 'var(--bg-base)',
            boxShadow: '6px 6px 12px var(--shadow-dark), -6px -6px 12px var(--shadow-light)'
          }}
        >
          <p
            className="font-bold leading-none tracking-tighter"
            style={{
              fontSize: \`\${size * 0.28}px\`,
              color: 'var(--color-slate)',
              fontFamily: 'Inter, system-ui, sans-serif'
            }}
            aria-hidden="true"
          >
            {score}
          </p>
          <p 
            className="font-black mt-1 uppercase" 
            style={{ 
              color: '#64748b', 
              fontSize: \`\${size * 0.085}px\`,
              letterSpacing: '0.05em' 
            }} 
            aria-hidden="true"
          >
            {label}
          </p>
        </div>
      </div>
    </div>
  );
};
`

code = code.replace(regex, newGauge);
fs.writeFileSync(path, code);
