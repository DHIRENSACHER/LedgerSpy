// ============================================================
// LedgerSpy — ETL & Analysis Web Worker
// PRD Section 3.2 — Web Worker for off-main-thread processing
// ============================================================

import Papa from 'papaparse';
import type { WorkerInMessage, WorkerOutMessage, TAccountState, ColumnMapping } from '@/types';
import { runETLPipeline, ReconciliationError } from '@/lib/pipeline';
import { runBenfordAnalysis } from '@/engines/benford';
import { runFabricationAnalysis, fabricationToAlerts } from '@/engines/fabrication';
import { detectOutliers } from '@/engines/outliers';
import {
  buildEntityNodes,
  buildEntityEdges,
  extractEntities,
  findFuzzyEntityMatches,
  relationalRiskContribution,
} from '@/engines/entity';
import { computeCompositeRiskScore, generateNarrative } from '@/engines/risk';

const send = (msg: WorkerOutMessage): void => {
  self.postMessage(msg);
};

self.onmessage = (event: MessageEvent<WorkerInMessage>): void => {
  const { type, payload } = event.data;

  if (type === 'PARSE_CSV') {
    handleParseCSV(payload.csv, payload.columnMapping, payload.allowReconciliationOverride ?? false);
  } else if (type === 'RUN_ANALYSIS') {
    handleRunAnalysis(payload.tAccount);
  }
};

// ── CSV Parsing Handler ───────────────────────────────────────

function handleParseCSV(
  csv: string,
  columnMapping: ColumnMapping,
  allowReconciliationOverride: boolean
): void {
  const parseStart = performance.now();

  try {
    // PapaParse streaming parse
    const result = Papa.parse<Record<string, string>>(csv, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim(),
      transform: (v) => v.trim(),
    });

    if (result.errors.length > 0) {
      const criticalErrors = result.errors.filter((e) => e.type === 'Delimiter' || e.type === 'FieldMismatch');
      if (criticalErrors.length > 0) {
        send({
          type: 'ERROR',
          payload: {
            stage: 'P1',
            message: `CSV parse error: ${criticalErrors[0].message}. Please verify the file format.`,
            faisCitation: 'FAIS 410 Para 3.2 — Data reliability requires well-formed input.',
          },
        });
        return;
      }
    }

    const rows = result.data;

    // Run ETL pipeline
    let etlResult;
    try {
      etlResult = runETLPipeline(
        rows,
        columnMapping,
        allowReconciliationOverride,
        (progress) => {
          send({ type: 'PROGRESS', payload: progress });
        }
      );
    } catch (err) {
      if (err instanceof ReconciliationError) {
        send({
          type: 'RECONCILIATION_WARNING',
          payload: {
            variance: err.variance,
            variancePct: err.variancePct,
          },
        });
        return;
      }
      throw err;
    }

    const parseEnd = performance.now();
    console.log(`[ETL] Pipeline completed in ${(parseEnd - parseStart).toFixed(0)}ms`);

    send({ type: 'ETL_COMPLETE', payload: etlResult });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    send({
      type: 'ERROR',
      payload: { stage: 'ETL', message },
    });
  }
}

// ── Analysis Handler ──────────────────────────────────────────

function handleRunAnalysis(tAccount: TAccountState): void {
  const analysisStart = performance.now();

  try {
    const { debit, credit } = tAccount;
    const timestamp = Date.now();

    // Engine 1: Benford's Law
    const benford = runBenfordAnalysis(debit, credit);

    // Generate Benford alerts
    const benfordAlerts = benford.digits
      .filter((d) => d.alertLevel !== 'CLEAN')
      .map((d) => ({
        id: `benford-d${d.digit}-${timestamp}`,
        rule: 'BENFORD' as const,
        severity: d.alertLevel === 'CRITICAL' ? 'CRITICAL' as const : 'MEDIUM' as const,
        message: d.faisStatus,
        faisCitation:
          d.alertLevel === 'CRITICAL'
            ? `Pursuant to FAIS 410 Para 4.5, a critical deviation (Z=${d.zScore.toFixed(3)}) in digit ${d.digit} is flagged for substantive testing per SA 500.`
            : undefined,
        timestamp,
      }));

    // Engine 2: Fabrication Heuristics
    const fabrication = runFabricationAnalysis(debit, credit);
    const fabricationAlerts = fabricationToAlerts(fabrication, timestamp);

    // Outlier Detection
    const outliers = detectOutliers(debit, credit);

    // Entity Analysis
    const entities = extractEntities(debit, credit);
    const entityNodes = buildEntityNodes(debit, credit);
    const entityEdges = buildEntityEdges(debit, credit);
    const entityMatches = findFuzzyEntityMatches(entities, debit, credit);

    // Risk Scoring
    const relationalRisk = relationalRiskContribution(entityNodes, entityEdges);
    const { score: riskScore, factors: riskFactors } = computeCompositeRiskScore(
      benford,
      fabrication,
      relationalRisk
    );

    const allAlerts = [...benfordAlerts, ...fabricationAlerts];

    const narrative = generateNarrative(allAlerts, benford, fabrication, riskScore);

    const analysisEnd = performance.now();
    const processingTimeMs = analysisEnd - analysisStart;

    send({
      type: 'ANALYSIS_COMPLETE',
      payload: {
        benford,
        fabrication,
        outliers,
        entityMatches,
        entityNodes,
        entityEdges,
        riskScore,
        riskFactors,
        alerts: allAlerts,
        narrative,
        analysisTimestamp: timestamp,
        processingTimeMs,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    send({
      type: 'ERROR',
      payload: { stage: 'ANALYSIS', message },
    });
  }
}
