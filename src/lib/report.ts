// ============================================================
// LedgerSpy — FAIS Citation & Reporting Engine
// PRD Section 9 — PDF Report Generation (jsPDF, client-side)
// ============================================================

import jsPDF from 'jspdf';
import type { TAccountState, AnalysisResult, HygieneStats } from '@/types';
import { FAIS_CITATIONS } from '@/lib/faisCitations';

const BRAND_TEAL: [number, number, number] = [20, 184, 166];
const BRAND_SLATE: [number, number, number] = [30, 41, 59];
const BRAND_CRIMSON: [number, number, number] = [220, 38, 38];
const BRAND_AMBER: [number, number, number] = [245, 158, 11];
const BRAND_GREEN: [number, number, number] = [34, 197, 94];
const GRAY_LIGHT: [number, number, number] = [240, 240, 240];

interface ReportMeta {
  engagementName: string;
  auditorName: string;
  icaiMemberNo: string;
  firmName: string;
  date: string;
  ledgerVersion: string;
}

// ── Color helpers (avoid tuple spread TS errors) ──────────────

type RGB = [number, number, number];
const fc = (doc: jsPDF, c: RGB) => doc.setFillColor(c[0], c[1], c[2]);
const tc = (doc: jsPDF, c: RGB) => doc.setTextColor(c[0], c[1], c[2]);
const dc = (doc: jsPDF, c: RGB) => doc.setDrawColor(c[0], c[1], c[2]);

// ── Helpers ───────────────────────────────────────────────────

function addPageHeader(doc: jsPDF, _title: string, pageNum: number): void {
  fc(doc, BRAND_SLATE);
  doc.rect(0, 0, 210, 12, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text('LedgerSpy Forensic Audit Report — CONFIDENTIAL', 10, 8);
  doc.text(`Page ${pageNum}`, 200, 8, { align: 'right' });
  tc(doc, BRAND_SLATE);
}

function addSectionTitle(doc: jsPDF, title: string, y: number): number {
  fc(doc, BRAND_TEAL);
  doc.rect(10, y, 190, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 14, y + 5.5);
  tc(doc, BRAND_SLATE);
  return y + 12;
}

function addText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  options: { size?: number; bold?: boolean; color?: [number, number, number] } = {}
): number {
  const { size = 9, bold = false, color = BRAND_SLATE } = options;
  doc.setFontSize(size);
  doc.setFont('helvetica', bold ? 'bold' : 'normal');
  doc.setTextColor(color[0], color[1], color[2]);
  const lines = doc.splitTextToSize(text, 185 - (x - 10));
  doc.text(lines, x, y);
  return y + lines.length * (size * 0.45);
}

function addCitationBox(doc: jsPDF, citation: string, y: number): number {
  const lines = doc.splitTextToSize(citation, 170);
  const boxH = lines.length * 5 + 6;
  doc.setFillColor(245, 248, 255);
  dc(doc, BRAND_TEAL);
  doc.setLineWidth(0.5);
  doc.roundedRect(12, y, 186, boxH, 2, 2, 'FD');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(30, 41, 59);
  doc.text(lines, 16, y + 5);
  return y + boxH + 4;
}

// ensureSpace utility: call when page overflow is possible
// Returns updated [doc, y, pageNum] after potential page break
function _ensureSpace(doc: jsPDF, y: number, neededSpace: number, pageNum: number): [jsPDF, number, number] {
  if (y + neededSpace > 280) {
    doc.addPage();
    pageNum++;
    addPageHeader(doc, '', pageNum);
    return [doc, 20, pageNum];
  }
  return [doc, y, pageNum];
} void _ensureSpace;

// ── Cover Page ────────────────────────────────────────────────

function buildCoverPage(doc: jsPDF, meta: ReportMeta): void {
  // Background
  fc(doc, BRAND_SLATE);
  doc.rect(0, 0, 210, 80, 'F');

  // Teal accent bar
  fc(doc, BRAND_TEAL);
  doc.rect(0, 80, 210, 4, 'F');

  // Logo/brand name
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(28);
  doc.setFont('helvetica', 'bold');
  doc.text('LedgerSpy', 105, 35, { align: 'center' });

  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text('Forensic Audit Intelligence Platform', 105, 45, { align: 'center' });

  doc.setFontSize(9);
  doc.text('AIR-GAPPED  ·  CLIENT-SIDE ONLY  ·  ZERO DATA EGRESS', 105, 55, { align: 'center' });

  // Air-gap certification
  fc(doc, BRAND_TEAL);
  doc.roundedRect(65, 62, 80, 10, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('✓  AIR-GAPPED SESSION CERTIFIED', 105, 68.5, { align: 'center' });

  // Engagement details
  tc(doc, BRAND_SLATE);
  const startY = 95;
  const fields: Array<[string, string]> = [
    ['Engagement', meta.engagementName],
    ['Auditor', meta.auditorName],
    ['ICAI Membership No.', meta.icaiMemberNo],
    ['Firm', meta.firmName],
    ['Report Date', meta.date],
    ['Ledger Reference', meta.ledgerVersion],
    ['Platform Version', 'LedgerSpy v1.0.0'],
    ['Compliance Reference', 'ICAI FAIS 410 · FAIS 310 · SA 500'],
  ];

  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('ENGAGEMENT DETAILS', 10, startY);
  doc.setLineWidth(0.3);
  dc(doc, BRAND_TEAL);
  doc.line(10, startY + 2, 200, startY + 2);

  let y = startY + 8;
  fields.forEach(([label, value]) => {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    tc(doc, BRAND_SLATE);
    doc.text(`${label}:`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(value || '—', 70, y);
    y += 7;
  });

  // FAIS Compliance note
  y += 10;
  fc(doc, GRAY_LIGHT);
  doc.rect(10, y, 190, 20, 'F');
  doc.setFontSize(8);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(80, 80, 80);
  doc.text(
    'This report has been generated in accordance with ICAI Forensic Accounting and Investigation Standards (FAIS).\n' +
    'All analysis was performed entirely on the auditor\'s local machine. No client data was transmitted to any\n' +
    'external server or cloud service. This document constitutes a court-defensible audit artifact.',
    14,
    y + 5
  );
}

// ── Section 1: Data Integrity ─────────────────────────────────

function buildSection1(
  doc: jsPDF,
  hygiene: HygieneStats,
  tAccount: TAccountState,
  pageNum: number
): number {
  let y = 20;
  addPageHeader(doc, 'Section 1', pageNum);
  y = addSectionTitle(doc, 'SECTION 1 — DATA INTEGRITY & T-RECONCILIATION', y);

  y = addText(doc, 'This section documents all data quality tests performed on the ingested ledger per FAIS 410 Para 3.2.', 14, y) + 4;

  // Metrics table
  const metrics: Array<[string, string, boolean]> = [
    ['Total Rows Ingested', hygiene.totalRows.toLocaleString('en-IN'), false],
    ['Debit Entries (post-filter)', tAccount.debit.length.toLocaleString('en-IN'), false],
    ['Credit Entries (post-filter)', tAccount.credit.length.toLocaleString('en-IN'), false],
    ['Null / Invalid Rows Dropped', hygiene.nullCount.toLocaleString('en-IN'), hygiene.nullCount > 0],
    ['Duplicate Entries Detected', hygiene.duplicateCount.toLocaleString('en-IN'), hygiene.duplicateCount > 0],
    ['Balancing/Context Entries Removed', hygiene.balancingEntries.toLocaleString('en-IN'), false],
    ['Orphan Entries', hygiene.orphanCount.toLocaleString('en-IN'), hygiene.orphanCount > 0],
    ['Total Debit (₹)', tAccount.metadata.totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 }), false],
    ['Total Credit (₹)', tAccount.metadata.totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 }), false],
    ['Variance (₹)', tAccount.metadata.variance.toFixed(2), !tAccount.metadata.isReconciled],
    ['Reconciled', tAccount.metadata.isReconciled ? 'YES — ±₹0.01 tolerance met' : `NO — Variance ₹${tAccount.metadata.variance.toFixed(2)}`, false],
  ];

  metrics.forEach(([label, value, isAlert], i) => {
    const rowY = y + i * 7;
    if (i % 2 === 0) {
      fc(doc, GRAY_LIGHT);
      doc.rect(12, rowY - 4, 186, 7, 'F');
    }
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    tc(doc, BRAND_SLATE);
    doc.text(label, 16, rowY);
    doc.setFont('helvetica', 'normal');
    tc(doc, (isAlert ? BRAND_CRIMSON : BRAND_SLATE));
    doc.text(value, 110, rowY);
  });

  y += metrics.length * 7 + 8;

  // FAIS Citation
  const reconStatus = tAccount.metadata.isReconciled
    ? `Variance: ±₹${tAccount.metadata.variance.toFixed(2)} (${hygiene.variancePct.toFixed(4)}%)`
    : `RECONCILIATION FAILED — Variance: ₹${tAccount.metadata.variance.toFixed(2)}`;

  y = addCitationBox(
    doc,
    `${FAIS_CITATIONS.RECONCILIATION_PASS} ${reconStatus}`,
    y
  );

  return y;
}

// ── Section 2: Digital Frequency Analysis ────────────────────

function buildSection2(
  doc: jsPDF,
  analysis: AnalysisResult,
  pageNum: number
): number {
  addPageHeader(doc, 'Section 2', pageNum);
  let y = 20;

  y = addSectionTitle(doc, 'SECTION 2 — DIGITAL FREQUENCY ANALYSIS (BENFORD\'S LAW)', y);

  const { benford } = analysis;

  y = addText(doc, `Nigrini MAD Score: ${benford.mad.toFixed(4)} — ${benford.conformityLevel.replace(/_/g, ' ')}`, 14, y, { bold: true, size: 10 }) + 2;
  y = addText(doc, `Ledger Health: ${benford.ledgerHealthPct.toFixed(1)}% | Total Transactions Analysed: ${benford.totalTransactions.toLocaleString('en-IN')}`, 14, y) + 4;

  // Per-digit table
  const headers = ['Digit', 'Expected %', 'Observed %', 'Z-Score', 'Status'];
  const colX = [14, 50, 90, 130, 165];

  fc(doc, BRAND_SLATE);
  doc.rect(12, y, 186, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  headers.forEach((h, i) => doc.text(h, colX[i], y + 5.5));
  y += 8;

  benford.digits.forEach((d, i) => {
    if (i % 2 === 0) {
      fc(doc, GRAY_LIGHT);
      doc.rect(12, y, 186, 7, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);

    const statusColor =
      d.alertLevel === 'CRITICAL' ? BRAND_CRIMSON :
      d.alertLevel === 'REVIEW' ? BRAND_AMBER : BRAND_GREEN;

    tc(doc, BRAND_SLATE);
    doc.text(String(d.digit), colX[0], y + 5);
    doc.text(`${(d.expected * 100).toFixed(2)}%`, colX[1], y + 5);
    doc.text(`${(d.observed * 100).toFixed(2)}%`, colX[2], y + 5);
    doc.text(d.zScore.toFixed(4), colX[3], y + 5);

    tc(doc, statusColor as RGB);
    doc.setFont('helvetica', 'bold');
    doc.text(d.alertLevel, colX[4], y + 5);
    y += 7;
  });

  y += 6;

  // FAIS citations for critical digits
  const criticalDigits = benford.digits.filter((d) => d.alertLevel === 'CRITICAL');
  if (criticalDigits.length > 0) {
    for (const d of criticalDigits) {
      y = addCitationBox(
        doc,
        `Pursuant to FAIS 410 Para 4.5, a critical deviation (Z=${d.zScore.toFixed(3)}) in digit ${d.digit} is flagged for substantive testing per SA 500.`,
        y
      );
    }
  } else {
    y = addCitationBox(doc, 'No critical digital frequency anomalies detected. Benford distribution conformity is within acceptable parameters.', y);
  }

  return y;
}

// ── Section 3: Fabrication Heuristics ────────────────────────

function buildSection3(
  doc: jsPDF,
  analysis: AnalysisResult,
  pageNum: number
): number {
  addPageHeader(doc, 'Section 3', pageNum);
  let y = 20;

  y = addSectionTitle(doc, 'SECTION 3 — HUMAN FABRICATION DETECTION (HEURISTIC RULES)', y);

  const { fabrication } = analysis;

  // Rule 1
  y = addText(doc, 'Rule 1 — Threshold Evasion', 14, y, { bold: true }) + 2;
  y = addText(doc,
    fabrication.thresholdEvasion.triggered
      ? `TRIGGERED: ${fabrication.thresholdEvasion.flags.length} threshold-adjacent amounts detected. ${fabrication.thresholdEvasion.totalFlagged.toLocaleString('en-IN')} flagged transactions.`
      : 'NOT TRIGGERED: No abnormal clustering below approval thresholds detected.',
    16, y,
    { color: fabrication.thresholdEvasion.triggered ? BRAND_CRIMSON : BRAND_GREEN }
  ) + 2;

  if (fabrication.thresholdEvasion.triggered) {
    fabrication.thresholdEvasion.flags.slice(0, 5).forEach((flag) => {
      y = addText(doc,
        `  • ₹${flag.amount.toLocaleString('en-IN')} — appears ${flag.count} times (${(flag.frequency * 100).toFixed(2)}% of volume), just below ₹${flag.roundBase.toLocaleString('en-IN')} threshold`,
        18, y, { size: 8 }
      );
    });
    y = addCitationBox(doc, FAIS_CITATIONS.THRESHOLD_EVASION, y);
  }
  y += 4;

  // Rule 2
  y = addText(doc, 'Rule 2 — Trailing Digit Uniformity', 14, y, { bold: true }) + 2;
  y = addText(doc,
    fabrication.trailingDigits.triggered
      ? `TRIGGERED: '00' trailing digits appear at ${(fabrication.trailingDigits.zeroZeroFrequency * 100).toFixed(2)}% (expected ≥ 1.00%). χ² = ${fabrication.trailingDigits.chiSquare.toFixed(2)}`
      : `NOT TRIGGERED: '00' trailing digits appear at ${(fabrication.trailingDigits.zeroZeroFrequency * 100).toFixed(2)}% (within normal range).`,
    16, y,
    { color: fabrication.trailingDigits.triggered ? BRAND_CRIMSON : BRAND_GREEN }
  ) + 4;

  // Rule 3
  y = addText(doc, 'Rule 3 — Velocity Injection', 14, y, { bold: true }) + 2;
  y = addText(doc,
    fabrication.velocityInjection.triggered
      ? `TRIGGERED: ${fabrication.velocityInjection.groups.length} velocity group(s) detected with >3 identical postings. ${fabrication.velocityInjection.totalFlaggedEntries} total suspicious entries.`
      : 'NOT TRIGGERED: No velocity injection pattern detected.',
    16, y,
    { color: fabrication.velocityInjection.triggered ? BRAND_CRIMSON : BRAND_GREEN }
  ) + 2;

  if (fabrication.velocityInjection.triggered) {
    const maxGroups = 5;
    fabrication.velocityInjection.groups.slice(0, maxGroups).forEach((g) => {
      y = addText(doc,
        `  • ${g.date} | ${g.particulars.substring(0, 40)} | ₹${g.amount.toLocaleString('en-IN')} | ${g.side} | ${g.count} entries`,
        18, y, { size: 8 }
      );
    });
    y = addCitationBox(doc, FAIS_CITATIONS.VELOCITY_INJECTION, y);
  }

  return y;
}

// ── Section 4: Anomaly Register ───────────────────────────────

function buildSection4(
  doc: jsPDF,
  analysis: AnalysisResult,
  pageNum: number
): number {
  addPageHeader(doc, 'Section 4', pageNum);
  let y = 20;

  y = addSectionTitle(doc, 'SECTION 4 — ANOMALY REGISTER', y);

  const { alerts } = analysis;

  if (alerts.length === 0) {
    y = addText(doc, 'No alerts triggered. Ledger exhibits normal financial data patterns.', 14, y, { color: BRAND_GREEN }) + 4;
    return y;
  }

  y = addText(doc, `Total Alerts: ${alerts.length} | Risk Score: ${analysis.riskScore}/100`, 14, y, { bold: true }) + 4;

  // Alerts table
  const tableHeaders = ['Alert ID', 'Rule', 'Severity', 'Description'];
  const colXt = [14, 45, 75, 110];

  fc(doc, BRAND_SLATE);
  doc.rect(12, y, 186, 7, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  tableHeaders.forEach((h, i) => doc.text(h, colXt[i], y + 5));
  y += 7;

  alerts.forEach((alert, i) => {
    const rowH = 8;
    if (i % 2 === 0) {
      fc(doc, GRAY_LIGHT);
      doc.rect(12, y, 186, rowH, 'F');
    }

    const severityColor =
      alert.severity === 'CRITICAL' ? BRAND_CRIMSON :
      alert.severity === 'HIGH' ? BRAND_AMBER :
      BRAND_GREEN;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    tc(doc, BRAND_SLATE);
    doc.text(alert.id.substring(0, 12), colXt[0], y + 5);
    doc.text(alert.rule, colXt[1], y + 5);
    tc(doc, severityColor as RGB);
    doc.setFont('helvetica', 'bold');
    doc.text(alert.severity, colXt[2], y + 5);
    tc(doc, BRAND_SLATE);
    doc.setFont('helvetica', 'normal');
    const desc = alert.message.substring(0, 90);
    doc.text(desc, colXt[3], y + 5);
    y += rowH;
  });

  y += 4;
  y = addText(doc, 'Recommended Action: Perform voucher-level verification for all CRITICAL and HIGH alerts per SA 500 — Audit Evidence.', 14, y, { bold: false, size: 8 }) + 4;

  return y;
}

// ── Section 5: Auditor Declaration ───────────────────────────

function buildSection5(doc: jsPDF, meta: ReportMeta, pageNum: number): void {
  addPageHeader(doc, 'Section 5', pageNum);
  let y = 20;

  y = addSectionTitle(doc, 'SECTION 5 — AUDITOR DECLARATION', y);

  y = addText(doc,
    'I, the undersigned, hereby declare that the forensic analysis documented in this report was performed using LedgerSpy v1.0.0, ' +
    'an air-gapped forensic audit intelligence platform. All analysis was conducted entirely on-premise, with zero transmission of ' +
    'client data to any external server or cloud service, in accordance with ICAI Code of Ethics Section 140 (Confidentiality Obligations).',
    14, y
  ) + 6;

  y = addText(doc,
    'The methodologies applied — including Benford\'s Law digital frequency profiling (FAIS 410), fraud risk heuristics (FAIS 310), ' +
    'and audit evidence standards (SA 500) — are consistent with ICAI Forensic Accounting and Investigation Standards.',
    14, y
  ) + 10;

  // Signature block
  const fields: Array<[string, string]> = [
    ['Auditor Name', meta.auditorName],
    ['ICAI Membership No.', meta.icaiMemberNo],
    ['Firm / Organization', meta.firmName],
    ['Engagement Reference', meta.engagementName],
    ['Date of Report', meta.date],
  ];

  fields.forEach(([label, value]) => {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    tc(doc, BRAND_SLATE);
    doc.text(`${label}:`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(value || '_________________________', 75, y);
    y += 8;
  });

  y += 8;
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  doc.text('Signature:', 14, y);
  doc.setLineWidth(0.3);
  dc(doc, BRAND_SLATE);
  doc.line(75, y, 160, y);

  y += 20;
  fc(doc, GRAY_LIGHT);
  doc.rect(10, y, 190, 14, 'F');
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(80, 80, 80);
  doc.text(
    'This report was generated by LedgerSpy v1.0.0. © 2025 LedgerSpy Technologies. Air-Gapped Forensic Intelligence.\n' +
    'CONFIDENTIAL — Restricted to named engagement parties only. Unauthorized distribution is prohibited.',
    14,
    y + 5
  );
}

// ── Main Export Function ──────────────────────────────────────

export function generateFAISReport(
  tAccount: TAccountState,
  analysis: AnalysisResult,
  hygiene: HygieneStats,
  meta: Partial<ReportMeta> = {}
): jsPDF {
  const reportMeta: ReportMeta = {
    engagementName: meta.engagementName ?? 'Unspecified Engagement',
    auditorName: meta.auditorName ?? '',
    icaiMemberNo: meta.icaiMemberNo ?? '',
    firmName: meta.firmName ?? '',
    date: meta.date ?? new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' }),
    ledgerVersion: meta.ledgerVersion ?? `v${Date.now()}`,
  };

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let pageNum = 1;

  // Cover Page
  buildCoverPage(doc, reportMeta);

  // Section 1 — Data Integrity
  doc.addPage();
  pageNum++;
  buildSection1(doc, hygiene, tAccount, pageNum);

  // Section 2 — Benford Analysis
  doc.addPage();
  pageNum++;
  buildSection2(doc, analysis, pageNum);

  // Section 3 — Fabrication Heuristics
  doc.addPage();
  pageNum++;
  buildSection3(doc, analysis, pageNum);

  // Section 4 — Anomaly Register
  doc.addPage();
  pageNum++;
  buildSection4(doc, analysis, pageNum);

  // Section 5 — Auditor Declaration
  doc.addPage();
  pageNum++;
  buildSection5(doc, reportMeta, pageNum);

  return doc;
}

export function downloadReport(
  tAccount: TAccountState,
  analysis: AnalysisResult,
  hygiene: HygieneStats,
  meta?: Partial<ReportMeta>
): void {
  const doc = generateFAISReport(tAccount, analysis, hygiene, meta);
  const fileName = `LedgerSpy_FAIS_Report_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(fileName);
}
