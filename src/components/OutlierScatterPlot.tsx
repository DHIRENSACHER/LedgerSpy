// ============================================================
// LedgerSpy — OutlierScatterPlot Component
// PRD Section 7.3 — D3 scatter: outlier detection
// ============================================================

import React, { useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import { useLedgerStore } from '@/store/ledger';
import type { OutlierResult } from '@/types';

const OutlierScatterPlot: React.FC = () => {
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const { analysisResult, appPhase } = useLedgerStore();

  const cleanup = useCallback(() => {
    if (svgRef.current) d3.select(svgRef.current).selectAll('*').remove();
  }, []);

  useEffect(() => {
    if (!analysisResult || appPhase !== 'READY') {
      cleanup();
      return;
    }

    const { outliers } = analysisResult;
    if (outliers.length === 0) {
      cleanup();
      return;
    }

    const container = svgRef.current!.parentElement!;
    const width = Math.max(container.clientWidth - 32, 300);
    const height = 480;
    const margin = { top: 16, right: 24, bottom: 36, left: 52 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(svgRef.current!);
    svg.attr('width', width).attr('height', height);
    svg.selectAll('*').remove();

    // Sample for performance (max 2000 points)
    const MAX_POINTS = 2000;
    const sample: OutlierResult[] =
      outliers.length > MAX_POINTS
        ? outliers.filter((_, i) => i % Math.ceil(outliers.length / MAX_POINTS) === 0)
        : outliers;

    // Scales
    const amounts = sample.map((d) => Math.abs(d.entry.amount));
    const xScale = d3.scaleLog()
      .domain([Math.max(1, d3.min(amounts)!), d3.max(amounts)!])
      .range([0, innerW])
      .nice();

    const yScale = d3.scaleLinear()
      .domain([0, Math.min(d3.max(sample, (d) => d.zScore)! * 1.1, 10)])
      .range([innerH, 0])
      .nice();

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Grid
    g.append('g')
      .attr('class', 'grid')
      .call(
        d3.axisLeft(yScale)
          .tickSize(-innerW)
          .tickFormat(() => '')
      )
      .select('.domain').remove();

    g.selectAll('.grid line')
      .attr('stroke', 'rgba(195, 200, 207, 0.35)')
      .attr('stroke-dasharray', '3 3');

    // Z-score threshold lines
    [1.96, 2.57].forEach((z) => {
      g.append('line')
        .attr('x1', 0).attr('x2', innerW)
        .attr('y1', yScale(z)).attr('y2', yScale(z))
        .attr('stroke', z >= 2.57 ? '#dc2626' : '#f59e0b')
        .attr('stroke-width', 1.5)
        .attr('stroke-dasharray', '6 3')
        .attr('opacity', 0.7);

      g.append('text')
        .attr('x', innerW - 4)
        .attr('y', yScale(z) - 4)
        .attr('text-anchor', 'end')
        .attr('font-size', '9px')
        .attr('fill', z >= 2.57 ? '#dc2626' : '#f59e0b')
        .attr('font-family', 'Inter, sans-serif')
        .attr('font-weight', '600')
        .text(`Z=${z}`);
    });

    // Axes
    const xAxis = d3.axisBottom(xScale)
      .ticks(5)
      .tickFormat((d) => `₹${d3.format('.2s')(d as number)}`);

    g.append('g')
      .attr('transform', `translate(0,${innerH})`)
      .call(xAxis)
      .selectAll('text')
      .attr('font-size', '9px')
      .attr('fill', '#64748b')
      .attr('font-family', 'Inter, sans-serif');

    g.append('g')
      .call(d3.axisLeft(yScale).ticks(5))
      .selectAll('text')
      .attr('font-size', '9px')
      .attr('fill', '#64748b')
      .attr('font-family', 'Inter, sans-serif');

    // Axis labels
    g.append('text')
      .attr('transform', `translate(${innerW / 2},${innerH + 28})`)
      .attr('text-anchor', 'middle')
      .attr('font-size', '10px')
      .attr('fill', '#475569')
      .attr('font-family', 'Inter, sans-serif')
      .text('Transaction Amount (log scale)');

    g.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', -40)
      .attr('x', -(innerH / 2))
      .attr('text-anchor', 'middle')
      .attr('font-size', '10px')
      .attr('fill', '#475569')
      .attr('font-family', 'Inter, sans-serif')
      .text('Z-Score');

    // Points
    const getColor = (d: OutlierResult): string => {
      if (!d.isOutlier) return d.side === 'Dr' ? 'rgba(20, 184, 166, 0.6)' : 'rgba(99, 102, 241, 0.6)';
      if (d.zScore >= 2.57) return '#dc2626';
      return '#f59e0b';
    };

    const tooltip = d3.select(tooltipRef.current!);

    g.selectAll<SVGCircleElement, OutlierResult>('circle')
      .data(sample)
      .join('circle')
      .attr('cx', (d) => xScale(Math.max(1, Math.abs(d.entry.amount))))
      .attr('cy', (d) => yScale(Math.min(d.zScore, 10)))
      .attr('r', (d) => (d.isOutlier ? 6 : 3))
      .attr('fill', getColor)
      .attr('opacity', (d) => (d.isOutlier ? 0.9 : 0.55))
      .attr('stroke', (d) => (d.isOutlier ? getColor(d) : 'none'))
      .attr('stroke-width', (d) => (d.isOutlier ? 1.5 : 0))
      .style('cursor', 'pointer')
      .attr('role', 'img')
      .attr('aria-label', (d) =>
        `${d.side} transaction ₹${d.entry.amount.toLocaleString('en-IN')}, Z=${d.zScore.toFixed(2)}, ${d.isOutlier ? 'OUTLIER' : 'normal'}`
      )
      .on('mouseenter', (event, d) => {
        const rect = container.getBoundingClientRect();
        tooltip
          .style('opacity', 1)
          .style('left', `${event.clientX - rect.left + 12}px`)
          .style('top', `${event.clientY - rect.top - 10}px`)
          .html(
            `<div style="font-weight:700;margin-bottom:4px">${d.entry.particulars.substring(0, 30)}</div>` +
            `<div>Amount: <b>₹${d.entry.amount.toLocaleString('en-IN')}</b></div>` +
            `<div>Z-Score: <b style="color:${getColor(d)}">${d.zScore.toFixed(3)}</b></div>` +
            `<div>Percentile: ${d.percentile.toFixed(1)}th</div>` +
            `<div>Side: ${d.side} · ${d.entry.date}</div>` +
            (d.isOutlier ? `<div style="color:#dc2626;font-weight:700;margin-top:4px">⚠ OUTLIER</div>` : '')
          );
      })
      .on('mouseleave', () => {
        tooltip.style('opacity', 0);
      });

    return () => cleanup();
  }, [analysisResult, appPhase, cleanup]);

  const outlierCount = analysisResult?.outliers.filter((o) => o.isOutlier).length ?? 0;

  return (
    <div
      role="region"
      aria-label="Outlier Scatter Plot — Transaction Volume vs Z-Score"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="heading-serif font-semibold text-sm" style={{ color: 'var(--color-slate)' }}>
          Outlier Scatter Plot
        </h3>
        {appPhase === 'READY' && (
          <div className="flex items-center gap-3">
            {[
              { color: 'rgba(20, 184, 166, 0.7)', label: 'Dr' },
              { color: 'rgba(99, 102, 241, 0.7)', label: 'Cr' },
              { color: '#dc2626', label: 'Outlier' },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full" style={{ background: color }} aria-hidden="true" />
                <span className="text-xs" style={{ color: '#475569' }}>{label}</span>
              </div>
            ))}
            <span className="pill pill-crimson text-xs" aria-label={`${outlierCount} outliers detected`}>
              {outlierCount} outliers
            </span>
          </div>
        )}
      </div>

      <div
        className="neu-inset rounded-xl overflow-hidden relative"
        style={{ height: '480px' }}
      >
        <div
          ref={tooltipRef}
          style={{
            position: 'absolute',
            pointerEvents: 'none',
            opacity: 0,
            background: 'var(--bg-base)',
            boxShadow: '4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light)',
            borderRadius: '8px',
            padding: '8px 12px',
            fontSize: '11px',
            fontFamily: 'Inter, sans-serif',
            color: 'var(--color-slate)',
            maxWidth: '200px',
            zIndex: 10,
            transition: 'opacity 0.15s ease',
          }}
          aria-hidden="true"
        />

        {appPhase !== 'READY' ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm" style={{ color: '#475569' }}>
              Outlier analysis will appear after ledger load
            </p>
          </div>
        ) : (
          <svg
            ref={svgRef}
            style={{ width: '100%', height: '100%' }}
            aria-hidden="false"
          />
        )}
      </div>
    </div>
  );
};

export default OutlierScatterPlot;
