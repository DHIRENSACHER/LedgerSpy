// ============================================================
// LedgerSpy — FuzzyEntityMatrix Component
// PRD Section 7.3 — Entity pair similarity scores
// ============================================================

import React, { useState } from 'react';
import { useLedgerStore } from '@/store/ledger';
import type { EntityMatch } from '@/types';

const MATCH_TYPE_LABELS: Record<EntityMatch['matchType'], string> = {
  EXACT: 'Exact Duplicate',
  NEAR_DUPLICATE: 'Near Duplicate',
  PHONETIC: 'Phonetic Match',
};

const MATCH_TYPE_COLORS: Record<EntityMatch['matchType'], string> = {
  EXACT: '#dc2626',
  NEAR_DUPLICATE: '#f59e0b',
  PHONETIC: '#14b8a6',
};

interface SimilarityBarProps {
  score: number;
}

const SimilarityBar: React.FC<SimilarityBarProps> = ({ score }) => {
  const color = score >= 0.98 ? '#dc2626' : score >= 0.92 ? '#f59e0b' : '#14b8a6';
  return (
    <div className="flex items-center gap-2">
      <div
        className="flex-1"
        style={{
          height: '6px',
          background: 'rgba(195, 200, 207, 0.4)',
          borderRadius: '99px',
          boxShadow: 'inset 1px 1px 2px var(--shadow-dark), inset -1px -1px 2px var(--shadow-light)',
        }}
        role="presentation"
      >
        <div
          style={{
            width: `${score * 100}%`,
            height: '100%',
            background: color,
            borderRadius: '99px',
            transition: 'width 0.6s ease',
          }}
          role="meter"
          aria-valuenow={Math.round(score * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Similarity: ${(score * 100).toFixed(1)}%`}
        />
      </div>
      <span
        className="font-mono text-xs font-bold"
        style={{ color, minWidth: '36px', fontFamily: 'Courier New, monospace' }}
      >
        {(score * 100).toFixed(1)}%
      </span>
    </div>
  );
};

const FuzzyEntityMatrix: React.FC = () => {
  const { analysisResult, appPhase } = useLedgerStore();
  const [filter, setFilter] = useState<EntityMatch['matchType'] | 'ALL'>('ALL');

  const matches = analysisResult?.entityMatches ?? [];

  const filtered =
    filter === 'ALL' ? matches : matches.filter((m) => m.matchType === filter);

  const counts = {
    EXACT: matches.filter((m) => m.matchType === 'EXACT').length,
    NEAR_DUPLICATE: matches.filter((m) => m.matchType === 'NEAR_DUPLICATE').length,
    PHONETIC: matches.filter((m) => m.matchType === 'PHONETIC').length,
  };

  if (appPhase !== 'READY') {
    return (
      <div className="card-neu-sm" style={{ minHeight: '200px' }}>
        <div className="skeleton mb-3" style={{ width: '60%', height: '16px' }} />
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: '40px' }} />
          ))}
        </div>
        <p className="text-xs mt-3" style={{ color: '#94a3b8' }}>
          Awaiting ledger data for fuzzy entity matching
        </p>
      </div>
    );
  }

  return (
    <div role="region" aria-label="Fuzzy Entity Matching Matrix">
      <div className="flex items-center justify-between mb-3">
        <h3 className="heading-serif font-semibold text-sm" style={{ color: 'var(--color-slate)' }}>
          Fuzzy Entity Matrix
        </h3>
        <span className="text-xs" style={{ color: '#94a3b8' }}>
          Jaro-Winkler similarity
        </span>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-3" role="tablist" aria-label="Entity match type filter">
        {(['ALL', 'EXACT', 'NEAR_DUPLICATE', 'PHONETIC'] as const).map((f) => {
          const count = f === 'ALL' ? matches.length : counts[f];
          const isActive = filter === f;
          return (
            <button
              key={f}
              role="tab"
              aria-selected={isActive}
              className="text-xs px-2.5 py-1 rounded-lg font-semibold transition-all"
              style={{
                background: isActive ? 'var(--color-teal)' : 'var(--bg-base)',
                color: isActive ? 'white' : '#64748b',
                boxShadow: isActive
                  ? '2px 2px 4px rgba(20, 184, 166, 0.3)'
                  : '2px 2px 4px var(--shadow-dark), -2px -2px 4px var(--shadow-light)',
                border: 'none',
                cursor: 'pointer',
              }}
              onClick={() => setFilter(f)}
            >
              {f === 'ALL' ? 'All' : f === 'NEAR_DUPLICATE' ? 'Near Dup.' : f.charAt(0) + f.slice(1).toLowerCase()}
              {' '}({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div
          className="flex items-center justify-center rounded-xl"
          style={{
            height: '120px',
            background: 'rgba(34, 197, 94, 0.06)',
            border: '1px solid rgba(34, 197, 94, 0.2)',
          }}
          role="status"
        >
          <div className="text-center">
            <p className="text-sm font-semibold" style={{ color: '#22c55e' }}>
              {matches.length === 0
                ? '✓ No similar entity names detected'
                : `✓ No ${filter.toLowerCase().replace('_', ' ')} matches`}
            </p>
            <p className="text-xs mt-1" style={{ color: '#94a3b8' }}>
              Entity names show sufficient differentiation
            </p>
          </div>
        </div>
      ) : (
        <div
          className="space-y-2 overflow-y-auto"
          style={{ maxHeight: '280px' }}
          role="list"
          aria-label="Entity similarity matches"
        >
          {filtered.map((match, i) => (
            <div
              key={i}
              className="p-3 rounded-lg animate-slide-in"
              style={{
                background: 'var(--bg-base)',
                boxShadow: '2px 2px 5px var(--shadow-dark), -2px -2px 5px var(--shadow-light)',
                borderLeft: `3px solid ${MATCH_TYPE_COLORS[match.matchType]}`,
              }}
              role="listitem"
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className="text-xs font-semibold truncate"
                      style={{ color: 'var(--color-slate)' }}
                      title={match.entity1}
                    >
                      {match.entity1}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-xs"
                      style={{ color: '#94a3b8', fontSize: '0.65rem' }}
                      aria-hidden="true"
                    >
                      ↔
                    </span>
                    <span
                      className="text-xs font-semibold truncate"
                      style={{ color: 'var(--color-slate)' }}
                      title={match.entity2}
                    >
                      {match.entity2}
                    </span>
                  </div>
                </div>
                <span
                  className="pill flex-shrink-0"
                  style={{
                    color: MATCH_TYPE_COLORS[match.matchType],
                    background: `${MATCH_TYPE_COLORS[match.matchType]}15`,
                    border: `1px solid ${MATCH_TYPE_COLORS[match.matchType]}30`,
                    fontSize: '0.65rem',
                    padding: '2px 6px',
                  }}
                  aria-label={`Match type: ${MATCH_TYPE_LABELS[match.matchType]}`}
                >
                  {MATCH_TYPE_LABELS[match.matchType]}
                </span>
              </div>
              <SimilarityBar score={match.similarityScore} />
            </div>
          ))}
        </div>
      )}

      {filtered.length > 0 && (
        <p className="text-xs mt-2 text-center" style={{ color: '#94a3b8' }}>
          Showing {filtered.length} of {matches.length} match{matches.length !== 1 ? 'es' : ''}
        </p>
      )}
    </div>
  );
};

export default FuzzyEntityMatrix;
