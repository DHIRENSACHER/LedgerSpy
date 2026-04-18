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

function compactEntityName(name: string): string {
  return name.replace(/\s+/g, '');
}

function consonantSkeleton(name: string): string {
  return compactEntityName(name).replace(/[aeiou]/g, '');
}

function tokenPrefixes(name: string): string[] {
  const seen = new Set<string>();
  const prefixes: string[] = [];

  for (const token of name.split(' ')) {
    if (token.length < 3) continue;
    const prefix = token.slice(0, 4);
    if (!seen.has(prefix)) {
      seen.add(prefix);
      prefixes.push(prefix);
    }
  }

  return prefixes;
}

function areComparableLengths(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  const minLen = Math.min(a.length, b.length);
  if (maxLen === 0) return false;
  return (maxLen - minLen) / maxLen <= 0.45;
}

function sharedLeadingDigitToken(a: string, b: string): boolean {
  const aDigits: string[] = a.match(/\d+/g) ?? [];
  const bDigits: string[] = b.match(/\d+/g) ?? [];
  if (aDigits.length === 0 || bDigits.length === 0) return true;
  return aDigits.some((token) => bDigits.includes(token));
}

interface EntityCandidateProfile {
  original: string;
  normalized: string;
  compact: string;
  skeleton: string;
  lengthBand: number;
  tokenPrefixes: string[];
}

interface EntityActivityProfile {
  amounts: Set<string>;
  dates: Set<string>;
  references: Set<string>;
  transactionCount: number;
  totalVolume: number;
}

function buildEntityCandidateProfiles(entities: string[]): EntityCandidateProfile[] {
  return entities.map((original) => {
    const normalized = normalizeEntityName(original);
    const compact = compactEntityName(normalized);

    return {
      original,
      normalized,
      compact,
      skeleton: consonantSkeleton(normalized),
      lengthBand: Math.floor(compact.length / 3),
      tokenPrefixes: tokenPrefixes(normalized),
    };
  });
}

function addToBucket(
  bucketMap: Map<string, number[]>,
  key: string,
  index: number
): void {
  const existing = bucketMap.get(key);
  if (existing) {
    existing.push(index);
    return;
  }
  bucketMap.set(key, [index]);
}

function buildCandidateBuckets(
  profiles: EntityCandidateProfile[]
): Map<string, number[]> {
  const buckets = new Map<string, number[]>();

  profiles.forEach((profile, index) => {
    if (!profile.compact) return;

    addToBucket(
      buckets,
      `prefix:${profile.compact.slice(0, 4)}:${profile.lengthBand}`,
      index
    );

    addToBucket(
      buckets,
      `skeleton:${profile.skeleton.slice(0, 6)}:${profile.lengthBand}`,
      index
    );

    for (const prefix of profile.tokenPrefixes) {
      addToBucket(buckets, `token:${prefix}:${profile.lengthBand}`, index);
    }
  });

  return buckets;
}

function gatherCandidateIndices(
  profile: EntityCandidateProfile,
  buckets: Map<string, number[]>
): Set<number> {
  const candidates = new Set<number>();

  const keys = [
    `prefix:${profile.compact.slice(0, 4)}:${profile.lengthBand}`,
    `skeleton:${profile.skeleton.slice(0, 6)}:${profile.lengthBand}`,
    ...profile.tokenPrefixes.map((prefix) => `token:${prefix}:${profile.lengthBand}`),
  ];

  for (const key of keys) {
    const bucket = buckets.get(key);
    if (!bucket) continue;
    for (const idx of bucket) candidates.add(idx);
  }

  return candidates;
}

function buildEntityActivityProfiles(
  debit: LedgerEntry[],
  credit: LedgerEntry[]
): Map<string, EntityActivityProfile> {
  const activity = new Map<string, EntityActivityProfile>();

  const process = (entries: LedgerEntry[]): void => {
    for (const entry of entries) {
      const key = entry.particulars.trim();
      if (!key) continue;

      const existing = activity.get(key) ?? {
        amounts: new Set<string>(),
        dates: new Set<string>(),
        references: new Set<string>(),
        transactionCount: 0,
        totalVolume: 0,
      };

      existing.amounts.add(entry.amount.toFixed(2));
      existing.dates.add(entry.date);
      if (entry.jf.trim()) existing.references.add(entry.jf.trim());
      existing.transactionCount++;
      existing.totalVolume += Math.abs(entry.amount);
      activity.set(key, existing);
    }
  };

  process(debit);
  process(credit);
  return activity;
}

function countSharedValues(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 || right.size === 0) return 0;
  const [smaller, larger] = left.size <= right.size ? [left, right] : [right, left];
  let shared = 0;
  for (const value of smaller) {
    if (larger.has(value)) shared++;
  }
  return shared;
}

function collectSharedAmountExamples(left: Set<string>, right: Set<string>): number[] {
  if (left.size === 0 || right.size === 0) return [];
  const [smaller, larger] = left.size <= right.size ? [left, right] : [right, left];
  const examples: number[] = [];

  for (const value of smaller) {
    if (!larger.has(value)) continue;
    examples.push(Number(value));
    if (examples.length >= 3) break;
  }

  return examples.sort((a, b) => b - a);
}

function computePatternScore(
  sharedAmounts: number,
  sharedDates: number,
  sharedReferences: number,
  left: EntityActivityProfile,
  right: EntityActivityProfile
): number {
  const amountBase = Math.max(1, Math.min(left.amounts.size, right.amounts.size));
  const dateBase = Math.max(1, Math.min(left.dates.size, right.dates.size));
  const refBase = Math.max(1, Math.min(left.references.size, right.references.size));

  const amountOverlap = sharedAmounts / amountBase;
  const dateOverlap = sharedDates / dateBase;
  const refOverlap = sharedReferences / refBase;

  return Math.round(
    Math.min(
      100,
      amountOverlap * 45 +
      dateOverlap * 30 +
      refOverlap * 25
    )
  );
}

function computeEntityPairRiskScore(
  similarityScore: number,
  patternScore: number,
  left: EntityActivityProfile,
  right: EntityActivityProfile
): number {
  const combinedTransactions = left.transactionCount + right.transactionCount;
  const volumeSkewBase = Math.max(left.totalVolume, right.totalVolume, 1);
  const volumeAlignment = 1 - Math.abs(left.totalVolume - right.totalVolume) / volumeSkewBase;
  const activitySignal = Math.min(1, combinedTransactions / 20);

  return Math.round(
    Math.min(
      100,
      similarityScore * 55 +
      (patternScore / 100) * 30 +
      volumeAlignment * 10 +
      activitySignal * 5
    )
  );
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

export function findFuzzyEntityMatches(
  entities: string[],
  debit: LedgerEntry[],
  credit: LedgerEntry[]
): EntityMatch[] {
  const matches: EntityMatch[] = [];
  const profiles = buildEntityCandidateProfiles(entities);
  const buckets = buildCandidateBuckets(profiles);
  const seenPairs = new Set<string>();
  const activityProfiles = buildEntityActivityProfiles(debit, credit);

  for (let i = 0; i < profiles.length; i++) {
    const left = profiles[i];
    if (!left.compact) continue;

    const candidateIndices = gatherCandidateIndices(left, buckets);

    for (const j of candidateIndices) {
      if (j <= i) continue;

      const right = profiles[j];
      if (!right.compact) continue;

      if (!areComparableLengths(left.compact, right.compact)) continue;
      if (!sharedLeadingDigitToken(left.compact, right.compact)) continue;

      const pairKey = `${i}:${j}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const score = jaroWinklerSimilarity(left.normalized, right.normalized);
      if (score >= MATCH_THRESHOLD_NEAR) {
        const leftActivity = activityProfiles.get(left.original);
        const rightActivity = activityProfiles.get(right.original);
        if (!leftActivity || !rightActivity) continue;

        const sharedAmountPatterns = countSharedValues(leftActivity.amounts, rightActivity.amounts);
        const sharedDatePatterns = countSharedValues(leftActivity.dates, rightActivity.dates);
        const sharedReferencePatterns = countSharedValues(leftActivity.references, rightActivity.references);
        const patternScore = computePatternScore(
          sharedAmountPatterns,
          sharedDatePatterns,
          sharedReferencePatterns,
          leftActivity,
          rightActivity
        );
        const riskScore = computeEntityPairRiskScore(score, patternScore, leftActivity, rightActivity);

        let matchType: EntityMatch['matchType'] = 'NEAR_DUPLICATE';
        if (score >= MATCH_THRESHOLD_EXACT) matchType = 'EXACT';

        matches.push({
          entity1: left.original,
          entity2: right.original,
          similarityScore: parseFloat(score.toFixed(4)),
          matchType,
          sharedAmountPatterns,
          sharedDatePatterns,
          sharedReferencePatterns,
          sharedAmountExamples: collectSharedAmountExamples(leftActivity.amounts, rightActivity.amounts),
          transactionCount1: leftActivity.transactionCount,
          transactionCount2: rightActivity.transactionCount,
          totalVolume1: leftActivity.totalVolume,
          totalVolume2: rightActivity.totalVolume,
          riskScore,
          patternScore,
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
