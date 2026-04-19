# LedgerSpy Air-Gap And Security Architecture

## Purpose

This document explains how LedgerSpy handles data locality, process isolation, browser security, and optional AI integrations based on the current codebase. It is intentionally precise: where the system is genuinely air-gapped, that is stated directly; where the system only approximates an air-gap or has exceptions, those exceptions are called out.

This document reflects the implementation in:

- [index.html](/d:/ledgerspy/index.html:1)
- [vite.config.ts](/d:/ledgerspy/vite.config.ts:1)
- [src/components/DataIngestionZone.tsx](/d:/ledgerspy/src/components/DataIngestionZone.tsx:1)
- [src/workers/etl.worker.ts](/d:/ledgerspy/src/workers/etl.worker.ts:1)
- [src/components/SecurityFooter.tsx](/d:/ledgerspy/src/components/SecurityFooter.tsx:1)
- [src/lib/crypto.ts](/d:/ledgerspy/src/lib/crypto.ts:1)
- [src/store/ledger.ts](/d:/ledgerspy/src/store/ledger.ts:1)
- [src/lib/kaleidoscope.ts](/d:/ledgerspy/src/lib/kaleidoscope.ts:1)
- [src/components/AdvancedAnalyticsDashboard.tsx](/d:/ledgerspy/src/components/AdvancedAnalyticsDashboard.tsx:1)
- [server.py](/d:/ledgerspy/server.py:1)
- [modules/llm_memo.py](/d:/ledgerspy/modules/llm_memo.py:1)
- [public/kaleidoscope/kaleidoscope.html](/d:/ledgerspy/public/kaleidoscope/kaleidoscope.html:1)

## Executive Summary

LedgerSpy has a strong local-first core:

- Main ledger ingestion, ETL, reconciliation, Benford analysis, fabrication heuristics, outlier detection, entity analysis, and composite risk scoring run in the browser and in a local Web Worker.
- The main workflow does not require a remote server to process uploaded ledger data.
- The UI enforces a restrictive Content Security Policy for the primary app and exposes a local-only analytics backend on `localhost`.

However, LedgerSpy is not uniformly or strictly air-gapped across all features in its current state.

The main exceptions are:

- The optional Advanced Analytics path sends the uploaded CSV from the browser to a local FastAPI server on `http://localhost:8010`.
- The optional AI memo/sidebar conclusion features send prompts from that local server to Ollama on `http://localhost:11434`.
- The standalone Kaleidoscope page currently includes a direct fetch to `https://api.anthropic.com/v1/messages`, which is not air-gapped.
- The main HTML currently loads Google Fonts, and the Vite dev CSP still permits CDN connections in development.
- The backend CORS policy is fully open (`allow_origins=["*"]`), which is acceptable for local prototyping but weak for a hardened air-gapped deployment.

The correct security claim today is:

`The main forensic ledger analysis path is local-first and can operate without external network egress, but the full product includes optional localhost services and at least one non-air-gapped visualization path that must be disabled or remediated before making a strict end-to-end air-gap claim.`

## Security Model By Layer

### 1. Browser Application Layer

The main React application is served from the local frontend and uses a CSP defined in [index.html](/d:/ledgerspy/index.html:8).

Current production HTML CSP:

- `default-src 'self'`
- `script-src 'self' 'unsafe-inline' 'unsafe-eval'`
- `style-src 'self' 'unsafe-inline'`
- `img-src 'self' data: blob:`
- `font-src 'self' data: https://fonts.gstatic.com`
- `connect-src 'self' http://localhost:8010 http://127.0.0.1:8010`
- `worker-src 'self' blob:`

Security implications:

- The main app is limited to self-hosted scripts and explicitly whitelisted localhost API calls.
- Browser worker creation is constrained to same-origin or blob workers.
- Network egress from the main app is intended to be limited to the local analytics API.

Current caveats:

- `unsafe-inline` and `unsafe-eval` materially weaken CSP strength.
- Google Fonts are still referenced in [index.html](/d:/ledgerspy/index.html:12), which requires external network access.
- In development, [vite.config.ts](/d:/ledgerspy/vite.config.ts:17) additionally permits:
  - `https://cdn.jsdelivr.net`
  - `https://cdnjs.cloudflare.com`
  - `https://fonts.googleapis.com`

Conclusion:

- The main app is partially constrained by CSP, but not yet hardened to a strict no-egress baseline.

### 2. Main Ledger Ingestion And Analysis Path

The main upload flow lives in [DataIngestionZone.tsx](/d:/ledgerspy/src/components/DataIngestionZone.tsx:1).

Process:

1. The user uploads a CSV through the browser.
2. The file is read locally with `FileReader`.
3. Headers are parsed locally with PapaParse preview mode.
4. Column mapping is collected from the user and stored in `sessionStorage`.
5. CSV processing is delegated to a Web Worker created from [etl.worker.ts](/d:/ledgerspy/src/workers/etl.worker.ts:1).
6. The worker runs ETL and analysis engines entirely in-process.

Key security properties:

- No network request is required to parse the uploaded ledger.
- The raw CSV is handled in browser memory.
- The main analysis engines are local TypeScript modules, not remote services.
- Heavy computation is isolated into a Web Worker, reducing UI-thread coupling and limiting accidental leakage through UI-side code paths.

What runs locally in the worker:

- CSV parsing with PapaParse
- ETL pipeline
- reconciliation checks
- Benford analysis
- fabrication heuristics
- outlier detection
- entity extraction and relational analysis
- composite risk scoring
- narrative generation

This is the strongest part of the air-gap story.

### 3. State Storage And Persistence

LedgerSpy uses Zustand state in [ledger.ts](/d:/ledgerspy/src/store/ledger.ts:1).

Important stored values:

- `tAccount`
- `analysisResult`
- `hygieneStats`
- `sourceCsv`
- `sourceFilename`

Persistence-related behaviors:

- Column mappings are written to `sessionStorage` in [DataIngestionZone.tsx](/d:/ledgerspy/src/components/DataIngestionZone.tsx:401).
- Kaleidoscope payloads are written to `localStorage` by [kaleidoscope.ts](/d:/ledgerspy/src/lib/kaleidoscope.ts:259).
- The main uploaded CSV is retained in application memory through `sourceCsv`.

Security implications:

- `sessionStorage` is tab-scoped and cleared when the tab/session ends, which is relatively low persistence.
- `localStorage` persists across reloads, which is materially more durable and should be treated as sensitive storage.
- If a system requirement is “no ledger-derived persistence on disk,” `localStorage` is a gap because browsers persist it to profile storage on the workstation.

Recommendation:

- For a stricter air-gap posture, replace Kaleidoscope `localStorage` bridging with `postMessage`, `BroadcastChannel`, or in-memory shared state where possible.

### 4. Security Monitoring In The UI

The UI includes a network activity monitor in [SecurityFooter.tsx](/d:/ledgerspy/src/components/SecurityFooter.tsx:1).

What it does:

- Wraps `window.fetch`
- Wraps `XMLHttpRequest.prototype.open`
- Treats non-whitelisted origins as a security violation
- Exposes an “AIR GAPPED — No data transmitted” footer state

Allowed endpoints:

- `http://localhost:8010`
- `http://127.0.0.1:8010`

Strengths:

- Useful operational indicator
- Makes unexpected browser-side network calls visible
- Helps detect accidental frontend egress beyond the intended localhost API

Limitations:

- It is a runtime detector, not a hard preventer.
- It only instruments `fetch` and XHR in the page context.
- It does not prevent non-browser processes from making network calls.
- It does not cover WebSocket, EventSource, Beacon API, service workers, or network activity originating from the Python backend.
- It would mark Ollama or other localhost ports as violations unless routed through the approved API path.

Conclusion:

- The footer is a useful tamper/egress signal, not a complete enforcement boundary.

### 5. Cryptographic And Integrity Controls

Ledger entry IDs are generated in [crypto.ts](/d:/ledgerspy/src/lib/crypto.ts:1).

Implemented controls:

- `sha256()` uses the Web Crypto API for real SHA-256.
- `generateEntryId()` currently uses `sha256Sync()`.

Important caveat:

- `sha256Sync()` is not actually SHA-256.
- It is a deterministic, hash-like, FNV-inspired function used as a fast local ID generator.
- The inline comment explicitly says it is “not cryptographically strong.”

Security meaning:

- This is suitable for deterministic local deduplication and stable IDs.
- It is not suitable as a cryptographic integrity proof, evidence seal, or tamper-evident chain of custody primitive.

Recommendation:

- If the documentation or reports imply cryptographic assurance, switch `generateEntryId()` to real SHA-256 and use an async batching strategy if performance is a concern.

## Local Services And Optional Analytics

### 6. Local Analytics Backend

Advanced Analytics is intentionally separated from the main browser-only analysis path.

Frontend:

- [AdvancedAnalyticsDashboard.tsx](/d:/ledgerspy/src/components/AdvancedAnalyticsDashboard.tsx:1)
- API base from [api.ts](/d:/ledgerspy/src/lib/api.ts:1)

Backend:

- [server.py](/d:/ledgerspy/server.py:1)
- exposed on `http://localhost:8010`

What happens:

- The browser sends `sourceCsv` to `/api/advanced-analyze`.
- The Python server parses the client CSV locally.
- The Python server loads local benchmark datasets from the `data/` directory.
- The Python server computes:
  - benchmark stats
  - Monte Carlo simulation
  - anomaly detection

Security properties:

- Data stays on the same machine if `localhost` is trusted and the host is not multi-tenant.
- No external network is required for Phases 1-3 in the advanced analytics backend itself.

Security caveats:

- This is no longer “browser-only”; it becomes “same-host local service.”
- The backend CORS policy is fully open in [server.py](/d:/ledgerspy/server.py:49).
- The API binds to `0.0.0.0` in [server.py](/d:/ledgerspy/server.py:266), which exposes it beyond loopback if host firewalling permits it.

Implications:

- On a hardened workstation, this may still be acceptable.
- In a strict air-gapped or evidentiary environment, binding to `0.0.0.0` is broader than necessary.

Recommendation:

- Bind the backend to `127.0.0.1` only.
- Restrict `allow_origins` to the frontend origin instead of `*`.

### 7. Ollama And Local LLM Usage

Phase 4 AI generation is implemented in [modules/llm_memo.py](/d:/ledgerspy/modules/llm_memo.py:1).

What it does:

- Posts prompts to `http://localhost:11434/api/generate`
- Uses model `phi3:latest`
- Generates:
  - audit memo
  - sidebar conclusion

Security properties:

- If Ollama runs locally with local weights, prompt data remains on the workstation.
- This can still fit an on-premise, no-cloud model.

Security caveats:

- This is not “no network activity”; it is local loopback traffic.
- Air-gap claims must distinguish `no external network egress` from `no network traffic at all`.
- If Ollama is configured with remote model pulls or the host is not isolated, the risk model changes.

Recommended claim:

`The AI memo capability can operate without cloud egress when backed by a locally running Ollama instance and locally available phi3:latest model weights.`

## Visualization Security

### 8. Kaleidoscope Integration

The main app writes Kaleidoscope payloads through [kaleidoscope.ts](/d:/ledgerspy/src/lib/kaleidoscope.ts:1) and opens the visualization in a new tab.

Current bridge:

- The visualization payload is serialized to `localStorage`.
- The visualization page reads it back and renders locally.

Strengths:

- The sync path between the main dashboard and the visualization does not require a remote server.
- It works entirely inside the browser.

Caveats:

- `localStorage` persistence leaves forensic data in browser profile storage.
- Large payloads may be truncated or sampled to fit storage limits.

### 9. Kaleidoscope Standalone Page Is Not Fully Air-Gapped

The current standalone Kaleidoscope page at [public/kaleidoscope/kaleidoscope.html](/d:/ledgerspy/public/kaleidoscope/kaleidoscope.html:854) contains a direct browser fetch to:

- `https://api.anthropic.com/v1/messages`

That means:

- This page is not air-gapped.
- It is not even localhost-only.
- If used, it can transmit transaction-derived prompts to an external API.

This is the single clearest contradiction to an end-to-end air-gap claim in the current repo.

Recommendation:

- Remove the external Anthropic call entirely.
- Replace it with:
  - local heuristic explanation only, or
  - localhost API proxy to local Ollama only, or
  - explicit disabled state in air-gapped mode

## Network Egress Analysis

### 10. What Is Local-Only Today

These paths are local-only when run as intended:

- main CSV upload and ETL
- main forensic analysis in Web Worker
- report generation in browser
- advanced analytics to `localhost:8010`
- optional Ollama memo generation to `localhost:11434`

### 11. What Still Reaches Outside The Machine

These code paths still depend on or permit external access:

- Google Fonts from [index.html](/d:/ledgerspy/index.html:12)
- dev-time CSP allowances in [vite.config.ts](/d:/ledgerspy/vite.config.ts:17)
- Kaleidoscope direct Anthropic request in [kaleidoscope.html](/d:/ledgerspy/public/kaleidoscope/kaleidoscope.html:854)

Therefore:

- The system is not currently suitable for a strict “zero external egress under all UI paths” certification without remediation.

## Threat Model

### 12. Threats Addressed Reasonably Well

- Accidental cloud upload during the main browser analysis path
- UI freezing or cross-thread coupling during heavy ETL and scoring
- Casual misuse of remote APIs from the main app via CSP and footer monitoring
- Same-session data loss through explicit state management and local report generation

### 13. Threats Only Partially Addressed

- Persistence of sensitive visualization payloads in browser storage
- Unauthorized browser-side network egress outside wrapped `fetch` and XHR paths
- Localhost service exposure broader than loopback
- Overstated cryptographic integrity assumptions around entry IDs
- CORS overexposure on the Python backend

### 14. Threats Not Fully Addressed

- External API egress from Kaleidoscope
- Workstation compromise, browser compromise, or malicious extensions
- OS-level leakage, swap/pagefile leakage, browser disk cache, crash dumps
- Supply-chain trust for dev-time CDNs and fonts
- Host-level firewall policy enforcement

## Compliance Positioning

### 15. What Can Be Defended Today

The following statement is supportable:

`LedgerSpy’s primary forensic ledger workflow performs ingestion, reconciliation, statistical analysis, heuristic detection, entity analysis, scoring, and report generation locally in the browser and a local Web Worker without requiring external cloud services. Optional advanced analytics and LLM-assisted memo generation rely on localhost services.`

### 16. What Should Not Be Claimed Without Remediation

Do not currently claim:

- “The entire product is fully air-gapped”
- “Zero network activity occurs”
- “No data can leave the machine”
- “All identifiers are cryptographically hashed”

Those statements are too broad for the present implementation.

## Hardening Plan

### 17. Required To Reach A Strict Air-Gapped Posture

1. Remove all external browser fetches from Kaleidoscope.
2. Remove Google Fonts and vendor fonts locally.
3. Remove dev CSP allowances for public CDNs in hardened builds.
4. Change the backend bind address from `0.0.0.0` to `127.0.0.1`.
5. Restrict backend CORS to the exact frontend origin.
6. Replace Kaleidoscope `localStorage` bridge with a non-persistent mechanism.
7. Replace `sha256Sync()` usage for any integrity-sensitive purpose with real SHA-256.

### 18. Recommended Additional Controls

- Add a build-time `AIR_GAPPED=true` mode that disables all optional networked features.
- Add a single security policy module listing every allowed origin and endpoint.
- Add browser tests asserting no off-policy requests are made.
- Add backend logging for every inbound request with explicit data classification.
- Add a workstation deployment guide covering:
  - firewall rules
  - offline model provisioning
  - browser extension lockdown
  - disk encryption
  - profile/cache clearing

## Operator Guidance

### 19. Safe Deployment Pattern

For the closest practical air-gapped deployment:

- run the frontend locally
- run the analytics API on `127.0.0.1:8010`
- run Ollama locally on `127.0.0.1:11434`
- remove internet access from the workstation
- disable the standalone Kaleidoscope external AI path
- self-host fonts and static assets

### 20. Practical Interpretation

LedgerSpy should currently be described as:

`a local-first forensic audit platform with an air-gap-oriented main workflow, plus optional localhost analytics and AI services, but with remaining exceptions that must be removed before asserting strict end-to-end air-gap enforcement.`

