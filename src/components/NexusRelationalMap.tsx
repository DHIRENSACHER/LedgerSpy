// ============================================================
// LedgerSpy — NexusRelationalMap Component
// PRD Section 7.3 — D3 force-directed graph
// ============================================================

import React, { useEffect, useRef, useCallback } from 'react';
import * as d3 from 'd3';
import { useLedgerStore } from '@/store/ledger';
import type { EntityNode } from '@/types';

interface D3Node extends d3.SimulationNodeDatum, EntityNode {
  x?: number;
  y?: number;
}

interface D3Link extends d3.SimulationLinkDatum<D3Node> {
  weight: number;
  volume: number;
  transactionCount: number;
}

const NexusRelationalMap: React.FC = () => {
  const svgRef = useRef<SVGSVGElement>(null);
  const { analysisResult, appPhase } = useLedgerStore();
  const simulationRef = useRef<d3.Simulation<D3Node, D3Link> | null>(null);

  const cleanup = useCallback(() => {
    simulationRef.current?.stop();
    simulationRef.current = null;
    if (svgRef.current) {
      d3.select(svgRef.current).selectAll('*').remove();
    }
  }, []);

  useEffect(() => {
    if (!analysisResult || appPhase !== 'READY') {
      cleanup();
      return;
    }

    const { entityNodes, entityEdges } = analysisResult;
    if (entityNodes.length === 0) return;

    const svg = d3.select(svgRef.current!);
    const container = svgRef.current!.parentElement!;
    const width = container.clientWidth || 400;
    const height = 300;

    svg.attr('width', width).attr('height', height);
    svg.selectAll('*').remove();

    // Limit to top N nodes for performance
    const MAX_NODES = 50;
    const sortedNodes = [...entityNodes]
      .sort((a, b) => b.totalVolume - a.totalVolume)
      .slice(0, MAX_NODES);

    const nodeIds = new Set(sortedNodes.map((n) => n.id));
    const filteredEdges = entityEdges.filter(
      (e) => nodeIds.has(String(e.source)) && nodeIds.has(String(e.target))
    );

    const nodes: D3Node[] = sortedNodes.map((n) => ({ ...n }));
    const links: D3Link[] = filteredEdges.map((e) => ({
      source: e.source,
      target: e.target,
      weight: e.weight,
      volume: e.volume,
      transactionCount: e.transactionCount,
    }));

    const maxVolume = Math.max(...nodes.map((n) => n.totalVolume), 1);
    const nodeRadius = (n: D3Node) => 5 + (n.totalVolume / maxVolume) * 18;

    const riskColor = (score: number): string => {
      if (score >= 70) return '#dc2626';
      if (score >= 40) return '#f59e0b';
      return '#14b8a6';
    };

    // Zoom behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);

    const g = svg.append('g');

    // Arrow marker
    svg.append('defs').append('marker')
      .attr('id', 'arrowhead')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 15)
      .attr('refY', 0)
      .attr('orient', 'auto')
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', 'rgba(100, 116, 139, 0.6)');

    // Simulation
    const simulation = d3.forceSimulation<D3Node, D3Link>(nodes)
      .force('link', d3.forceLink<D3Node, D3Link>(links).id((d) => d.id).distance(80).strength(0.5))
      .force('charge', d3.forceManyBody().strength(-120))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide<D3Node>().radius((d) => nodeRadius(d) + 6));

    simulationRef.current = simulation;

    // Edges
    const link = g.append('g')
      .selectAll<SVGLineElement, D3Link>('line')
      .data(links)
      .join('line')
      .attr('stroke', 'rgba(100, 116, 139, 0.4)')
      .attr('stroke-width', (d) => Math.sqrt(d.weight) + 1)
      .attr('marker-end', 'url(#arrowhead)')
      .attr('aria-label', (d) => `Edge from ${String(d.source)} to ${String(d.target)}`);

    // Nodes
    const node = g.append('g')
      .selectAll<SVGGElement, D3Node>('g')
      .data(nodes)
      .join('g')
      .attr('role', 'img')
      .attr('aria-label', (d) => `Entity: ${d.name}, Risk Score: ${d.riskScore}`)
      .call(
        d3.drag<SVGGElement, D3Node>()
          .on('start', (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    node.append('circle')
      .attr('r', (d) => nodeRadius(d))
      .attr('fill', (d) => riskColor(d.riskScore))
      .attr('fill-opacity', 0.75)
      .attr('stroke', (d) => riskColor(d.riskScore))
      .attr('stroke-width', 2)
      .style('cursor', 'grab')
      .style('filter', 'drop-shadow(2px 2px 4px rgba(0,0,0,0.15))');

    node.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '0.35em')
      .attr('font-size', '7px')
      .attr('font-family', 'Inter, sans-serif')
      .attr('fill', '#1e293b')
      .attr('font-weight', '600')
      .attr('pointer-events', 'none')
      .text((d) => d.name.substring(0, 12) + (d.name.length > 12 ? '…' : ''));

    // Tooltip
    const tooltip = d3.select(container)
      .append('div')
      .style('position', 'absolute')
      .style('pointer-events', 'none')
      .style('opacity', 0)
      .style('background', 'var(--bg-base)')
      .style('box-shadow', '4px 4px 8px var(--shadow-dark), -4px -4px 8px var(--shadow-light)')
      .style('border-radius', '8px')
      .style('padding', '8px 12px')
      .style('font-size', '11px')
      .style('font-family', 'Inter, sans-serif')
      .style('color', 'var(--color-slate)')
      .style('max-width', '180px')
      .style('z-index', '10');

    node
      .on('mouseenter', (_event, d) => {
        tooltip
          .style('opacity', 1)
          .html(
            `<strong>${d.name}</strong><br/>` +
            `Txns: ${d.transactionCount.toLocaleString('en-IN')}<br/>` +
            `Volume: ₹${d.totalVolume.toLocaleString('en-IN', { maximumFractionDigits: 0 })}<br/>` +
            `<span style="color: ${riskColor(d.riskScore)}; font-weight: 700">Risk: ${d.riskScore}/100</span>`
          );
      })
      .on('mousemove', (event) => {
        const rect = container.getBoundingClientRect();
        tooltip
          .style('left', `${event.clientX - rect.left + 12}px`)
          .style('top', `${event.clientY - rect.top - 10}px`);
      })
      .on('mouseleave', () => {
        tooltip.style('opacity', 0);
      });

    simulation.on('tick', () => {
      link
        .attr('x1', (d) => (d.source as D3Node).x ?? 0)
        .attr('y1', (d) => (d.source as D3Node).y ?? 0)
        .attr('x2', (d) => (d.target as D3Node).x ?? 0)
        .attr('y2', (d) => (d.target as D3Node).y ?? 0);

      node.attr('transform', (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });

    return () => {
      cleanup();
      tooltip.remove();
    };
  }, [analysisResult, appPhase, cleanup]);

  const hasData = analysisResult && analysisResult.entityNodes.length > 0;

  return (
    <div
      className="relative"
      role="region"
      aria-label="Nexus Relational Map — Entity Transaction Graph"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="heading-serif font-semibold text-sm" style={{ color: 'var(--color-slate)' }}>
          Nexus Relational Map
        </h3>
        {hasData && (
          <div className="flex items-center gap-3">
            {[
              { color: '#22c55e', label: 'Low Risk' },
              { color: '#f59e0b', label: 'Medium' },
              { color: '#dc2626', label: 'High Risk' },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full" style={{ background: color }} aria-hidden="true" />
                <span className="text-xs" style={{ color: '#94a3b8' }}>{label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div
        className="neu-inset rounded-xl overflow-hidden relative"
        style={{ height: '300px' }}
        aria-label="Force-directed entity relationship graph. Use mouse to drag nodes and scroll to zoom."
      >
        {!hasData ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <svg
                className="mx-auto mb-2"
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#94a3b8"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
              <p className="text-sm" style={{ color: '#94a3b8' }}>
                Entity map will appear after ledger analysis
              </p>
            </div>
          </div>
        ) : (
          <svg ref={svgRef} style={{ width: '100%', height: '100%' }} aria-hidden="false" />
        )}
      </div>

      {hasData && (
        <p className="text-xs mt-2 text-center" style={{ color: '#94a3b8' }}>
          Drag nodes to rearrange · Scroll to zoom ·{' '}
          {analysisResult.entityNodes.length} entities ·{' '}
          {analysisResult.entityEdges.length} connections
        </p>
      )}
    </div>
  );
};

export default NexusRelationalMap;
