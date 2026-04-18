// ============================================================
// LedgerSpy — MainWorkspace Component
// PRD Section 7.3 — Panel navigation + content area
// ============================================================

import React from 'react';
import { useLedgerStore } from '@/store/ledger';
import type { ActivePanel } from '@/types';
import ReadinessDashboard from './ReadinessDashboard';
import FrequencyProfilerChart from './FrequencyProfilerChart';
import FabricationHeuristicsPanel from './FabricationHeuristicsPanel';
import NexusRelationalMap from './NexusRelationalMap';
import FuzzyEntityMatrix from './FuzzyEntityMatrix';
import OutlierScatterPlot from './OutlierScatterPlot';
import BilateralAuditTrail from './BilateralAuditTrail';
import AdvancedAnalyticsDashboard from './AdvancedAnalyticsDashboard';

interface NavTab {
  id: ActivePanel;
  label: string;
  icon: React.ReactNode;
  shortLabel: string;
}

const NAV_TABS: NavTab[] = [
  {
    id: 'READINESS',
    label: 'Data Readiness',
    shortLabel: 'Readiness',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
  },
  {
    id: 'FREQUENCY_PROFILER',
    label: 'Frequency Profiler',
    shortLabel: 'Benford',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="18" y="3" width="4" height="18" />
        <rect x="10" y="8" width="4" height="13" />
        <rect x="2" y="13" width="4" height="8" />
      </svg>
    ),
  },
  {
    id: 'FABRICATION',
    label: 'Fabrication',
    shortLabel: 'Heuristics',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    ),
  },
  {
    id: 'NEXUS_MAP',
    label: 'Nexus Map',
    shortLabel: 'Graph',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
      </svg>
    ),
  },
  {
    id: 'FUZZY_MATRIX',
    label: 'Entity Matrix',
    shortLabel: 'Entities',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    id: 'OUTLIER_SCATTER',
    label: 'Outlier Plot',
    shortLabel: 'Outliers',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="10" r="3" />
        <path d="M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662" />
      </svg>
    ),
  },
  {
    id: 'ADVANCED_ANALYTICS',
    label: 'Advanced Analytics',
    shortLabel: 'ML Insights',
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.44l-2.3-9.14A2.5 2.5 0 0 1 7.16 7h2.34"/>
        <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96-.44l2.3-9.14A2.5 2.5 0 0 0 16.84 7h-2.34"/>
      </svg>
    ),
  },
];

const MainWorkspace: React.FC = () => {
  const { activePanel, setActivePanel, analysisResult, appPhase } = useLedgerStore();

  const hasAlerts = (analysisResult?.alerts.length ?? 0) > 0;
  const criticalCount = analysisResult?.alerts.filter((a) => a.severity === 'CRITICAL').length ?? 0;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Navigation Tabs */}
      <nav
        className="flex gap-1 px-4 pt-3 pb-0 overflow-x-auto"
        style={{ flexShrink: 0 }}
        role="tablist"
        aria-label="Analysis panel navigation"
      >
        {NAV_TABS.map((tab) => {
          const isActive = activePanel === tab.id;
          const isFabrication = tab.id === 'FABRICATION';
          const showAlert = isFabrication && hasAlerts;

          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              aria-controls={`panel-${tab.id}`}
              id={`tab-${tab.id}`}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap relative transition-all"
              style={{
                background: isActive ? 'var(--bg-base)' : 'transparent',
                color: isActive ? 'var(--color-teal)' : '#64748b',
                boxShadow: isActive
                  ? '4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light)'
                  : 'none',
                borderRadius: '8px 8px 0 0',
                border: 'none',
                cursor: 'pointer',
                letterSpacing: '0.03em',
                borderBottom: isActive ? '2px solid var(--color-teal)' : '2px solid transparent',
                paddingBottom: isActive ? 'calc(0.5rem - 2px)' : '0.5rem',
              }}
              onClick={() => setActivePanel(tab.id)}
              aria-label={`${tab.label}${showAlert ? ` — ${criticalCount} critical alerts` : ''}`}
            >
              <span style={{ color: isActive ? 'var(--color-teal)' : '#94a3b8' }}>
                {tab.icon}
              </span>
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="inline sm:hidden">{tab.shortLabel}</span>
              {showAlert && (
                <span
                  className="flex-shrink-0"
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: '#dc2626',
                  }}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Divider */}
      <div
        style={{
          height: '1px',
          background: 'linear-gradient(to right, transparent, var(--shadow-dark), transparent)',
          flexShrink: 0,
        }}
        aria-hidden="true"
      />

      {/* Content Area */}
      <div
        className="flex-1 overflow-y-auto p-4 panel-enter"
        id={`panel-${activePanel}`}
        role="tabpanel"
        aria-labelledby={`tab-${activePanel}`}
        tabIndex={0}
      >
        {activePanel === 'READINESS' && <ReadinessDashboard />}
        {activePanel === 'FREQUENCY_PROFILER' && <FrequencyProfilerChart />}
        {activePanel === 'FABRICATION' && <FabricationHeuristicsPanel />}
        {activePanel === 'NEXUS_MAP' && <NexusRelationalMap />}
        {activePanel === 'FUZZY_MATRIX' && <FuzzyEntityMatrix />}
        {activePanel === 'OUTLIER_SCATTER' && <OutlierScatterPlot />}
        {activePanel === 'ADVANCED_ANALYTICS' && <AdvancedAnalyticsDashboard />}

        {/* Bilateral Audit Trail — always visible below main panel */}
        {appPhase === 'READY' && (
          <div className="mt-4">
            <BilateralAuditTrail />
          </div>
        )}
      </div>
    </div>
  );
};

export default MainWorkspace;
