import React, { useRef, useEffect, useState } from 'react';
import ForceGraph3D from 'react-force-graph-3d';

import type { GraphData, GraphNode, GraphLink } from '../data/mockData';

interface RiskMapProps {
  data: GraphData;
  onNodeClick: (node: GraphNode) => void;
}

export const RiskMap: React.FC<RiskMapProps> = ({ data, onNodeClick }) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const fgRef = useRef<any>(null);
  const [highlightNodes, setHighlightNodes] = useState(new Set<string>());
  const [highlightLinks, setHighlightLinks] = useState(new Set<GraphLink>());



  useEffect(() => {
    // Basic setup if needed
  }, []);

  const updateHighlight = (node: GraphNode | null) => {
    setHighlightNodes(new Set());
    setHighlightLinks(new Set());
    
    if (node) {
      const newHighlightNodes = new Set<string>([node.id]);
      const newHighlightLinks = new Set<GraphLink>();

      data.links.forEach(link => {
        const sourceId = typeof link.source === 'object' ? (link.source as GraphNode).id : link.source;
        const targetId = typeof link.target === 'object' ? (link.target as GraphNode).id : link.target;
        
        if (sourceId === node.id || targetId === node.id) {
          newHighlightLinks.add(link);
          newHighlightNodes.add(sourceId);
          newHighlightNodes.add(targetId);
        }
      });
      
      setHighlightNodes(newHighlightNodes);
      setHighlightLinks(newHighlightLinks);
    }
  };

  const handleNodeClick = (node: GraphNode) => {
    // Fly to node
    const distance = 40;
    const distRatio = 1 + distance/Math.hypot(node.x || 0, node.y || 0, node.z || 0);

    if (fgRef.current) {
      fgRef.current.cameraPosition(
        { x: (node.x || 0) * distRatio, y: (node.y || 0) * distRatio, z: (node.z || 0) * distRatio }, // new position
        node, // lookAt ({ x, y, z })
        3000  // ms transition duration
      );
    }
    onNodeClick(node);
  };

  return (
    <ForceGraph3D
      ref={fgRef}
      graphData={data}
      nodeLabel="name"
      nodeColor={(node: GraphNode) => 
        highlightNodes.size === 0 || highlightNodes.has(node.id) 
          ? node.color || '#fff'
          : 'rgba(0,0,0,0.05)'
      }
      nodeRelSize={4}
      nodeVal="val"
      linkColor={(link: GraphLink) => {
        if (highlightLinks.size > 0 && !highlightLinks.has(link)) return 'rgba(0,0,0,0.02)';
        return link.type === 'SharedAttribute' ? 'rgba(220, 38, 38, 0.4)' : 'rgba(20, 184, 166, 0.3)';
      }}
      linkWidth={(link: GraphLink) => (highlightLinks.has(link) ? 2 : 1)}
      linkDirectionalParticles={(link: any) => (highlightLinks.size === 0 || highlightLinks.has(link)) ? 2 : 0} // eslint-disable-line @typescript-eslint/no-explicit-any
      linkDirectionalParticleWidth={2}
      linkDirectionalParticleSpeed={(link: GraphLink) => (link.value || 1) * 0.00001}
      onNodeHover={updateHighlight as (node: GraphNode | null) => void}
      onNodeClick={handleNodeClick as (node: GraphNode) => void}
      backgroundColor="#E0E5EC"
      enableNodeDrag={false}
    />
  );
};
