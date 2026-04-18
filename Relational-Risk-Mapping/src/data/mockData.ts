export interface GraphNode {
  id: string;
  name: string;
  type: 'Vendor' | 'Employee' | 'BankAccount' | 'Client';
  riskScore: number;
  val?: number; // Used for sizing in 3D graph (centrality)
  color?: string; // Automatically calculated based on risk Score
  details?: Record<string, unknown>;
  x?: number;
  y?: number;
  z?: number;
}

export interface GraphLink {
  source: string;
  target: string;
  type: 'Transfer' | 'SharedAttribute';
  value: number; // Volume of transfer
  label?: string;
  riskFactor?: number;
}

export interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
}

export const generateMockData = (): GraphData => {
  // 1. Create Nodes
  const nodes: GraphNode[] = [
    // The Core Fraud Ring
    { id: 'emp_402', name: 'Ravi Kumar (Procurement)', type: 'Employee', riskScore: 95, details: { role: 'Senior Manager', phone: '+91-9876543210' } },
    { id: 'ven_881', name: 'Apex Solutions', type: 'Vendor', riskScore: 90, details: { address: 'Plot 42, MIDC', status: 'Active' } },
    { id: 'ven_882', name: 'Apex Soln L.T.D', type: 'Vendor', riskScore: 85, details: { address: 'Plot 42, MIDC', status: 'Inactive' } },
    { id: 'ven_901', name: 'Global Logistics', type: 'Vendor', riskScore: 88, details: { address: 'Null', status: 'Active' } },
    { id: 'bank_acc_112', name: 'Acc: xxxx-4412', type: 'BankAccount', riskScore: 100, details: { bank: 'HDFC' } },

    // Legitimate Ecosystem
    { id: 'client_main', name: 'Main Corp Account', type: 'Client', riskScore: 5 },
    { id: 'emp_101', name: 'Priya Sharma (HR)', type: 'Employee', riskScore: 2 },
    { id: 'emp_105', name: 'Amit Patel (IT)', type: 'Employee', riskScore: 5 },
    { id: 'ven_10', name: 'Tata Consultancy', type: 'Vendor', riskScore: 1 },
    { id: 'ven_11', name: 'Reliance Retail', type: 'Vendor', riskScore: 2 },
    { id: 'ven_12', name: 'BlueDart Express', type: 'Vendor', riskScore: 5 },
    { id: 'bank_acc_991', name: 'Acc: xxxx-9911', type: 'BankAccount', riskScore: 0 },
    { id: 'bank_acc_992', name: 'Acc: xxxx-8822', type: 'BankAccount', riskScore: 0 },
  ];

  // 2. Create Links
  const links: GraphLink[] = [
    // Standard legitimate flows
    { source: 'client_main', target: 'ven_10', type: 'Transfer', value: 500000, label: 'Invoice Payment' },
    { source: 'client_main', target: 'ven_11', type: 'Transfer', value: 250000, label: 'Invoice Payment' },
    { source: 'client_main', target: 'ven_12', type: 'Transfer', value: 120000, label: 'Logistics' },
    { source: 'emp_101', target: 'bank_acc_991', type: 'SharedAttribute', value: 10, label: 'Salary Account' },
    { source: 'emp_105', target: 'bank_acc_992', type: 'SharedAttribute', value: 10, label: 'Salary Account' },
    { source: 'client_main', target: 'emp_101', type: 'Transfer', value: 80000, label: 'Salary' },
    { source: 'client_main', target: 'emp_105', type: 'Transfer', value: 95000, label: 'Salary' },

    // The Fraud Ring (Circular & Shared Attributes)
    { source: 'client_main', target: 'ven_881', type: 'Transfer', value: 450000, label: 'Consulting Fees (High)', riskFactor: 0.8 },
    { source: 'ven_881', target: 'ven_901', type: 'Transfer', value: 440000, label: 'Sub-contracting', riskFactor: 0.9 },
    { source: 'ven_901', target: 'ven_882', type: 'Transfer', value: 420000, label: 'Consulting', riskFactor: 0.9 },
    // Circular link back to employee's shadow account
    { source: 'ven_882', target: 'bank_acc_112', type: 'Transfer', value: 400000, label: 'Kickback Transfer', riskFactor: 1.0 },
    
    // Shared Attributes Exposing the Fraud
    { source: 'emp_402', target: 'bank_acc_112', type: 'SharedAttribute', value: 50, label: 'Salary Account (Matched)', riskFactor: 1.0 },
    { source: 'ven_881', target: 'ven_882', type: 'SharedAttribute', value: 30, label: 'Same Address / IP', riskFactor: 0.8 }
  ];

  // Map colors and sizes based on riskScore and degree
  const degreeMap: Record<string, number> = {};
  links.forEach(l => {
    degreeMap[l.source] = (degreeMap[l.source] || 0) + 1;
    degreeMap[l.target] = (degreeMap[l.target] || 0) + 1;
  });

  const processedNodes = nodes.map(node => {
    // Math to determine node size and color
    // Node size based on degree (centrality)
    const degree = degreeMap[node.id] || 1;
    const size = Math.max(2, degree * 1.5); 
    
    // Node color based on risk score
    // 0-30: Safe (Teal), 31-70: Medium (Amber), 71-100: High (Crimson)
    let color = '#14b8a6'; // Safe teal
    if (node.riskScore > 70) color = '#dc2626'; // Crimson
    else if (node.riskScore > 30) color = '#f59e0b'; // Amber

    return {
      ...node,
      val: size,
      color: color
    };
  });

  return { nodes: processedNodes, links };
};
