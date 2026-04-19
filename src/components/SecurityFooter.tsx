// ============================================================
// LedgerSpy — SecurityFooter Component
// PRD Section 8.7 — Air-Gap Status + Resource Stats
// ============================================================

import React, { useState, useEffect, useRef } from 'react';
import { ADVANCED_ANALYTICS_API_BASE } from '@/lib/api';

interface ResourceStats {
  memoryMB: number | null;
  cpuPct: number | null;
}

const ALLOWED_LOCAL_ENDPOINTS = new Set([
  ADVANCED_ANALYTICS_API_BASE,
  'http://127.0.0.1:8010',
]);

const SecurityFooter: React.FC = () => {
  const [isAirGapped, setIsAirGapped] = useState(true);
  const [resources, setResources] = useState<ResourceStats>({
    memoryMB: null,
    cpuPct: null,
  });
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Monitor network requests
  useEffect(() => {
    const originalFetch = window.fetch;
    const originalXHROpen = XMLHttpRequest.prototype.open;

    const isAllowedRequest = (input: string | URL): boolean => {
      try {
        const url = typeof input === 'string' ? new URL(input, window.location.origin) : new URL(input.toString(), window.location.origin);
        return ALLOWED_LOCAL_ENDPOINTS.has(url.origin);
      } catch {
        return false;
      }
    };

    const handleNetworkViolation = () => {
      setIsAirGapped(false);
      console.error('[LedgerSpy] SECURITY VIOLATION: Network request detected in air-gapped session');
    };

    window.fetch = (...args) => {
      if (args[0] && isAllowedRequest(args[0] as string | URL)) {
        return originalFetch.apply(window, args);
      }
      handleNetworkViolation();
      return originalFetch.apply(window, args);
    };

    XMLHttpRequest.prototype.open = function (
      method: string,
      url: string | URL,
      async: boolean = true,
      username?: string | null,
      password?: string | null
    ) {
      if (isAllowedRequest(url)) {
        return originalXHROpen.call(this, method, url, async, username, password);
      }
      handleNetworkViolation();
      return originalXHROpen.call(this, method, url, async, username, password);
    };

    return () => {
      window.fetch = originalFetch;
      XMLHttpRequest.prototype.open = originalXHROpen;
    };
  }, []);

  // Poll memory usage
  useEffect(() => {
    const updateStats = () => {
      const perf = performance as Performance & {
        memory?: { usedJSHeapSize: number; totalJSHeapSize: number };
      };

      if (perf.memory) {
        const memoryMB = Math.round(perf.memory.usedJSHeapSize / 1024 / 1024);
        setResources((prev) => ({ ...prev, memoryMB }));
      }
    };

    updateStats();
    intervalRef.current = setInterval(updateStats, 3000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  return (
    <footer
      className="flex items-center justify-between px-6 py-2"
      style={{
        background: 'var(--bg-base)',
        boxShadow: '0 -4px 12px var(--shadow-dark), 0 2px 6px var(--shadow-light)',
        borderTop: '1px solid rgba(195, 200, 207, 0.5)',
        minHeight: '40px',
        zIndex: 40,
      }}
      role="contentinfo"
      aria-label="Security status footer"
    >
      {/* Air-Gap Status */}
      <div
        className="flex items-center gap-2"
        role="status"
        aria-live="polite"
        aria-label={isAirGapped ? 'Air-gapped — no data transmitted' : 'WARNING: Network activity detected'}
      >
        <div
          style={{
            width: '8px',
            height: '8px',
            borderRadius: '50%',
            background: isAirGapped ? '#22c55e' : '#dc2626',
            animation: isAirGapped ? 'pulse-green 2s infinite' : 'pulse-red 1s infinite',
          }}
          aria-hidden="true"
        />
        <span
          className="text-xs font-bold"
          style={{
            color: isAirGapped ? '#16a34a' : '#dc2626',
            letterSpacing: '0.06em',
            fontFamily: 'Courier New, monospace',
          }}
        >
          {isAirGapped ? 'AIR GAPPED — No data transmitted' : '⚠ NETWORK ACTIVITY DETECTED'}
        </span>

        {/* ICAI badge */}
        <div
          className="hidden sm:flex items-center gap-1 ml-3 px-2 py-0.5 rounded"
          style={{
            background: 'rgba(20, 184, 166, 0.1)',
            border: '1px solid rgba(20, 184, 166, 0.25)',
            fontSize: '0.6rem',
            color: 'var(--color-teal)',
            fontWeight: 700,
            letterSpacing: '0.06em',
          }}
          aria-label="ICAI FAIS compliant"
        >
          ICAI FAIS COMPLIANT
        </div>
      </div>

      {/* Center: Version */}
      <div className="hidden md:flex items-center gap-4 text-xs" style={{ color: '#475569' }}>
        <span>LedgerSpy v1.0.0</span>
        <span aria-hidden="true">·</span>
        <span>FAIS 410 · 310 · SA 500</span>
        <span aria-hidden="true">·</span>
        <span>© 2025 LedgerSpy Technologies</span>
      </div>

      {/* Resource Stats */}
      <div className="flex items-center gap-4" aria-label="System resource usage">
        {resources.memoryMB !== null && (
          <div
            className="flex items-center gap-1.5 text-xs"
            style={{ fontFamily: 'Courier New, monospace', color: '#64748b' }}
            aria-label={`Memory usage: ${resources.memoryMB} megabytes`}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="2" y="7" width="20" height="14" rx="2" />
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
            </svg>
            <span>{resources.memoryMB} MB</span>
          </div>
        )}

        {/* CSP indicator */}
        <div
          className="flex items-center gap-1 text-xs"
          style={{ color: '#475569', fontFamily: 'Courier New, monospace' }}
          aria-label="Content Security Policy active"
          title="Content-Security-Policy: connect-src 'self' http://localhost:8010 http://127.0.0.1:8010"
        >
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2" aria-hidden="true">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          </svg>
          <span style={{ color: '#22c55e' }}>CSP</span>
        </div>
      </div>
    </footer>
  );
};

export default SecurityFooter;
