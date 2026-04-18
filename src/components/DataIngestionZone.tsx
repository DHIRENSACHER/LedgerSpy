// ============================================================
// LedgerSpy — DataIngestionZone Component
// PRD Section 8.1 — CSV Upload, Column Mapping, ETL Trigger
// ============================================================

import React, { useState, useCallback, useRef } from 'react';
import { useLedgerStore } from '@/store/ledger';
import type { ColumnMapping, WorkerOutMessage } from '@/types';

// ── Column Mapping Modal ──────────────────────────────────────

interface MappingModalProps {
  headers: string[];
  onConfirm: (mapping: ColumnMapping) => void;
  onCancel: () => void;
}

// Default mapping seed — auto-detection overrides these
const _DEFAULT_MAPPING: ColumnMapping = {
  date: '',
  particulars: '',
  jf: '',
  debitAmount: '',
  creditAmount: '',
}; void _DEFAULT_MAPPING;

const FIELD_LABELS: Record<keyof ColumnMapping, string> = {
  date: 'Date Column',
  particulars: 'Particulars / Description',
  jf: 'Journal Folio (JF)',
  debitAmount: 'Debit Amount',
  creditAmount: 'Credit Amount',
};

const FIELD_DESCRIPTIONS: Record<keyof ColumnMapping, string> = {
  date: 'Transaction date (ISO 8601 or DD/MM/YYYY)',
  particulars: 'Vendor or counterparty name',
  jf: 'Journal folio reference number',
  debitAmount: 'Debit side amounts (Dr)',
  creditAmount: 'Credit side amounts (Cr)',
};

function autoDetectMapping(headers: string[]): ColumnMapping {
  const lower = headers.map((h) => h.toLowerCase().replace(/\s/g, ''));
  const find = (keywords: string[]): string => {
    for (const kw of keywords) {
      const idx = lower.findIndex((h) => h.includes(kw));
      if (idx >= 0) return headers[idx];
    }
    return '';
  };

  return {
    date: find(['date', 'dt', 'txndate', 'transdate']),
    particulars: find(['particular', 'description', 'narration', 'detail', 'party', 'name']),
    jf: find(['jf', 'folio', 'journal', 'ref', 'voucher', 'vno']),
    debitAmount: find(['debit', 'dr', 'withdrawal', 'expense']),
    creditAmount: find(['credit', 'cr', 'deposit', 'income']),
  };
}

const ColumnMappingModal: React.FC<MappingModalProps> = ({ headers, onConfirm, onCancel }) => {
  const [mapping, setMapping] = useState<ColumnMapping>(() => autoDetectMapping(headers));
  const [errors, setErrors] = useState<Partial<Record<keyof ColumnMapping, string>>>({});

  const validate = (): boolean => {
    const errs: Partial<Record<keyof ColumnMapping, string>> = {};
    const fields: Array<keyof ColumnMapping> = ['date', 'particulars', 'debitAmount', 'creditAmount'];
    for (const f of fields) {
      if (!mapping[f]) errs[f] = 'Required';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleConfirm = () => {
    if (validate()) onConfirm(mapping);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: 'rgba(30, 41, 59, 0.6)', backdropFilter: 'blur(4px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="mapping-modal-title"
    >
      <div
        className="card-neu w-full max-w-lg mx-4 animate-fade-up"
        style={{ maxHeight: '90vh', overflowY: 'auto' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="mapping-modal-title" className="heading-serif text-lg font-bold">
            Column Mapping
          </h2>
          <span
            className="pill pill-slate"
            style={{ fontSize: '0.7rem' }}
          >
            FAIS 410 Para 3.2
          </span>
        </div>

        <p className="text-sm mb-5" style={{ color: '#64748b' }}>
          Map your CSV columns to the required LedgerSpy fields. Auto-detection has been applied where possible.
        </p>

        <div className="space-y-4">
          {(Object.keys(FIELD_LABELS) as Array<keyof ColumnMapping>).map((field) => (
            <div key={field}>
              <label
                htmlFor={`map-${field}`}
                className="block text-sm font-semibold mb-1"
                style={{ color: 'var(--color-slate)' }}
              >
                {FIELD_LABELS[field]}
                {field !== 'jf' && (
                  <span style={{ color: 'var(--color-crimson)' }}> *</span>
                )}
              </label>
              <p className="text-xs mb-1" style={{ color: '#94a3b8' }}>
                {FIELD_DESCRIPTIONS[field]}
              </p>
              <select
                id={`map-${field}`}
                className="input-neu"
                value={mapping[field]}
                onChange={(e) =>
                  setMapping((prev) => ({ ...prev, [field]: e.target.value }))
                }
                aria-describedby={errors[field] ? `err-${field}` : undefined}
                aria-invalid={!!errors[field]}
              >
                <option value="">— Select column —</option>
                {headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
              {errors[field] && (
                <p id={`err-${field}`} className="text-xs mt-1" style={{ color: 'var(--color-crimson)' }}>
                  {errors[field]}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="flex gap-3 mt-6">
          <button
            className="btn-neu btn-teal flex-1"
            onClick={handleConfirm}
            aria-label="Confirm column mapping and begin analysis"
          >
            Confirm & Analyse
          </button>
          <button
            className="btn-neu flex-1"
            onClick={onCancel}
            aria-label="Cancel column mapping"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Reconciliation Warning Modal ──────────────────────────────

interface ReconModalProps {
  variance: number;
  variancePct: number;
  onOverride: () => void;
  onCancel: () => void;
}

const ReconciliationModal: React.FC<ReconModalProps> = ({
  variance,
  variancePct,
  onOverride,
  onCancel,
}) => (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center"
    style={{ background: 'rgba(30, 41, 59, 0.6)', backdropFilter: 'blur(4px)' }}
    role="alertdialog"
    aria-modal="true"
    aria-labelledby="recon-modal-title"
  >
    <div className="card-neu w-full max-w-md mx-4 animate-fade-up">
      <div className="flex items-center gap-3 mb-4">
        <div
          className="flex items-center justify-center w-10 h-10 rounded-full"
          style={{ background: 'rgba(220, 38, 38, 0.1)' }}
          aria-hidden="true"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="var(--color-crimson)">
            <path d="M12 2L1 21h22L12 2zm0 3.5L20.5 19h-17L12 5.5zM11 10v4h2v-4h-2zm0 6v2h2v-2h-2z" />
          </svg>
        </div>
        <h2 id="recon-modal-title" className="heading-serif font-bold text-lg" style={{ color: 'var(--color-crimson)' }}>
          Reconciliation Warning
        </h2>
      </div>

      <div
        className="p-3 rounded-lg mb-4"
        style={{ background: 'rgba(220, 38, 38, 0.08)', border: '1px solid rgba(220, 38, 38, 0.2)' }}
      >
        <p className="text-sm font-semibold" style={{ color: 'var(--color-crimson)' }}>
          T-Account Imbalance Detected
        </p>
        <p className="text-sm mt-1">
          Variance: <strong>₹{variance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong> ({variancePct.toFixed(4)}%)
        </p>
      </div>

      <p className="text-sm mb-3" style={{ color: '#64748b' }}>
        Per <strong>FAIS 410 Para 3.2</strong>, bilateral reconciliation is a data reliability prerequisite.
        Proceeding with an unreconciled ledger requires an auditor override and will be stamped in the FAIS report.
      </p>

      <div className="flex gap-3">
        <button
          className="btn-neu btn-crimson flex-1"
          onClick={onOverride}
          aria-label="Override reconciliation check — proceed with analysis"
        >
          Override (FAIS 410 §3.2 Warning)
        </button>
        <button
          className="btn-neu flex-1"
          onClick={onCancel}
          aria-label="Cancel and re-examine ledger"
        >
          Cancel
        </button>
      </div>
    </div>
  </div>
);

// ── Main DataIngestionZone ────────────────────────────────────

const DataIngestionZone: React.FC = () => {
  const {
    appPhase,
    pipelineProgress,
    columnMapping,
    setColumnMapping,
    setAppPhase,
    setTAccount,
    setHygieneStats,
    setAnalysisResult,
    setPipelineProgress,
    setError,
    setReconciliationOverride,
    reset,
  } = useLedgerStore();

  const [isDragging, setIsDragging] = useState(false);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawCsv, setRawCsv] = useState<string>('');
  const [showMappingModal, setShowMappingModal] = useState(false);
  const [reconModalData, setReconModalData] = useState<{
    variance: number;
    variancePct: number;
  } | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const terminateWorker = useCallback(() => {
    workerRef.current?.terminate();
    workerRef.current = null;
  }, []);

  const spawnWorker = useCallback((): Worker => {
    terminateWorker();
    const worker = new Worker(
      new URL('@/workers/etl.worker.ts', import.meta.url),
      { type: 'module' }
    );
    workerRef.current = worker;
    return worker;
  }, [terminateWorker]);

  const handleWorkerMessage = useCallback(
    (event: MessageEvent<WorkerOutMessage>, _mapping: ColumnMapping) => {
      const msg = event.data;

      switch (msg.type) {
        case 'PROGRESS':
          setPipelineProgress(msg.payload);
          break;

        case 'ETL_COMPLETE': {
          const { tAccount, hygiene } = msg.payload;
          setTAccount(tAccount);
          setHygieneStats(hygiene);
          setPipelineProgress(null);

          // Trigger analysis
          workerRef.current?.postMessage({
            type: 'RUN_ANALYSIS',
            payload: { tAccount },
          });
          break;
        }

        case 'ANALYSIS_COMPLETE':
          setAnalysisResult(msg.payload);
          setAppPhase('READY');
          setPipelineProgress(null);
          terminateWorker();
          break;

        case 'RECONCILIATION_WARNING':
          setPipelineProgress(null);
          setReconModalData(msg.payload);
          setAppPhase('IDLE');
          break;

        case 'ERROR':
          setPipelineProgress(null);
          setError(msg.payload.stage, msg.payload.message);
          terminateWorker();
          break;
      }
    },
    [setTAccount, setHygieneStats, setAnalysisResult, setAppPhase, setPipelineProgress, setError, terminateWorker]
  );

  const startParsing = useCallback(
    (csv: string, mapping: ColumnMapping, allowReconciliationOverride = false) => {
      setAppPhase('PROCESSING');
      const worker = spawnWorker();
      worker.onmessage = (e: MessageEvent<WorkerOutMessage>) =>
        handleWorkerMessage(e, mapping);
      worker.onerror = (e) => {
        setError('WORKER', e.message ?? 'Worker error');
        terminateWorker();
      };
      worker.postMessage({
        type: 'PARSE_CSV',
        payload: { csv, columnMapping: mapping, allowReconciliationOverride },
      });
    },
    [spawnWorker, handleWorkerMessage, setAppPhase, setError, terminateWorker]
  );

  const handleFile = useCallback((file: File) => {
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setError('INGESTION', 'Invalid file type. Only .csv files are accepted.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const csv = e.target?.result as string;
      setRawCsv(csv);

      // Extract headers via quick parse
      const firstLine = csv.split('\n')[0];
      const parsedHeaders = firstLine
        .split(',')
        .map((h) => h.trim().replace(/^["']|["']$/g, ''));

      setHeaders(parsedHeaders);

      // Check sessionStorage for saved mapping
      const savedMapping = sessionStorage.getItem('ledgerspy_column_mapping');
      if (savedMapping) {
        try {
          const parsed = JSON.parse(savedMapping) as ColumnMapping;
          setColumnMapping(parsed);
          setAppPhase('MAPPING');
          setShowMappingModal(true);
          return;
        } catch {
          // Ignore invalid saved mapping
        }
      }

      setAppPhase('MAPPING');
      setShowMappingModal(true);
    };
    reader.onerror = () => setError('INGESTION', 'Failed to read file. Please try again.');
    reader.readAsText(file, 'UTF-8');
  }, [setColumnMapping, setAppPhase, setError]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const handleMappingConfirm = useCallback(
    (mapping: ColumnMapping) => {
      setColumnMapping(mapping);
      sessionStorage.setItem('ledgerspy_column_mapping', JSON.stringify(mapping));
      setShowMappingModal(false);
      startParsing(rawCsv, mapping);
    },
    [setColumnMapping, rawCsv, startParsing]
  );

  const handleReconOverride = useCallback(() => {
    if (!columnMapping || !rawCsv) return;
    setReconModalData(null);
    setReconciliationOverride(true);
    startParsing(rawCsv, columnMapping, true);
  }, [columnMapping, rawCsv, setReconciliationOverride, startParsing]);

  const isProcessing = appPhase === 'PROCESSING';
  const isReady = appPhase === 'READY';

  if (isReady) {
    return (
      <div
        className="flex items-center gap-3 px-4 py-2 rounded-xl"
        style={{
          boxShadow: 'inset 2px 2px 4px var(--shadow-dark), inset -2px -2px 4px var(--shadow-light)',
          background: 'var(--bg-base)',
        }}
      >
        <div className="w-2 h-2 rounded-full" style={{ background: 'var(--color-green)' }} aria-hidden="true" />
        <span className="text-sm font-medium" style={{ color: '#475569' }}>
          Ledger loaded
        </span>
        <button
          className="btn-neu text-xs px-3 py-1 ml-auto"
          onClick={() => { terminateWorker(); reset(); }}
          aria-label="Load new ledger"
          style={{ fontSize: '0.75rem', padding: '4px 12px' }}
        >
          New Ledger
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Drop Zone */}
      <div
        className="relative rounded-xl cursor-pointer transition-all"
        style={{
          border: isDragging
            ? '2px dashed var(--color-teal)'
            : '2px dashed rgba(195, 200, 207, 0.8)',
          background: isDragging
            ? 'rgba(20, 184, 166, 0.05)'
            : 'var(--bg-base)',
          boxShadow: isProcessing
            ? 'inset 4px 4px 8px var(--shadow-dark), inset -4px -4px 8px var(--shadow-light)'
            : '4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light)',
          minHeight: '80px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px',
        }}
        onDrop={handleDrop}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onClick={() => !isProcessing && fileInputRef.current?.click()}
        role="button"
        aria-label="Drop CSV file here or click to browse"
        tabIndex={isProcessing ? -1 : 0}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isProcessing) {
            fileInputRef.current?.click();
          }
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv,text/plain"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
            e.target.value = '';
          }}
          aria-label="Upload CSV ledger file"
          tabIndex={-1}
        />

        {isProcessing ? (
          <div className="w-full">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold" style={{ color: 'var(--color-slate)' }}>
                {pipelineProgress?.label ?? 'Processing...'}
              </span>
              <span className="mono-data text-xs" style={{ color: '#64748b' }}>
                Stage {pipelineProgress?.stage ?? '…'} — {pipelineProgress?.pct ?? 0}%
              </span>
            </div>
            <div className="progress-bar-container">
              <div
                className="progress-bar-fill"
                style={{ width: `${pipelineProgress?.pct ?? 0}%` }}
                role="progressbar"
                aria-valuenow={pipelineProgress?.pct ?? 0}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Pipeline progress: ${pipelineProgress?.pct ?? 0}%`}
              />
            </div>
            {pipelineProgress && pipelineProgress.totalRows > 0 && (
              <p className="text-xs mt-1" style={{ color: '#94a3b8' }}>
                {pipelineProgress.rowsProcessed.toLocaleString('en-IN')} / {pipelineProgress.totalRows.toLocaleString('en-IN')} rows
              </p>
            )}
          </div>
        ) : (
          <div className="text-center">
            <svg
              className="mx-auto mb-2"
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke={isDragging ? 'var(--color-teal)' : '#94a3b8'}
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <p className="text-sm font-medium" style={{ color: isDragging ? 'var(--color-teal)' : '#64748b' }}>
              {isDragging ? 'Release to upload' : 'Drop CSV ledger or '}
              {!isDragging && (
                <span style={{ color: 'var(--color-teal)', fontWeight: 700 }}>Browse</span>
              )}
            </p>
            <p className="text-xs mt-0.5" style={{ color: '#94a3b8' }}>
              ICAI T-Account bilateral format · Columns mapped interactively
            </p>
          </div>
        )}
      </div>

      {/* Modals */}
      {showMappingModal && (
        <ColumnMappingModal
          headers={headers}
          onConfirm={handleMappingConfirm}
          onCancel={() => {
            setShowMappingModal(false);
            setAppPhase('IDLE');
          }}
        />
      )}

      {reconModalData && (
        <ReconciliationModal
          variance={reconModalData.variance}
          variancePct={reconModalData.variancePct}
          onOverride={handleReconOverride}
          onCancel={() => {
            setReconModalData(null);
            setAppPhase('IDLE');
          }}
        />
      )}
    </>
  );
};

export default DataIngestionZone;
