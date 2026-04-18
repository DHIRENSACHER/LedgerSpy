// ============================================================
// LedgerSpy — Composite Risk Scoring Engine
// PRD Section 8.6 — ExplainableRiskSidebar computation
// ============================================================

import type {
  BenfordResult,
  FabricationResult,
  Alert,
  RiskFactorBreakdown,
} from '@/types';
import { benfordRiskContribution } from './benford';
import { heuristicsRiskContribution } from './fabrication';

/**
 * Compute composite risk score (0–100).
 * PRD Section 8.6:
 *   40% Benford MAD score contribution
 *   30% Heuristics flagged rule count
 *   30% Relational centrality of max-risk node
 */
export function computeCompositeRiskScore(
  benford: BenfordResult,
  fabrication: FabricationResult,
  relationalRisk: number
): { score: number; factors: RiskFactorBreakdown } {
  const benfordScore = benfordRiskContribution(benford);
  const heuristicsScore = heuristicsRiskContribution(fabrication);

  const factors: RiskFactorBreakdown = {
    benford: Math.round(benfordScore * 0.4),
    heuristics: Math.round(heuristicsScore * 0.3),
    relational: Math.round(relationalRisk * 0.3),
  };

  const score = Math.min(100, factors.benford + factors.heuristics + factors.relational);
  return { score, factors };
}

/**
 * Generate plain-English narrative from analysis alerts.
 * PRD Section 8.6 — ExplainableRiskSidebar narrative paragraph.
 */
export function generateNarrative(
  alerts: Alert[],
  benford: BenfordResult,
  fabrication: FabricationResult,
  riskScore: number
): string {
  const sentences: string[] = [];

  if (riskScore === 0) {
    return 'No anomalies detected. The ledger exhibits normal digital frequency patterns consistent with organic financial activity.';
  }

  // Risk level intro
  if (riskScore >= 71) {
    sentences.push('HIGH RISK: This ledger exhibits multiple critical anomaly signals requiring immediate forensic attention.');
  } else if (riskScore >= 41) {
    sentences.push('ELEVATED RISK: This ledger shows concerning patterns that warrant substantive investigative procedures.');
  } else {
    sentences.push('LOW-MODERATE RISK: Minor deviations detected. Standard audit procedures should address these findings.');
  }

  // Benford findings
  const criticalDigits = benford.digits.filter((d) => d.alertLevel === 'CRITICAL');
  if (criticalDigits.length > 0) {
    const digitList = criticalDigits.map((d) => d.digit).join(', ');
    sentences.push(
      `Digit(s) ${digitList} appear at ${criticalDigits.length > 1 ? 'frequencies' : 'a frequency'} significantly deviating from Benford's Law distribution (Nigrini MAD: ${benford.mad.toFixed(4)}).`
    );
  }

  // Threshold evasion
  if (fabrication.thresholdEvasion.triggered) {
    const topFlag = fabrication.thresholdEvasion.flags[0];
    sentences.push(
      `Transactions consistently cluster below the ₹${topFlag.roundBase.toLocaleString('en-IN')} threshold (${(topFlag.frequency * 100).toFixed(1)}% of ledger volume).`
    );
  }

  // Trailing digit
  if (fabrication.trailingDigits.triggered) {
    sentences.push(
      `Trailing digit analysis reveals artificial randomization: round-number entries appear at only ${(fabrication.trailingDigits.zeroZeroFrequency * 100).toFixed(2)}% (expected ≥ 1.00%).`
    );
  }

  // Velocity injection
  if (fabrication.velocityInjection.triggered) {
    sentences.push(
      `${fabrication.velocityInjection.groups.length} velocity injection cluster(s) detected — identical amounts posted to the same account on the same date more than 3 times.`
    );
  }

  // Alert-derived insights
  const r1Alerts = alerts.filter((a) => a.rule === 'R1');
  const benfordAlerts = alerts.filter((a) => a.rule === 'BENFORD');
  if (benfordAlerts.length > 0 || r1Alerts.length > 0) {
    sentences.push('Immediate voucher-level verification is recommended for flagged transaction clusters.');
  }

  return sentences.join(' ');
}
