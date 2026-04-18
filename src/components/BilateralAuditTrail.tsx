// ============================================================
// LedgerSpy — BilateralAuditTrail Component
// PRD Section 8.4 — Split-pane Debit/Credit table
// ============================================================

import React, { useMemo, useState, useCallback } from 'react';
import { useLedgerStore } from '@/store/ledger';
import type { LedgerEntry, Alert } from '@/types';

type SortField = 'date' | 'particulars' | 'amount';
type SortDir = 'asc' | 'desc';

function getAlertColor(entry: LedgerEntry, alerts: Alert[]): string | null {
  for (const alert of alerts) {
    if (alert.entries?.some((e) => e.id === entry.id)) {
      if (alert.severity === 'CRITICAL') return '#dc2626';
      if (alert.severity === 'HIGH') return '#f59e0b';
      return '#22c55e';
    }
  }
  return null;
}

interface PaneProps {
  title: string;
  entries: LedgerEntry[];
  alerts: Alert[];
  searchQuery: string;
  selectedDigitFilter: number | null;
  sortField: SortField;
  sortDir: SortDir;
  onSort: (field: SortField) => void;
  side: 'Dr' | 'Cr';
}

function extractLeadingDigit(x: number): number {
  if (x === 0) return 0;
  const absX = Math.abs(x);
  const log10X = Math.log10(absX);
  return Math.floor(Math.pow(10, log10X - Math.floor(log10X)));
}

const PAGE_SIZE = 50;

const AuditPane: React.FC<PaneProps> = ({
  title,
  entries,
  alerts,
  searchQuery,
  selectedDigitFilter,
  sortField,
  sortDir,
  onSort,
  side,
}) => {
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    let result = entries;

    if (selectedDigitFilter !== null) {
      result = result.filter(
        (e) => extractLeadingDigit(Math.abs(e.amount)) === selectedDigitFilter
      );
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (e) =>
          e.particulars.toLowerCase().includes(q) ||
          e.id.includes(q) ||
          e.jf.toLowerCase().includes(q) ||
          e.date.includes(q)
      );
    }

    return [...result].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'date') cmp = a.date.localeCompare(b.date);
      else if (sortField === 'particulars') cmp = a.particulars.localeCompare(b.particulars);
      else if (sortField === 'amount') cmp = a.amount - b.amount;
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [entries, selectedDigitFilter, searchQuery, sortField, sortDir]);

  const total = filtered.length;
  const pageEntries = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const SortIndicator: React.FC<{ field: SortField }> = ({ field }) => {
    if (sortField !== field) return <span style={{ color: '#475569', fontSize: '10px' }}>↕</span>;
    return (
      <span style={{ color: 'var(--color-teal)', fontSize: '10px' }}>
        {sortDir === 'asc' ? '↑' : '↓'}
      </span>
    );
  };

  const sideColor = side === 'Dr' ? '#14b8a6' : '#6366f1';

  return (
    <div
      className="flex flex-col neu-inset rounded-xl overflow-hidden"
      style={{ flex: 1 }}
      role="region"
      aria-label={`${title} — ${total.toLocaleString('en-IN')} entries`}
    >
      {/* Pane Header */}
      <div
        className="flex items-center justify-between px-3 py-2"
        style={{
          background: `${sideColor}12`,
          borderBottom: `2px solid ${sideColor}40`,
        }}
      >
        <div className="flex items-center gap-2">
          <span
            className="font-bold text-sm"
            style={{ color: sideColor, fontFamily: 'Courier New, monospace' }}
          >
            {side}
          </span>
          <span className="font-semibold text-sm" style={{ color: 'var(--color-slate)' }}>
            {title}
          </span>
        </div>
        <span className="text-xs" style={{ color: '#475569' }}>
          {total.toLocaleString('en-IN')} entries
          {selectedDigitFilter !== null && ` · Digit ${selectedDigitFilter}`}
        </span>
      </div>

      {/* Column Headers */}
      <div
        className="grid text-xs font-bold px-3 py-1.5"
        style={{
          gridTemplateColumns: '90px 1fr 70px 60px 70px',
          background: 'rgba(195, 200, 207, 0.2)',
          borderBottom: '1px solid rgba(195, 200, 207, 0.4)',
          color: '#64748b',
          letterSpacing: '0.04em',
        }}
      >
        <button
          className="flex items-center gap-1 text-left"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', font: 'inherit' }}
          onClick={() => onSort('date')}
          aria-label="Sort by date"
        >
          DATE <SortIndicator field="date" />
        </button>
        <button
          className="flex items-center gap-1 text-left"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', font: 'inherit' }}
          onClick={() => onSort('particulars')}
          aria-label="Sort by particulars"
        >
          PARTICULARS <SortIndicator field="particulars" />
        </button>
        <span>JF</span>
        <button
          className="flex items-center gap-1 text-right"
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'inherit', font: 'inherit', justifyContent: 'flex-end' }}
          onClick={() => onSort('amount')}
          aria-label="Sort by amount"
        >
          <SortIndicator field="amount" /> AMT
        </button>
        <span className="text-right">RISK</span>
      </div>

      {/* Rows */}
      <div className="flex-1 overflow-y-auto">
        {pageEntries.length === 0 ? (
          <div className="flex items-center justify-center h-24">
            <p className="text-sm" style={{ color: '#475569' }}>
              {selectedDigitFilter !== null || searchQuery
                ? 'No entries match the current filter'
                : 'No entries available'}
            </p>
          </div>
        ) : (
          pageEntries.map((entry, i) => {
            const alertColor = getAlertColor(entry, alerts);
            return (
              <div
                key={entry.id}
                className="grid px-3 py-2.5 text-xs"
                style={{
                  gridTemplateColumns: '90px 1fr 70px 60px 70px',
                  background:
                    alertColor
                      ? `${alertColor}08`
                      : i % 2 === 0
                      ? 'rgba(195, 200, 207, 0.08)'
                      : 'transparent',
                  borderLeft: alertColor ? `3px solid ${alertColor}` : '3px solid transparent',
                  alignItems: 'center',
                  gap: '4px',
                }}
                role="row"
                aria-label={`${entry.date}: ${entry.particulars}, ₹${entry.amount.toLocaleString('en-IN')}`}
              >
                <span className="font-mono" style={{ color: '#64748b', fontSize: '0.7rem' }}>
                  {entry.date}
                </span>
                <span
                  className="truncate font-medium"
                  style={{ color: 'var(--color-slate)' }}
                  title={entry.particulars}
                >
                  {entry.particulars}
                </span>
                <span className="font-mono truncate" style={{ color: '#475569', fontSize: '0.7rem' }}>
                  {entry.jf || '—'}
                </span>
                <span
                  className="font-mono text-right font-semibold"
                  style={{ color: sideColor, fontSize: '0.75rem' }}
                >
                  {entry.amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </span>
                <span className="text-right">
                  {alertColor ? (
                    <span
                      style={{
                        display: 'inline-block',
                        width: '14px',
                        height: '14px',
                        borderRadius: '50%',
                        background: alertColor,
                      }}
                      aria-label={`Risk flag: ${alertColor === '#dc2626' ? 'Critical' : 'High'}`}
                    />
                  ) : (
                    <span style={{ color: '#22c55e', fontSize: '0.85rem' }}>✓</span>
                  )}
                </span>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div
          className="flex items-center justify-between px-3 py-2 text-xs"
          style={{ borderTop: '1px solid rgba(195, 200, 207, 0.4)', background: 'rgba(195, 200, 207, 0.1)' }}
        >
          <button
            className="btn-neu text-xs"
            style={{ padding: '3px 10px', fontSize: '0.7rem' }}
            disabled={page === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            aria-label="Previous page"
          >
            ← Prev
          </button>
          <span style={{ color: '#64748b' }}>
            {page + 1} / {totalPages}
          </span>
          <button
            className="btn-neu text-xs"
            style={{ padding: '3px 10px', fontSize: '0.7rem' }}
            disabled={page >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            aria-label="Next page"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
};

// ── Main Component ────────────────────────────────────────────

const BilateralAuditTrail: React.FC = () => {
  const { tAccount, analysisResult, selectedDigitFilter, traceSearchQuery, appPhase } =
    useLedgerStore();

  const [sortField, setSortField] = useState<SortField>('date');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const handleSort = useCallback(
    (field: SortField) => {
      if (sortField === field) {
        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortField(field);
        setSortDir('asc');
      }
    },
    [sortField]
  );

  const alerts = analysisResult?.alerts ?? [];

  if (appPhase !== 'READY' || !tAccount) {
    return (
      <div
        className="neu-inset rounded-xl flex items-center justify-center"
        style={{ height: '300px' }}
        role="region"
        aria-label="Bilateral Audit Trail — awaiting data"
      >
        <div className="text-center">
          <svg
            className="mx-auto mb-3"
            width="36"
            height="36"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#475569"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
          </svg>
          <p className="text-sm" style={{ color: '#475569' }}>
            Bilateral Audit Trail will appear after ledger load
          </p>
        </div>
      </div>
    );
  }

  const sharedProps = {
    alerts,
    searchQuery: traceSearchQuery,
    selectedDigitFilter,
    sortField,
    sortDir,
    onSort: handleSort,
  };

  return (
    <div
      className="flex gap-3"
      style={{ minHeight: '300px', maxHeight: '380px' }}
      role="region"
      aria-label="Bilateral Audit Trail — Debit and Credit ledger entries"
    >
      <AuditPane
        title="Debit Ledger"
        entries={tAccount.debit}
        side="Dr"
        {...sharedProps}
      />
      <AuditPane
        title="Credit Ledger"
        entries={tAccount.credit}
        side="Cr"
        {...sharedProps}
      />
    </div>
  );
};

export default BilateralAuditTrail;
