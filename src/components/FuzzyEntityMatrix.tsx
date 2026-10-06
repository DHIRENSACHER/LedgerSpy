// ============================================================
// LedgerSpy — FuzzyEntityMatrix Component
// PRD Section 7.3 — Entity pair similarity scores
// ============================================================

import React, { useEffect, useMemo, useState } from 'react';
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

type SortKey = 'risk' | 'similarity' | 'pattern';
const MATRIX_ENTITY_LIMIT = 8;

const formatCurrency = (value: number): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value);

const scoreTone = (score: number): string =>
  score >= 80 ? '#dc2626' : score >= 55 ? '#f59e0b' : '#14b8a6';

const scoreLabel = (score: number): string =>
  score >= 80 ? 'High Risk' : score >= 55 ? 'Elevated' : 'Monitor';

const MATRIX_VIEWPORT_HEIGHT = 'min(760px, calc(100vh - 360px))';

const truncateEntityLabel = (value: string, max = 18): string =>
  value.length <= max ? value : `${value.slice(0, max - 1)}…`;

const matrixCellColor = (score: number): string => {
  if (score >= 0.98) return 'linear-gradient(135deg, #dc2626 0%, #ef4444 100%)';
  if (score >= 0.92) return 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)';
  if (score >= 0.8) return 'linear-gradient(135deg, #14b8a6 0%, #2dd4bf 100%)';
  return 'linear-gradient(135deg, rgba(203, 213, 225, 0.8) 0%, rgba(226, 232, 240, 0.95) 100%)';
};

const MatrixScorePill: React.FC<{ label: string; score: number }> = ({ label, score }) => (
  <div
    className="surface-subtle"
    style={{
      padding: '10px 12px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '10px',
    }}
  >
    <span className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: '#7b8ba1' }}>
      {label}
    </span>
    <span className="font-mono text-sm font-bold" style={{ color: scoreTone(score), fontFamily: 'var(--font-mono)' }}>
      {score}
    </span>
  </div>
);

const SimilarityMeter: React.FC<{ score: number; color?: string; compact?: boolean }> = ({ score, color, compact = false }) => {
  const tone = color ?? scoreTone(score * 100);

  return (
    <div className="flex items-center gap-2">
      <div
        className="flex-1"
        style={{
          height: compact ? '7px' : '8px',
          borderRadius: '999px',
          overflow: 'hidden',
          background: 'rgba(203, 213, 225, 0.55)',
        }}
      >
        <div
          style={{
            width: `${Math.max(4, score * 100)}%`,
            height: '100%',
            borderRadius: '999px',
            background: `linear-gradient(90deg, ${tone}, ${tone}bb)`,
            boxShadow: `0 0 14px ${tone}22`,
            transition: 'width 0.7s ease',
          }}
        />
      </div>
      <span className="font-mono text-xs font-bold" style={{ color: tone, minWidth: compact ? '42px' : '48px', fontFamily: 'var(--font-mono)' }}>
        {(score * 100).toFixed(1)}%
      </span>
    </div>
  );
};

const PatternBadge: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div
    className="surface-subtle"
    style={{
      padding: '10px 12px',
      display: 'flex',
      flexDirection: 'column',
      gap: '4px',
      minWidth: '92px',
    }}
  >
    <span className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: '#7b8ba1' }}>
      {label}
    </span>
    <span className="font-mono text-sm font-bold" style={{ color: 'var(--color-slate)', fontFamily: 'var(--font-mono)' }}>
      {value}
    </span>
  </div>
);

const FuzzyEntityMatrix: React.FC = () => {
  const { analysisResult, appPhase } = useLedgerStore();
  const [filter, setFilter] = useState<EntityMatch['matchType'] | 'ALL'>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('risk');
  const [query, setQuery] = useState('');

  const matches = useMemo(
    () => analysisResult?.entityMatches ?? [],
    [analysisResult?.entityMatches]
  );

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const next = matches.filter((match) => {
      if (filter !== 'ALL' && match.matchType !== filter) return false;
      if (!normalizedQuery) return true;
      return (
        match.entity1.toLowerCase().includes(normalizedQuery) ||
        match.entity2.toLowerCase().includes(normalizedQuery)
      );
    });

    const sorted = [...next];
    sorted.sort((a, b) => {
      if (sortKey === 'similarity') return b.similarityScore - a.similarityScore;
      if (sortKey === 'pattern') return b.patternScore - a.patternScore;
      return b.riskScore - a.riskScore;
    });

    return sorted;
  }, [matches, filter, query, sortKey]);

  const counts = {
    EXACT: matches.filter((m) => m.matchType === 'EXACT').length,
    NEAR_DUPLICATE: matches.filter((m) => m.matchType === 'NEAR_DUPLICATE').length,
    PHONETIC: matches.filter((m) => m.matchType === 'PHONETIC').length,
  };

  const topRisk = filtered[0] ?? matches[0] ?? null;
  const [selectedKey, setSelectedKey] = useState<string | null>(topRisk ? `${topRisk.entity1}::${topRisk.entity2}` : null);

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedKey(null);
      return;
    }

    const selectedStillVisible = selectedKey && filtered.some((match) => `${match.entity1}::${match.entity2}` === selectedKey);
    if (!selectedStillVisible) {
      setSelectedKey(`${filtered[0].entity1}::${filtered[0].entity2}`);
    }
  }, [filtered, selectedKey]);

  const selectedMatch = filtered.find((match) => `${match.entity1}::${match.entity2}` === selectedKey) ?? filtered[0] ?? null;
  const matrixEntities = useMemo(() => {
    if (filtered.length === 0) return [];

    const weights = new Map<string, number>();
    for (const match of filtered) {
      weights.set(match.entity1, (weights.get(match.entity1) ?? 0) + match.riskScore);
      weights.set(match.entity2, (weights.get(match.entity2) ?? 0) + match.riskScore);
    }

    const ranked = [...weights.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([entity]) => entity);

    if (!selectedMatch) return ranked.slice(0, MATRIX_ENTITY_LIMIT);

    const seeded = [selectedMatch.entity1, selectedMatch.entity2, ...ranked];
    const unique: string[] = [];
    for (const entity of seeded) {
      if (!unique.includes(entity)) unique.push(entity);
      if (unique.length >= MATRIX_ENTITY_LIMIT) break;
    }
    return unique;
  }, [filtered, selectedMatch]);

  const matrixLookup = useMemo(() => {
    const lookup = new Map<string, EntityMatch>();
    for (const match of filtered) {
      lookup.set(`${match.entity1}::${match.entity2}`, match);
      lookup.set(`${match.entity2}::${match.entity1}`, match);
    }
    return lookup;
  }, [filtered]);

  if (appPhase !== 'READY') {
    return (
      <div className="card-neu-sm" style={{ minHeight: '220px' }}>
        <div className="skeleton mb-3" style={{ width: '32%', height: '18px' }} />
        <div className="grid gap-3 md:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton" style={{ height: '52px' }} />
            ))}
          </div>
          <div className="skeleton" style={{ minHeight: '240px' }} />
        </div>
        <p className="text-xs mt-3" style={{ color: '#475569' }}>
          Awaiting ledger data for fuzzy entity reconciliation
        </p>
      </div>
    );
  }

  return (
    <section role="region" aria-label="Fuzzy Entity Reconciliation Matrix">
      <div className="enterprise-panel panel-enter" style={{ padding: '18px' }}>
        <div className="flex flex-col gap-4 mb-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <span className="section-kicker">Fuzzy Entity Reconciliation</span>
              <h3 className="heading-serif font-semibold mt-3" style={{ fontSize: '1.45rem' }}>
                Similarity matrix with shared payment patterns
              </h3>
              <p className="text-sm mt-2" style={{ color: '#64748b', maxWidth: '70ch', lineHeight: 1.7 }}>
                Surface slightly altered vendor names, inspect overlap in payment behavior, and prioritize suspicious pairs using a pair-level risk score.
              </p>
            </div>

            <div className="grid gap-2 sm:grid-cols-3 lg:min-w-[360px]">
              <MatrixScorePill label="Pairs" score={matches.length} />
              <MatrixScorePill label="High Risk" score={matches.filter((m) => m.riskScore >= 80).length} />
              <MatrixScorePill label="Top Score" score={matches[0]?.riskScore ?? 0} />
            </div>
          </div>

          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Entity match type filter">
              {(['ALL', 'EXACT', 'NEAR_DUPLICATE', 'PHONETIC'] as const).map((tab) => {
                const count = tab === 'ALL' ? matches.length : counts[tab];
                const isActive = filter === tab;
                return (
                  <button
                    key={tab}
                    role="tab"
                    aria-selected={isActive}
                    className="btn-neu"
                    style={{
                      padding: '9px 12px',
                      fontSize: '0.76rem',
                      background: isActive ? 'linear-gradient(135deg, var(--color-teal) 0%, #46c9bf 100%)' : undefined,
                      color: isActive ? '#fff' : 'var(--color-slate)',
                      boxShadow: isActive ? '0 14px 24px rgba(15, 159, 150, 0.22)' : undefined,
                    }}
                    onClick={() => setFilter(tab)}
                  >
                    {tab === 'ALL' ? 'All Matches' : MATCH_TYPE_LABELS[tab]}
                    <span style={{ opacity: 0.8 }}>· {count}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <input
                className="input-neu"
                placeholder="Search entity name"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search entity matches"
                style={{ minWidth: '220px' }}
              />
              <select
                className="input-neu"
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                aria-label="Sort entity matches"
                style={{ minWidth: '170px' }}
              >
                <option value="risk">Sort by risk</option>
                <option value="pattern">Sort by pattern score</option>
                <option value="similarity">Sort by similarity</option>
              </select>
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div
            className="surface-subtle"
            style={{
              minHeight: '180px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              padding: '24px',
            }}
            role="status"
          >
            <div>
              <p className="text-sm font-semibold" style={{ color: '#1f9d68' }}>
                {matches.length === 0 ? 'No suspiciously similar entity names detected' : 'No matches for the current filter'}
              </p>
              <p className="text-xs mt-2" style={{ color: '#475569' }}>
                Try another match type filter or search query to inspect a different cluster.
              </p>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 items-stretch xl:grid-cols-[1.15fr_0.85fr]">
            <div
              className="surface-subtle"
              style={{
                padding: '10px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                height: MATRIX_VIEWPORT_HEIGHT,
                maxHeight: MATRIX_VIEWPORT_HEIGHT,
              }}
              role="list"
              aria-label="Entity similarity matrix"
            >
              <div
                className="grid items-center gap-3 px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.14em]"
                style={{ color: '#7b8ba1', gridTemplateColumns: 'minmax(0,1.5fr) 120px 140px 92px' }}
              >
                <span>Matched Pair</span>
                <span>Similarity</span>
                <span>Shared Patterns</span>
                <span className="text-right">Risk</span>
              </div>

              <div className="space-y-4 overflow-y-auto" style={{ flex: 1, minHeight: 0, padding: '12px' }}>
                {filtered.map((match) => {
                  const key = `${match.entity1}::${match.entity2}`;
                  const isSelected = key === selectedKey;
                  const riskColor = scoreTone(match.riskScore);
                  const borderColor = MATCH_TYPE_COLORS[match.matchType];

                  return (
                    <button
                      key={key}
                      className="w-full text-left rounded-xl transition-all"
                      onClick={() => setSelectedKey(key)}
                      role="listitem"
                      aria-pressed={isSelected}
                      style={{
                        border: 'none',
                        background: isSelected ? 'var(--bg-base)' : 'transparent',
                        boxShadow: isSelected 
                          ? '6px 6px 12px var(--shadow-dark), -6px -6px 12px var(--shadow-light)' 
                          : 'none',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      <div
                        style={{
                          padding: '14px 16px',
                          borderLeft: `4px solid ${borderColor}`,
                          borderRadius: 'inherit',
                          transform: isSelected ? 'translateY(-1px)' : 'none',
                          transition: 'transform 0.18s ease',
                        }}
                      >
                        <div className="grid items-center gap-3" style={{ gridTemplateColumns: 'minmax(0,1.5fr) 120px 140px 92px' }}>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="truncate text-sm font-semibold" style={{ color: 'var(--color-slate)' }} title={match.entity1}>
                                {match.entity1}
                              </span>
                              <span className="inline-flex items-center justify-center rounded-full font-bold uppercase tracking-wider" style={{ color: borderColor, background: `${borderColor}15`, border: `1px solid ${borderColor}40`, fontSize: '0.62rem', padding: '3px 8px', lineHeight: 1 }}>
                                {MATCH_TYPE_LABELS[match.matchType]}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 min-w-0">
                              <span style={{ color: '#475569' }}>↔</span>
                              <span className="truncate text-sm font-semibold" style={{ color: '#46556b' }} title={match.entity2}>
                                {match.entity2}
                              </span>
                            </div>
                          </div>

                          <div>
                            <SimilarityMeter score={match.similarityScore} compact />
                          </div>

                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="pill pill-slate">Amt {match.sharedAmountPatterns}</span>
                            <span className="pill pill-slate">Date {match.sharedDatePatterns}</span>
                            <span className="pill pill-slate">Ref {match.sharedReferencePatterns}</span>
                          </div>

                          <div className="text-right">
                            <div className="font-mono text-lg font-bold" style={{ color: riskColor, fontFamily: 'var(--font-mono)' }}>
                              {match.riskScore}
                            </div>
                            <div className="text-[11px] font-semibold" style={{ color: riskColor }}>
                              {scoreLabel(match.riskScore)}
                            </div>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedMatch && (
              <aside
                className="enterprise-panel insight-card"
                style={{
                  padding: '20px',
                  height: MATRIX_VIEWPORT_HEIGHT,
                  maxHeight: MATRIX_VIEWPORT_HEIGHT,
                  overflowY: 'auto',
                }}
              >
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <span className="section-kicker">Similarity Matrix</span>
                    <h4 className="heading-serif font-semibold mt-3" style={{ fontSize: '1.28rem' }}>
                      Entity × Entity View
                    </h4>
                    <p className="text-sm mt-2" style={{ color: '#64748b', lineHeight: 1.65 }}>
                      Heatmap of the highest-priority entities in the current filtered set. Click any populated cell to inspect that pair.
                    </p>
                  </div>
                  <div
                    className="surface-subtle"
                    style={{ padding: '10px 12px', minWidth: '86px', textAlign: 'center' }}
                  >
                    <div className="font-mono text-xl font-bold" style={{ color: scoreTone(selectedMatch.riskScore), fontFamily: 'var(--font-mono)' }}>
                      {matrixEntities.length}
                    </div>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: '#7b8ba1' }}>
                      Entities
                    </div>
                  </div>
                </div>

                <div
                  className="surface-subtle"
                  style={{ padding: '14px', overflow: 'auto' }}
                >
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: `120px repeat(${matrixEntities.length}, minmax(64px, 1fr))`,
                      gap: '8px',
                      minWidth: `${120 + matrixEntities.length * 72}px`,
                      alignItems: 'stretch',
                    }}
                  >
                    <div />
                    {matrixEntities.map((entity) => (
                      <div
                        key={`col-${entity}`}
                        className="text-[10px] font-semibold uppercase tracking-[0.12em]"
                        style={{
                          color: '#7b8ba1',
                          textAlign: 'center',
                          writingMode: 'vertical-rl',
                          transform: 'rotate(180deg)',
                          minHeight: '92px',
                          display: 'flex',
                          alignItems: 'flex-end',
                          justifyContent: 'center',
                          padding: '6px 0',
                        }}
                        title={entity}
                      >
                        {truncateEntityLabel(entity, 16)}
                      </div>
                    ))}

                    {matrixEntities.map((rowEntity) => (
                      <React.Fragment key={`row-${rowEntity}`}>
                        <div
                          className="text-[10px] font-semibold uppercase tracking-[0.12em]"
                          style={{
                            color: '#7b8ba1',
                            display: 'flex',
                            alignItems: 'center',
                            paddingRight: '8px',
                          }}
                          title={rowEntity}
                        >
                          {truncateEntityLabel(rowEntity, 18)}
                        </div>

                        {matrixEntities.map((colEntity) => {
                          if (rowEntity === colEntity) {
                            return (
                              <div
                                key={`${rowEntity}::${colEntity}`}
                                className="surface-subtle"
                                style={{
                                  minHeight: '64px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#475569',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                }}
                              >
                                1.00
                              </div>
                            );
                          }

                          const match = matrixLookup.get(`${rowEntity}::${colEntity}`);
                          const isSelected =
                            match && `${match.entity1}::${match.entity2}` === selectedKey;

                          if (!match) {
                            return (
                              <div
                                key={`${rowEntity}::${colEntity}`}
                                className="surface-subtle"
                                style={{
                                  minHeight: '64px',
                                  opacity: 0.45,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#a8b4c5',
                                  fontSize: '0.72rem',
                                }}
                              >
                                -
                              </div>
                            );
                          }

                          return (
                            <button
                              key={`${rowEntity}::${colEntity}`}
                              onClick={() => setSelectedKey(`${match.entity1}::${match.entity2}`)}
                              aria-label={`Select ${match.entity1} and ${match.entity2} with ${(match.similarityScore * 100).toFixed(1)} percent similarity`}
                              style={{
                                minHeight: '64px',
                                border: isSelected ? '2px solid #0f9f96' : '1px solid rgba(148, 163, 184, 0.14)',
                                borderRadius: '16px',
                                cursor: 'pointer',
                                background: matrixCellColor(match.similarityScore),
                                color: match.similarityScore >= 0.92 ? '#fff' : '#223145',
                                boxShadow: isSelected ? '0 14px 24px rgba(15, 159, 150, 0.22)' : '0 10px 18px rgba(15, 23, 42, 0.06)',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '2px',
                                transition: 'transform 0.18s ease, box-shadow 0.18s ease',
                              }}
                            >
                              <span className="font-mono text-sm font-bold" style={{ fontFamily: 'var(--font-mono)' }}>
                                {(match.similarityScore * 100).toFixed(0)}
                              </span>
                              <span className="text-[10px] font-semibold uppercase tracking-[0.12em]">
                                {match.riskScore}
                              </span>
                            </button>
                          );
                        })}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 mt-5 sm:grid-cols-2">
                  <MatrixScorePill label="Similarity" score={Math.round(selectedMatch.similarityScore * 100)} />
                  <MatrixScorePill label="Pattern Score" score={selectedMatch.patternScore} />
                </div>

                <div className="mt-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] mb-2" style={{ color: '#7b8ba1' }}>
                    Selected Pair
                  </p>
                  <div className="surface-subtle" style={{ padding: '16px' }}>
                    <p className="text-sm font-semibold" style={{ color: 'var(--color-slate)' }}>
                      {selectedMatch.entity1}
                    </p>
                    <p className="text-sm my-1" style={{ color: '#475569' }}>matched with</p>
                    <p className="text-sm font-semibold" style={{ color: '#46556b' }}>
                      {selectedMatch.entity2}
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] mb-2" style={{ color: '#7b8ba1' }}>
                    Shared Payment Patterns
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <PatternBadge label="Shared Amounts" value={selectedMatch.sharedAmountPatterns} />
                    <PatternBadge label="Shared Dates" value={selectedMatch.sharedDatePatterns} />
                    <PatternBadge label="Shared Refs" value={selectedMatch.sharedReferencePatterns} />
                  </div>
                </div>

                <div className="grid gap-3 mt-5 sm:grid-cols-2">
                  <div className="surface-subtle" style={{ padding: '14px' }}>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: '#7b8ba1' }}>
                      Entity A Activity
                    </p>
                    <p className="text-sm font-semibold mt-2" style={{ color: 'var(--color-slate)' }}>
                      {selectedMatch.transactionCount1.toLocaleString('en-IN')} transactions
                    </p>
                    <p className="text-sm mt-1" style={{ color: '#64748b' }}>
                      {formatCurrency(selectedMatch.totalVolume1)} total volume
                    </p>
                  </div>

                  <div className="surface-subtle" style={{ padding: '14px' }}>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: '#7b8ba1' }}>
                      Entity B Activity
                    </p>
                    <p className="text-sm font-semibold mt-2" style={{ color: 'var(--color-slate)' }}>
                      {selectedMatch.transactionCount2.toLocaleString('en-IN')} transactions
                    </p>
                    <p className="text-sm mt-1" style={{ color: '#64748b' }}>
                      {formatCurrency(selectedMatch.totalVolume2)} total volume
                    </p>
                  </div>
                </div>
              </aside>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default FuzzyEntityMatrix;
