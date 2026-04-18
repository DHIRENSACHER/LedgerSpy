// ============================================================
// LedgerSpy — Entity Relationship & Fuzzy Matching Engine
// PRD Section 7.3 — NexusRelationalMap / FuzzyEntityMatrix
// ============================================================

import type { LedgerEntry, EntityNode, EntityEdge, EntityMatch } from '@/types';

// ── Jaro-Winkler Similarity ───────────────────────────────────

function jaroSimilarity(s1: string, s2: string): number {
  if (s1 === s2) return 1.0;
  const len1 = s1.length;
  const len2 = s2.length;
  if (len1 === 0 || len2 === 0) return 0.0;

  const matchDist = Math.floor(Math.max(len1, len2) / 2) - 1;
  if (matchDist < 0) return 0.0;

  const s1Matches = new Uint8Array(len1);
  const s2Matches = new Uint8Array(len2);

  let matches = 0;
  let transpositions = 0;

  for (let i = 0; i < len1; i++) {
    const start = Math.max(0, i - matchDist);
    const end = Math.min(i + matchDist + 1, len2);
    for (let j = start; j < end; j++) {
      if (s2Matches[j] || s1[i] !== s2[j]) continue;
      s1Matches[i] = 1;
      s2Matches[j] = 1;
      matches++;
      break;
    }
  }

  if (matches === 0) return 0.0;

  let k = 0;
  for (let i = 0; i < len1; i++) {
    if (!s1Matches[i]) continue;
    while (!s2Matches[k]) k++;
    if (s1[i] !== s2[k]) transpositions++;
    k++;
  }

  return (
    (matches / len1 +
      matches / len2 +
      (matches - transpositions / 2) / matches) /
    3
  );
}

function jaroWinklerSimilarity(s1: string, s2: string, p = 0.1): number {
  const jaro = jaroSimilarity(s1, s2);
  const prefix = Math.min(
    4,
    [...s1].findIndex((c, i) => c !== s2[i]) === -1
      ? Math.min(s1.length, s2.length)
      : [...s1].findIndex((c, i) => c !== s2[i])
  );
  return jaro + prefix * p * (1 - jaro);
}

function normalizeEntityName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\b(ltd|limited|pvt|private|co|company|corp|corporation|inc|llp)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// ── Entity Extraction ─────────────────────────────────────────

/**
 * Extract unique entity names from ledger entries (Particulars column).
 */
export function extractEntities(
  debit: LedgerEntry[],
  credit: LedgerEntry[]
): string[] {
  const seen = new Set<string>();
  const entities: string[] = [];

  const process = (entries: LedgerEntry[]): void => {
    for (const entry of entries) {
      const name = entry.particulars.trim();
      if (name && !seen.has(name)) {
        seen.add(name);
        entities.push(name);
      }
    }
  };

  process(debit);
  process(credit);
  return entities;
}

// ── Entity Node Building ──────────────────────────────────────

export function buildEntityNodes(
  debit: LedgerEntry[],
  credit: LedgerEntry[]
): EntityNode[] {
  const nodeMap = new Map<
    string,
    { transactionCount: number; totalVolume: number }
  >();

  const process = (entries: LedgerEntry[]): void => {
    for (const entry of entries) {
      const name = entry.particulars.trim();
      if (!name) continue;
      const existing = nodeMap.get(name) ?? { transactionCount: 0, totalVolume: 0 };
      existing.transactionCount++;
      existing.totalVolume += Math.abs(entry.amount);
      nodeMap.set(name, existing);
    }
  };

  process(debit);
  process(credit);

  const allVolumes = [...nodeMap.values()].map((v) => v.totalVolume);
  const maxVolume = Math.max(...allVolumes, 1);

  return [...nodeMap.entries()].map(([name, stats]) => ({
    id: name,
    name,
    transactionCount: stats.transactionCount,
    totalVolume: stats.totalVolume,
    riskScore: Math.round((stats.totalVolume / maxVolume) * 100),
  }));
}

// ── Entity Edge Building ──────────────────────────────────────

export function buildEntityEdges(
  debit: LedgerEntry[],
  credit: LedgerEntry[]
): EntityEdge[] {
  // Build edges from debit → credit for same date/amount pairs
  const edgeMap = new Map<
    string,
    { weight: number; transactionCount: number; volume: number }
  >();

  // Create date+amount index from debit
  const debitIndex = new Map<string, LedgerEntry[]>();
  for (const d of debit) {
    const key = `${d.date}|${d.amount.toFixed(2)}`;
    const existing = debitIndex.get(key) ?? [];
    existing.push(d);
    debitIndex.set(key, existing);
  }

  // Match credit entries to debit entries
  for (const c of credit) {
    const key = `${c.date}|${c.amount.toFixed(2)}`;
    const matches = debitIndex.get(key);
    if (!matches) continue;

    for (const d of matches) {
      const edgeKey = `${d.particulars}→${c.particulars}`;
      const existing = edgeMap.get(edgeKey) ?? {
        weight: 0,
        transactionCount: 0,
        volume: 0,
      };
      existing.weight++;
      existing.transactionCount++;
      existing.volume += Math.abs(c.amount);
      edgeMap.set(edgeKey, existing);
    }
  }

  return [...edgeMap.entries()].map(([key, stats]) => {
    const [source, target] = key.split('→');
    return {
      source,
      target,
      weight: stats.weight,
      transactionCount: stats.transactionCount,
      volume: stats.volume,
    };
  });
}

// ── Fuzzy Entity Matching ─────────────────────────────────────

const MATCH_THRESHOLD_NEAR = 0.80;
const MATCH_THRESHOLD_EXACT = 0.98;
const MAX_ENTITY_PAIRS = 500;  // Performance guard for large datasets

export function findFuzzyEntityMatches(entities: string[]): EntityMatch[] {
  const matches: EntityMatch[] = [];
  const normalized = entities.map(normalizeEntityName);

  // Limit comparisons for performance
  const limit = Math.min(entities.length, MAX_ENTITY_PAIRS);

  for (let i = 0; i < limit; i++) {
    for (let j = i + 1; j < limit; j++) {
      const score = jaroWinklerSimilarity(normalized[i], normalized[j]);
      if (score >= MATCH_THRESHOLD_NEAR) {
        let matchType: EntityMatch['matchType'] = 'NEAR_DUPLICATE';
        if (score >= MATCH_THRESHOLD_EXACT) matchType = 'EXACT';

        matches.push({
          entity1: entities[i],
          entity2: entities[j],
          similarityScore: parseFloat(score.toFixed(4)),
          matchType,
        });
      }
    }
  }

  // Sort by score descending
  matches.sort((a, b) => b.similarityScore - a.similarityScore);
  return matches;
}

/**
 * Compute relational centrality risk score (0–100).
 * Based on max node volume and edge density.
 */
export function relationalRiskContribution(
  nodes: EntityNode[],
  edges: EntityEdge[]
): number {
  if (nodes.length === 0) return 0;

  const maxNodeRisk = Math.max(...nodes.map((n) => n.riskScore), 0);
  const edgeDensity =
    nodes.length > 1
      ? Math.min(100, (edges.length / (nodes.length * (nodes.length - 1))) * 200)
      : 0;

  return Math.round(maxNodeRisk * 0.6 + edgeDensity * 0.4);
}
