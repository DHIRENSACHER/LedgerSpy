// ============================================================
// LedgerSpy — StickyHeader Component
// PRD Section 7.3 — Component Hierarchy
// ============================================================

import React, { useEffect, useRef, useState } from 'react';
import TraceSearchBar from './TraceSearchBar';
import { useLedgerStore } from '@/store/ledger';
import iconLogo from '../assets/icon.webp';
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
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  useEffect(() => {
    if (isDarkMode) {
      document.body.classList.add('dark');
    } else {
      document.body.classList.remove('dark');
    }
  }, [isDarkMode]);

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
      className="flex items-center px-6 py-3 z-50"
      style={{
        background: 'var(--bg-base)',
        boxShadow: '0 4px 12px var(--shadow-dark), 0 -2px 6px var(--shadow-light)',
        borderBottom: '1px solid rgba(195, 200, 207, 0.5)',
        minHeight: '60px',
      }}
      role="banner"
    >
      {/* Logo */}
      <div 
        className="flex-1 flex items-center gap-3 cursor-pointer" 
        onClick={() => window.location.href = '/'}
        role="button"
        tabIndex={0}
      >
        <div
          className="flex items-center justify-center w-12 h-12 rounded-[14px]"
          style={{ 
            background: 'var(--bg-base)', 
            boxShadow: '4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light)' 
          }}
          aria-hidden="true"
        >
          <img src={iconLogo} alt="LedgerSpy Logo" width="28" height="28" style={{ objectFit: 'contain' }} />
        </div>
        <div className="flex flex-col justify-center">
          <h1
            className="font-bold leading-none select-none"
            style={{ 
              fontFamily: '"Playfair Display", Georgia, serif',
              fontSize: '1.45rem', 
              color: 'var(--color-slate)', 
              letterSpacing: '-0.02em',
              marginBottom: '2px'
            }}
          >
            LedgerSpy
          </h1>
          <p className="text-[11px] font-medium select-none" style={{ color: '#687588', letterSpacing: '0.01em' }}>
            Forensic Audit Intelligence
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="flex-[2] flex justify-center">
        <div className="w-full max-w-sm">
          <TraceSearchBar />
        </div>
      </div>

      <div className="flex-1 flex items-center justify-end gap-5">
        <button
          onClick={handleOpenRelationalRiskMapping}
          className="flex items-center gap-2 px-4 py-2.5 rounded-[12px] text-[13px] font-bold transition-all hover:scale-105 active:scale-95"
          style={{
            color: '#2563eb',
            background: 'var(--bg-base)',
            boxShadow: '4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light)'
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
            <circle cx="6" cy="6" r="2" fill="currentColor" />
            <circle cx="18" cy="6" r="2" fill="currentColor" />
            <circle cx="12" cy="18" r="2" fill="currentColor" />
            <path d="M7.7 7.1 10.6 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M16.3 7.1 13.4 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M8 6h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          Relational Risk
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
          className="flex items-center gap-2 px-4 py-2.5 rounded-[12px] text-[13px] font-bold transition-all hover:scale-105 active:scale-95"
          style={{ 
            color: isReady ? 'var(--color-teal)' : '#8b5cf6',
            background: 'var(--bg-base)',
            boxShadow: '4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light)'
          }}
          title={isReady ? 'Open Kaleidoscope' : 'Kaleidoscope (Demo)'}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
            <path d="M12 2 C7 2 3 6 3 12 S7 22 12 22" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round"/>
            <path d="M12 2 C17 2 21 6 21 12 S17 22 12 22" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.5"/>
            <circle cx="12" cy="7"  r="1.5" fill="currentColor"/>
            <circle cx="12" cy="17" r="1.5" fill="currentColor"/>
          </svg>
          Kaleidoscope
        </button>

        {/* Hamburger Menu Area */}
        <div className="relative">
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="w-10 h-10 flex flex-col justify-center items-center gap-1.5 rounded-[12px] transition-all duration-300"
            style={{
              background: 'var(--bg-base)',
              boxShadow: isMenuOpen 
                ? 'inset 3px 3px 6px var(--shadow-dark), inset -3px -3px 6px var(--shadow-light)'
                : '3px 3px 6px var(--shadow-dark), -3px -3px 6px var(--shadow-light)',
            }}
            aria-label="Navigation Menu"
            aria-expanded={isMenuOpen}
          >
            <span className={`block w-5 h-0.5 bg-slate-600 rounded-full transition-transform duration-300 ${isMenuOpen ? 'rotate-45 translate-y-[8px]' : ''}`} />
            <span className={`block w-5 h-0.5 bg-slate-600 rounded-full transition-opacity duration-300 ${isMenuOpen ? 'opacity-0' : 'opacity-100'}`} />
            <span className={`block w-5 h-0.5 bg-slate-600 rounded-full transition-transform duration-300 ${isMenuOpen ? '-rotate-45 -translate-y-[8px]' : ''}`} />
          </button>

          {isMenuOpen && (
            <div 
              className="absolute right-0 top-14 w-64 rounded-2xl flex flex-col overflow-hidden z-[100]"
              style={{
                background: 'var(--bg-base)',
                boxShadow: '6px 6px 12px var(--shadow-dark), -6px -6px 12px var(--shadow-light)',
                border: '1px solid rgba(195, 200, 207, 0.2)'
              }}
            >
              {isReady && (
                <button
                  className="w-full text-left px-4 py-3 text-sm font-semibold transition-colors hover:bg-slate-500/5"
                  style={{ color: 'var(--color-slate)', borderBottom: '1px solid rgba(195, 200, 207, 0.2)' }}
                  onClick={() => {
                    reset();
                    setIsMenuOpen(false);
                  }}
                >
               <span className="flex items-center gap-2">
                 <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                   <path d="M12 4v16m8-8H4" />
                 </svg>
                 Load New Ledger
               </span>
                </button>
              )}

              {/* Dark Mode Switch inside the menu */}
              <div 
                className="w-full px-4 py-3 flex items-center justify-between"
                style={{ borderBottom: '1px solid rgba(195, 200, 207, 0.2)' }}
              >
                <span className="text-sm font-semibold" style={{ color: 'var(--color-slate)' }}>
                  Dark Mode
                </span>
                <div 
                  className={`dark-mode-switch-track ${isDarkMode ? 'on' : ''}`}
                  onClick={() => setIsDarkMode(!isDarkMode)}
                  aria-label="Toggle Dark Mode"
                  role="switch"
                  aria-checked={isDarkMode}
                  style={{ transform: 'scale(0.85)', transformOrigin: 'right center' }}
                >
                  <div className="dark-mode-switch-thumb" />
                </div>
              </div>

              <div 
                className="w-full px-4 py-3 flex items-center justify-between"
                style={{ background: 'rgba(20, 184, 166, 0.05)' }}
              >
                <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--color-slate)' }}>
                  Compliance
                </span>
                <span className="px-2 py-1 ml-2 rounded text-[10px] font-bold whitespace-nowrap" style={{ background: 'var(--color-teal)', color: '#fff' }}>
                  FAIS 410 · 310 · SA 500
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default StickyHeader;
