import React from 'react';
import iconLogo from '../assets/icon.webp';

interface Props {
  onLaunch: () => void;
}

const FEATURES = [
  {
    title: "Digital Frequency Profiler",
    desc: "Nigrini's Benford Law analysis for detecting numerical anomalies and statistical deviations.",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3v18h18" />
        <path d="M18 17V9" />
        <path d="M13 17V5" />
        <path d="M8 17v-3" />
      </svg>
    )
  },
  {
    title: "Fabrication Heuristics",
    desc: "Identify rounding evasion, threshold manipulation, and synthetic trailing digit clustering.",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    )
  },
  {
    title: "Nexus Relational Map",
    desc: "Bipartite graph visualization exposing high-risk, multi-hop entity relationships.",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
      </svg>
    )
  },
  {
    title: "Fuzzy Entity Matrix",
    desc: "Advanced Levenshtein distance matching to uncover sophisticated duplicate entities.",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    )
  },
  {
    title: "Outlier Scatter Plot",
    desc: "Isolation Forest machine learning algorithms to pinpoint multidimensional transaction anomalies.",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="10" r="3" />
        <path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662" />
      </svg>
    )
  },
  {
    title: "Explainable AI Risk",
    desc: "Composite risk scoring powered by local LLMs producing FAIS-compliant forensic narratives.",
    icon: (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.44l-2.3-9.14A2.5 2.5 0 0 1 7.16 7h2.34" />
        <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96-.44l2.3-9.14A2.5 2.5 0 0 0 16.84 7h-2.34" />
      </svg>
    )
  }
];

const LandingPage: React.FC<Props> = ({ onLaunch }) => {
  return (
    <div className="h-screen w-screen overflow-y-auto bg-[var(--bg-base)] text-[var(--color-slate)] flex flex-col relative" style={{ scrollBehavior: 'smooth' }}>
      
      {/* Abstract Animated Background Vectors */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 flex items-center justify-center opacity-20">
        <div className="absolute w-[800px] h-[800px] rounded-full border-[1px] border-[var(--color-teal)] opacity-10 animate-[spin_40s_linear_infinite]" style={{ borderStyle: 'dashed' }}></div>
        <div className="absolute w-[600px] h-[600px] rounded-full border-[2px] border-[var(--color-slate)] opacity-5 animate-[spin_30s_linear_infinite_reverse]"></div>
        <div className="absolute w-[1000px] h-[1000px] bg-[radial-gradient(circle,var(--color-teal)_0%,transparent_50%)] opacity-5 top-[-20%] left-[-10%]"></div>
        <div className="absolute w-[1200px] h-[1200px] bg-[radial-gradient(circle,var(--color-crimson)_0%,transparent_50%)] opacity-5 bottom-[-30%] right-[-20%]"></div>
      </div>

      <div className="relative z-10 flex flex-col items-center max-w-6xl mx-auto w-full px-6 pt-24 pb-32">
        
        {/* Header Section */}
        <div className="text-center animate-fade-up max-w-3xl">
          <div className="inline-flex items-center justify-center gap-2 mb-6 px-4 py-1.5 rounded-full bg-[rgba(20,184,166,0.1)] border border-[rgba(20,184,166,0.3)] text-[var(--color-teal)] text-xs font-bold tracking-widest uppercase shadow-[4px_4px_10px_var(--shadow-dark),-4px_-4px_10px_var(--shadow-light)]">
            <span className="w-2 h-2 rounded-full bg-[var(--color-teal)] animate-pulse-green"></span>
            System Ready
          </div>
          <div className="flex justify-center mb-6">
            <img src={iconLogo} alt="LedgerSpy Logo" width="80" height="80" style={{ objectFit: 'contain', filter: 'drop-shadow(4px 4px 8px var(--shadow-dark)) drop-shadow(-4px -4px 8px var(--shadow-light))' }} />
          </div>
          <h1 className="text-6xl md:text-8xl font-black mb-6 tracking-tighter" style={{ fontFamily: 'var(--font-heading)', textShadow: '4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light)' }}>
            Ledger<span className="text-[var(--color-teal)]">Spy</span>
          </h1>
          <p className="text-lg md:text-xl font-medium leading-relaxed text-[#475569] mb-12" style={{ textShadow: '1px 1px 2px var(--shadow-light)' }}>
            The ultimate automated forensic audit intelligence platform. 
            Deploy deterministic algorithms, unsupervised machine learning, and explainable AI 
            to uncover anomalous traces, systemic fabrication, and high-risk ledgers in seconds.
          </p>
          
          <button 
            onClick={onLaunch}
            className="neu-raised btn-teal text-lg px-10 py-5 rounded-full transition-transform hover:scale-105 group relative overflow-hidden"
            style={{ borderRadius: '999px' }}
          >
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out"></div>
            <span className="relative z-10 flex items-center gap-3">
              Initialize Investigation
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="group-hover:translate-x-1 transition-transform">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </span>
          </button>
        </div>

        {/* Cyber-Grid Divider */}
        <div className="w-full h-px mt-24 mb-20 relative bg-[rgba(195,200,207,0.4)] shadow-[0_1px_2px_var(--shadow-light)]">
           <div className="absolute left-1/2 -translate-x-1/2 -top-3 neu-inset bg-[var(--bg-base)] px-4 py-1 rounded-full text-xs font-bold text-[#475569] tracking-widest uppercase">
             Forensic Arsenal
           </div>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 w-full animate-fade-up" style={{ animationDelay: '0.15s', animationFillMode: 'both' }}>
          {FEATURES.map((feature, idx) => (
            <div key={idx} className="card-neu flex flex-col group hover:-translate-y-2 transition-all duration-300 relative overflow-hidden">
              {/* Subtle hover glow */}
              <div className="absolute -inset-2 bg-gradient-to-br from-[var(--color-teal)] to-[var(--color-slate)] opacity-0 group-hover:opacity-[0.03] blur-xl transition-opacity duration-500 rounded-xl"></div>
              
              <div className="flex items-center gap-4 mb-4 relative z-10">
                <div className="flex items-center justify-center w-12 h-12 rounded-xl neu-inset text-[var(--color-teal)] group-hover:text-[var(--color-slate)] transition-colors">
                  {feature.icon}
                </div>
                <h3 className="font-bold text-lg leading-tight text-[var(--color-slate)] font-serif" style={{ fontFamily: 'var(--font-heading)' }}>
                  {feature.title}
                </h3>
              </div>
              <p className="text-sm text-[#475569] leading-relaxed relative z-10 flex-1">
                {feature.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Bottom CTA & Footer */}
        <div className="mt-32 text-center animate-fade-up w-full" style={{ animationDelay: '0.3s', animationFillMode: 'both' }}>
          <div className="neu-inset rounded-3xl p-12 max-w-4xl mx-auto relative overflow-hidden">
             <div className="absolute -right-20 -bottom-20 w-64 h-64 bg-[var(--color-teal)] opacity-5 blur-3xl rounded-full"></div>
             
             <h2 className="text-3xl md:text-4xl font-bold mb-6" style={{ fontFamily: 'var(--font-heading)' }}>
               Ready to enforce FAIS Compliance?
             </h2>
             <p className="text-[#475569] mb-8 max-w-2xl mx-auto">
               Stop relying on manual sampling. Ingest your raw T-Account exports and instantly map the invisible threads of systemic risk.
             </p>
             <button 
                onClick={onLaunch}
                className="btn-neu px-8 py-4 rounded-xl font-bold hover:text-[var(--color-teal)] transition-colors border border-[rgba(195,200,207,0.2)]"
              >
                Access Dashboard Workspace
              </button>
          </div>
          
          <p className="mt-16 text-xs font-mono text-[#475569] tracking-widest uppercase">
            // LedgerSpy Core Protocol V1.0.0 // Confidential Audit Environment
          </p>
        </div>

      </div>
    </div>
  );
};

export default LandingPage;
