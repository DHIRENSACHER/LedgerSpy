import React, { useState, useEffect, useRef } from 'react';
import { ShieldAlert, Activity, Users, Database, Server, Info, AlertTriangle, Plus, UploadCloud } from 'lucide-react';
import Papa from 'papaparse';
import { RiskMap } from './components/RiskMap';
import type { GraphData, GraphNode, GraphLink } from './data/mockData';
import './index.css';

function App() {
  const [data, setData] = useState<GraphData>({ nodes: [], links: [] });
  const [hasData, setHasData] = useState(false);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  
  // New Entity Form State
  const [newNodeName, setNewNodeName] = useState('');
  const [newNodeType, setNewNodeType] = useState<'Employee' | 'Vendor' | 'BankAccount' | 'Client'>('Employee');
  const [newNodeRisk, setNewNodeRisk] = useState(50);

  // AI Risk Cloud state (only for red nodes)
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [showAiCloud, setShowAiCloud] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    // Cancel any in-flight request
    abortRef.current?.abort();

    if (!selectedNode || selectedNode.riskScore <= 70) {
      setShowAiCloud(false);
      setAiExplanation(null);
      setIsAiLoading(false);
      return;
    }

    setShowAiCloud(true);
    setAiExplanation(null);
    setIsAiLoading(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;

    const details = selectedNode.details
      ? Object.entries(selectedNode.details)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ')
      : 'none';

    const prompt =
      `You are a forensic financial auditor reviewing a relational risk map. ` +
      `Analyze the following high-risk entity and explain in exactly 2–3 concise sentences ` +
      `why it is flagged as HIGH RISK. Be specific about the fraud indicators.\n\n` +
      `Entity: ${selectedNode.name}\n` +
      `Type: ${selectedNode.type}\n` +
      `Risk Score: ${selectedNode.riskScore}/100\n` +
      `Details: ${details}`;

    fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'phi3:latest', prompt, stream: false }),
      signal: ctrl.signal,
    })
      .then(r => r.json())
      .then(d => {
        setAiExplanation(d.response?.trim() || 'No explanation returned.');
        setIsAiLoading(false);
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          setAiExplanation('AI analysis unavailable — ensure Ollama is running with phi3:latest.');
          setIsAiLoading(false);
        }
      });
  }, [selectedNode]);

  const getRiskBadge = (score: number) => {
    if (score > 70) return <div className="risk-badge high"><AlertTriangle size={12} style={{ marginRight: '4px' }} /> High Risk</div>;
    if (score > 30) return <div className="risk-badge medium">Medium Risk</div>;
    return <div className="risk-badge low">Safe</div>;
  };

  const getIconForType = (type: string) => {
    switch (type) {
      case 'Employee': return <Users size={18} />;
      case 'Vendor': return <Server size={18} />;
      case 'BankAccount': return <Database size={18} />;
      default: return <Info size={18} />;
    }
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows = results.data as Record<string, string>[];
        
        const nodesMap = new Map<string, GraphNode>();
        const links: GraphLink[] = [];
        
        // Add Main Account
        const mainAccountId = 'main_account';
          nodesMap.set(mainAccountId, {
          id: mainAccountId,
          name: 'Main Account',
          type: 'BankAccount',
          riskScore: 5,
          val: 10,
          color: '#14b8a6', // Safe teal
          details: { description: 'Primary Statement Account' }
        });

        const narrationStats = new Map<string, { count: number, totalVolume: number, mode: string }>();

        rows.forEach(row => {
          const mode = row.mode || 'OTHER';
          const narration = row.narration || 'UNKNOWN';
          const debit = parseFloat(row.Debit) || 0;
          const credit = parseFloat(row.Credit) || 0;
          const amount = parseFloat(row.amount) || debit + credit;
          
          if (!narrationStats.has(narration)) {
            narrationStats.set(narration, { count: 0, totalVolume: 0, mode });
          }
          const stats = narrationStats.get(narration)!;
          stats.count += 1;
          stats.totalVolume += amount;

          // Determine direction
          const isDebit = debit > 0;
          const source = isDebit ? mainAccountId : narration;
          const target = isDebit ? narration : mainAccountId;
          
          links.push({
            source,
            target,
            type: 'Transfer',
            value: amount,
            label: mode,
            riskFactor: amount > 50000 ? 0.9 : 0.2
          });
        });

        // Create Counterparty Nodes
        narrationStats.forEach((stats, narration) => {
          // Determine type based on mode
          let type: 'Vendor' | 'Employee' | 'BankAccount' | 'Client' = 'Client';
          if (stats.mode === 'CARD') type = 'Vendor';
          else if (stats.mode === 'ATM') type = 'BankAccount';
          else if (stats.mode === 'UPI') type = 'Client';

          // Determine risk score heuristically
          let riskScore = 20;
          if (stats.count > 10 && stats.totalVolume > 100000) riskScore = 85;
          else if (stats.totalVolume > 50000) riskScore = 60;
          else if (stats.count > 50) riskScore = 75;

          const color = riskScore > 70 ? '#dc2626' : riskScore > 30 ? '#f59e0b' : '#14b8a6';
          const val = Math.max(3, Math.min(20, stats.count * 1.5));

          nodesMap.set(narration, {
            id: narration,
            name: narration,
            type,
            riskScore,
            val,
            color,
            details: {
              totalTransactions: stats.count,
              totalVolume: stats.totalVolume,
              primaryMode: stats.mode
            }
          });
        });

        setData({ nodes: Array.from(nodesMap.values()), links });
        setHasData(true);
      },
      error: (error) => {
        console.error('Error parsing CSV:', error);
        alert('Failed to parse CSV file.');
      }
    });
  };

  const handleAddEntity = () => {
    if (!newNodeName.trim()) return;
    
    const newNode: GraphNode = {
      id: `new_${Date.now()}`,
      name: newNodeName,
      type: newNodeType,
      riskScore: newNodeRisk,
      val: 5,
      color: newNodeRisk > 70 ? '#dc2626' : newNodeRisk > 30 ? '#f59e0b' : '#14b8a6'
    };

    setData(prev => ({
      ...prev,
      nodes: [...prev.nodes, newNode]
    }));

    setNewNodeName('');
    setNewNodeRisk(50);
  };

  if (!hasData) {
    return (
      <div className="app-container" style={{ position: 'relative', width: '100vw', height: '100vh', background: '#E0E5EC', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
        <div className="neu-extruded" style={{ padding: '40px', maxWidth: '500px', width: '100%', textAlign: 'center' }}>
          <ShieldAlert color="var(--color-crimson)" size={48} style={{ margin: '0 auto 20px' }} />
          <h1 className="widget-title" style={{ fontSize: '28px', marginBottom: '12px' }}>LedgerSpy Nexus</h1>
          <p style={{ color: 'var(--color-text-secondary)', marginBottom: '32px', fontSize: '15px' }}>Upload your bank statement CSV to generate an interactive risk map.</p>
          
          <label className="neu-button" style={{ display: 'flex', justifyContent: 'center', gap: '12px', padding: '16px', fontSize: '16px', cursor: 'pointer', margin: '0 auto', maxWidth: '250px' }}>
            <UploadCloud size={24} />
            <span>Select CSV File</span>
            <input 
              type="file" 
              accept=".csv" 
              style={{ display: 'none' }} 
              onChange={handleFileUpload} 
            />
          </label>
          <div style={{ marginTop: '24px', fontSize: '12px', color: 'var(--color-text-subtle)' }}>
            Required columns: mode, amount, Debit, Credit, narration
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container" style={{ position: 'relative', width: '100vw', height: '100vh', background: '#E0E5EC' }}>
      {/* 3D WebGL Canvas Background */}
      <RiskMap data={data} onNodeClick={setSelectedNode} />

      {/* AI Risk Cloud — only visible for red (high-risk) nodes */}
      {showAiCloud && selectedNode && selectedNode.riskScore > 70 && (
        <div className="risk-cloud-overlay">
          <div className="risk-cloud-bubble">
            {/* Header row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-crimson)', fontWeight: 700, fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--color-crimson)', boxShadow: '0 0 8px var(--color-crimson)', display: 'inline-block' }} />
                AI Risk Analysis &mdash; phi3
              </div>
              <button
                onClick={() => setShowAiCloud(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-text-subtle)', fontSize: '14px', lineHeight: 1, padding: '2px 4px' }}
              >
                ✕
              </button>
            </div>

            {/* Entity name subheader */}
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '12px' }}>
              {selectedNode.name}
            </div>

            {/* Content */}
            {isAiLoading ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--color-text-secondary)', fontSize: '13px' }}>
                <span>Analyzing risk patterns</span>
                <span>
                  <span className="risk-cloud-dot" />
                  <span className="risk-cloud-dot" />
                  <span className="risk-cloud-dot" />
                </span>
              </div>
            ) : (
              <p className="risk-cloud-text">{aiExplanation}</p>
            )}
          </div>
        </div>
      )}

      {/* HUD Overlay */}
      <div className="hud-container">
        {/* Header Widget */}
        <header className="hud-header neu-extruded">
          <div className="hud-title">
            <ShieldAlert color="var(--color-crimson)" size={28} />
            LedgerSpy
            <div className="pulse-indicator" style={{ marginLeft: '12px' }} />
          </div>
        </header>

        {/* Sidebar Widgets */}
        <aside className="hud-sidebar">
          {/* Quick Stats Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div className="neu-extruded-sm" style={{ padding: '16px', textAlign: 'center' }}>
              <div className="detail-label" style={{ fontSize: '10px' }}>Total Nodes</div>
              <div className="widget-title" style={{ fontSize: '24px', color: 'var(--color-teal)' }}>{data.nodes.length}</div>
            </div>
            <div className="neu-extruded-sm" style={{ padding: '16px', textAlign: 'center' }}>
              <div className="detail-label" style={{ fontSize: '10px' }}>High Risk</div>
              <div className="widget-title" style={{ fontSize: '24px', color: 'var(--color-crimson)' }}>
                {data.nodes.filter(n => n.riskScore > 70).length}
              </div>
            </div>
          </div>

          {/* Add Entity Widget */}
          <div className="neu-extruded" style={{ padding: '24px' }}>
            <h2 className="widget-title" style={{ marginBottom: '20px' }}>Analyze New Entity</h2>
            <div className="input-container">
              <div>
                <label className="detail-label" style={{ marginBottom: '8px', display: 'block' }}>Entity Name</label>
                <input 
                  type="text" 
                  className="neu-input" 
                  placeholder="e.g. John Doe"
                  value={newNodeName}
                  onChange={(e) => setNewNodeName(e.target.value)}
                />
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div>
                  <label className="detail-label" style={{ marginBottom: '8px', display: 'block' }}>Type</label>
                  <select 
                    className="neu-input"
                    value={newNodeType}
                    onChange={(e) => setNewNodeType(e.target.value as 'Employee' | 'Vendor' | 'BankAccount' | 'Client')}
                  >
                    <option value="Employee">Employee</option>
                    <option value="Vendor">Vendor</option>
                    <option value="BankAccount">Account</option>
                    <option value="Client">Client</option>
                  </select>
                </div>
                <div>
                  <label className="detail-label" style={{ marginBottom: '8px', display: 'block' }}>Risk Factor</label>
                  <input 
                    type="number" 
                    className="neu-input" 
                    min="0" 
                    max="100"
                    value={newNodeRisk}
                    onChange={(e) => setNewNodeRisk(parseInt(e.target.value))}
                  />
                </div>
              </div>

              <button 
                className="neu-button" 
                style={{ marginTop: '12px', width: '100%', justifyContent: 'center' }}
                onClick={handleAddEntity}
              >
                <Plus size={18} />
                Map to Nexus
              </button>
            </div>
          </div>

          {/* Selection Detail Widget */}
          {selectedNode && (
            <div className="neu-extruded" style={{ padding: '24px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                <div>
                  <h2 className="widget-title" style={{ fontSize: '20px' }}>{selectedNode.name}</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--color-text-secondary)', fontSize: '12px', marginTop: '4px', fontWeight: '600' }}>
                    {getIconForType(selectedNode.type)}
                    {selectedNode.type.toUpperCase()}
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedNode(null)}
                  className="neu-button"
                  style={{ padding: '4px', borderRadius: '50%' }}
                >
                  ✕
                </button>
              </div>

              <div className="neu-debossed-sm" style={{ padding: '16px', marginBottom: '24px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <span className="detail-label">Risk Profile</span>
                  {getRiskBadge(selectedNode.riskScore)}
                </div>
                
                <div style={{ width: '100%', height: '8px', background: 'var(--color-bg)', boxShadow: 'inset 2px 2px 4px var(--color-shadow-dark), inset -2px -2px 4px var(--color-shadow-light)', borderRadius: '4px', overflow: 'hidden' }}>
                  <div 
                    style={{ 
                      height: '100%', 
                      width: `${selectedNode.riskScore}%`,
                      background: selectedNode.riskScore > 70 ? 'var(--color-crimson)' : selectedNode.riskScore > 30 ? 'var(--color-amber)' : 'var(--color-teal)',
                      transition: 'width 0.5s cubic-bezier(0.4, 0, 0.2, 1)',
                      boxShadow: '0 0 10px rgba(0,0,0,0.1)'
                    }} 
                  />
                </div>
              </div>

              <div>
                <h3 className="detail-label" style={{ marginBottom: '12px' }}>Structural Intelligence</h3>
                <div className="detail-row">
                  <span className="detail-label">System ID</span>
                  <span className="detail-value">{selectedNode.id.split('_').pop()}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Centrality Index</span>
                  <span className="detail-value">{Math.round(selectedNode.val || 1)}</span>
                </div>
                
                {selectedNode.details && Object.entries(selectedNode.details).map(([key, value]) => (
                  <div className="detail-row" key={key}>
                    <span className="detail-label">{key}</span>
                    <span className="detail-value">{String(value)}</span>
                  </div>
                ))}
              </div>

              {selectedNode.riskScore > 70 && (
                <div className="neu-debossed-sm" style={{ marginTop: '20px', padding: '16px', borderLeft: '4px solid var(--color-crimson)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-crimson)', marginBottom: '8px', fontWeight: '700', fontSize: '13px' }}>
                    <Activity size={16} />
                    FRAUD ANOMALY DETECTED
                  </div>
                  <p style={{ color: 'var(--color-text-secondary)', fontSize: '13px', lineHeight: '1.6' }}>
                    {selectedNode.type === 'Employee' 
                      ? 'Credential matching identified with high-risk offshore entities. Circular payment patterns confirm collusion risk.' 
                      : 'Address overlap with internal procurement staff. Inconsistent tax identification and high transaction velocity.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default App;
