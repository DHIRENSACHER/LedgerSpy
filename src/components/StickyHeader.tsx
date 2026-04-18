// ============================================================
// LedgerSpy — StickyHeader Component
// PRD Section 7.3 — Component Hierarchy
// ============================================================

import React from 'react';
import TraceSearchBar from './TraceSearchBar';
import { useLedgerStore } from '@/store/ledger';

const StickyHeader: React.FC = () => {
  const { appPhase, reset } = useLedgerStore();
  const isReady = appPhase === 'READY';

  return (
    <header
      className="flex items-center justify-between px-6 py-3 z-50"
      style={{
        background: 'var(--bg-base)',
        boxShadow: '0 4px 12px var(--shadow-dark), 0 -2px 6px var(--shadow-light)',
        borderBottom: '1px solid rgba(195, 200, 207, 0.5)',
        minHeight: '60px',
      }}
      role="banner"
    >
      {/* Logo */}
      <div className="flex items-center gap-3">
        <div
          className="flex items-center justify-center w-9 h-9 rounded-lg"
          style={{ boxShadow: '3px 3px 6px var(--shadow-dark), -3px -3px 6px var(--shadow-light)' }}
          aria-hidden="true"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
            <path d="M12 2L2 7l10 5 10-5-10-5z" fill="var(--color-teal)" />
            <path d="M2 17l10 5 10-5" stroke="var(--color-teal)" strokeWidth="2" fill="none" />
            <path d="M2 12l10 5 10-5" stroke="var(--color-slate)" strokeWidth="2" fill="none" />
          </svg>
        </div>
        <div>
          <h1
            className="heading-serif font-bold leading-none"
            style={{ fontSize: '1.35rem', color: 'var(--color-slate)', letterSpacing: '-0.02em' }}
          >
            LedgerSpy
          </h1>
          <p className="text-xs font-medium" style={{ color: '#64748b', marginTop: '1px' }}>
            Forensic Audit Intelligence
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="flex-1 max-w-sm mx-8">
        <TraceSearchBar />
      </div>

      {/* FAIS Badge */}
      <div className="flex items-center gap-3">
        {isReady && (
          <button
            className="btn-neu"
            onClick={reset}
            aria-label="Load new ledger"
          >
            New Ledger
          </button>
        )}
        <div
          className="px-3 py-1 rounded-md text-xs font-semibold"
          style={{
            background: 'rgba(20, 184, 166, 0.1)',
            color: 'var(--color-teal)',
            border: '1px solid rgba(20, 184, 166, 0.3)',
            letterSpacing: '0.05em',
          }}
          aria-label="FAIS Compliance Status"
        >
          FAIS 410 · 310 · SA 500
        </div>
      </div>
    </header>
  );
};

export default StickyHeader;
