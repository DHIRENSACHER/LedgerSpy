// ============================================================
// LedgerSpy — TraceSearchBar Component
// PRD Section 7.3 — Transaction ID lookup
// ============================================================

import React, { useCallback } from 'react';
import { useLedgerStore } from '@/store/ledger';

const TraceSearchBar: React.FC = () => {
  const { traceSearchQuery, setTraceSearchQuery } = useLedgerStore();

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setTraceSearchQuery(e.target.value);
    },
    [setTraceSearchQuery]
  );

  const handleClear = useCallback(() => {
    setTraceSearchQuery('');
  }, [setTraceSearchQuery]);

  return (
    <div className="relative flex items-center">
      <svg
        className="absolute left-3 pointer-events-none"
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#94a3b8"
        strokeWidth="2"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <path d="M21 21l-4.35-4.35" />
      </svg>
      <input
        type="search"
        className="input-neu pl-8 pr-8"
        placeholder="Trace transaction by ID or particulars..."
        value={traceSearchQuery}
        onChange={handleChange}
        aria-label="Trace search — enter transaction ID or particulars"
        autoComplete="off"
        spellCheck={false}
      />
      {traceSearchQuery && (
        <button
          className="absolute right-3 p-0"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
          onClick={handleClear}
          aria-label="Clear search"
          type="button"
        >
          ✕
        </button>
      )}
    </div>
  );
};

export default TraceSearchBar;
