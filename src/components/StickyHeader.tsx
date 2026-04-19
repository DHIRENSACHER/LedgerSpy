// ============================================================
// LedgerSpy — StickyHeader Component
// PRD Section 7.3 — Component Hierarchy
// ============================================================

import React, { useEffect, useRef } from 'react';
import TraceSearchBar from './TraceSearchBar';
import { useLedgerStore } from '@/store/ledger';
import {
  clearKaleidoscopePayload,
  syncKaleidoscopePayload,
  KALEIDOSCOPE_URL,
} from '@/lib/kaleidoscope';

const RELATIONAL_RISK_MAPPING_URL = 'http://localhost:5174';
const AI_MEMO_ASSISTANT_URL = 'http://localhost:5175';

const StickyHeader: React.FC = () => {
  const { appPhase, reset, analysisResult, tAccount } = useLedgerStore();
  const isReady = appPhase === 'READY';

  // Pre-write payload to localStorage the moment analysis completes so the
  // button click is instant and can never race against a large serialisation.
  const wroteForPhase = useRef<string>('');
  useEffect(() => {
    if (isReady && analysisResult && tAccount && wroteForPhase.current !== 'READY') {
      wroteForPhase.current = 'READY';
      syncKaleidoscopePayload(analysisResult, tAccount);
    }
    if (!isReady) {
      wroteForPhase.current = '';
      clearKaleidoscopePayload();
    }
  }, [isReady, analysisResult, tAccount]);

  const handleOpenKaleidoscope = () => {
    if (!isReady || !analysisResult || !tAccount) {
      // No real data — clear key so kaleidoscope uses built-in demo
      clearKaleidoscopePayload();
    } else {
      syncKaleidoscopePayload(analysisResult, tAccount);
    }
    window.open(KALEIDOSCOPE_URL, '_blank', 'noopener');
  };

  const handleOpenRelationalRiskMapping = () => {
    window.open(RELATIONAL_RISK_MAPPING_URL, '_blank', 'noopener');
  };

  const handleOpenAiMemoAssistant = () => {
    window.open(AI_MEMO_ASSISTANT_URL, '_blank', 'noopener');
  };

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
        <button
          onClick={handleOpenRelationalRiskMapping}
          title="Open Relational Risk Mapping"
          aria-label="Open Relational Risk Mapping"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.35rem 0.85rem',
            borderRadius: '6px',
            border: '1px solid rgba(37,99,235,0.35)',
            background: 'rgba(37,99,235,0.06)',
            color: '#2563eb',
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: '0.68rem',
            fontWeight: 500,
            letterSpacing: '0.04em',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            whiteSpace: 'nowrap',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 0 16px rgba(37,99,235,0.2)';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.boxShadow = 'none';
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
            <circle cx="6" cy="6" r="2" fill="currentColor" />
            <circle cx="18" cy="6" r="2" fill="currentColor" />
            <circle cx="12" cy="18" r="2" fill="currentColor" />
            <path d="M7.7 7.1 10.6 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M16.3 7.1 13.4 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M8 6h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          Relational Risk Mapping
        </button>
        <button
          onClick={handleOpenAiMemoAssistant}
          title="Open AI Memo Assistant"
          aria-label="Open AI Memo Assistant"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.35rem 0.85rem',
            borderRadius: '6px',
            border: '1px solid rgba(245,158,11,0.35)',
            background: 'rgba(245,158,11,0.08)',
            color: '#d97706',
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: '0.68rem',
            fontWeight: 500,
            letterSpacing: '0.04em',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            whiteSpace: 'nowrap',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.boxShadow = '0 0 16px rgba(245,158,11,0.22)';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.boxShadow = 'none';
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="currentColor" strokeWidth="1.8" />
            <polyline points="14 2 14 8 20 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="8" y1="13" x2="16" y2="13" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="8" y1="17" x2="13" y2="17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          AI Memo Assistant
        </button>
        <button
          onClick={handleOpenKaleidoscope}
          title={isReady ? 'Open 3D anomaly visualization with your ledger data' : 'Open visualization with demo data'}
          aria-label="Open Temporal Anomaly Kaleidoscope"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            padding: '0.35rem 0.85rem',
            borderRadius: '6px',
            border: `1px solid ${isReady ? 'rgba(0,255,209,0.55)' : 'rgba(108,99,255,0.35)'}`,
            background: isReady
              ? 'rgba(0,255,209,0.07)'
              : 'rgba(108,99,255,0.06)',
            color: isReady ? 'var(--color-teal)' : '#9b95ff',
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: '0.68rem',
            fontWeight: 500,
            letterSpacing: '0.04em',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
            boxShadow: isReady
              ? '0 0 14px rgba(0,255,209,0.12)'
              : 'none',
            whiteSpace: 'nowrap',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.boxShadow = isReady
              ? '0 0 22px rgba(0,255,209,0.28)'
              : '0 0 16px rgba(108,99,255,0.2)';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.boxShadow = isReady
              ? '0 0 14px rgba(0,255,209,0.12)'
              : 'none';
          }}
        >
          {/* Helix icon */}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
            <path d="M12 2 C7 2 3 6 3 12 S7 22 12 22" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round"/>
            <path d="M12 2 C17 2 21 6 21 12 S17 22 12 22" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.5"/>
            <circle cx="12" cy="7"  r="1.5" fill="currentColor"/>
            <circle cx="12" cy="17" r="1.5" fill="currentColor"/>
          </svg>
          Kaleidoscope{isReady ? '' : ' (Demo)'}
        </button>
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
