// 5-tier risk scoring system
export interface RiskClassification {
  tier: 'critical' | 'high' | 'medium' | 'low' | 'safe' | 'unknown';
  label: string;
  color: string;
  bg: string;
  border: string;
}

export function classifyRisk(score: number | null | undefined): RiskClassification {
  if (score == null) return { tier: 'unknown', label: '—', color: '#484F58', bg: 'rgba(72,79,88,0.15)', border: 'rgba(72,79,88,0.3)' };
  if (score >= 91) return { tier: 'critical', label: 'CRITICAL', color: '#FF3B5C', bg: 'rgba(255,59,92,0.18)', border: 'rgba(255,59,92,0.4)' };
  if (score >= 75) return { tier: 'high', label: 'HIGH', color: '#FF6B35', bg: 'rgba(255,107,53,0.18)', border: 'rgba(255,107,53,0.4)' };
  if (score >= 55) return { tier: 'medium', label: 'MEDIUM', color: '#FFB020', bg: 'rgba(255,176,32,0.18)', border: 'rgba(255,176,32,0.4)' };
  if (score >= 40) return { tier: 'low', label: 'LOW', color: '#FFE066', bg: 'rgba(255,224,102,0.15)', border: 'rgba(255,224,102,0.35)' };
  return { tier: 'safe', label: 'SAFE', color: '#00FF88', bg: 'rgba(0,255,136,0.15)', border: 'rgba(0,255,136,0.35)' };
}

export const RISK_TIERS = [
  { tier: 'critical' as const, color: '#FF3B5C', label: 'Critical', range: '91–100' },
  { tier: 'high' as const, color: '#FF6B35', label: 'High', range: '75–90' },
  { tier: 'medium' as const, color: '#FFB020', label: 'Medium', range: '55–74' },
  { tier: 'low' as const, color: '#FFE066', label: 'Low', range: '40–54' },
  { tier: 'safe' as const, color: '#00FF88', label: 'Safe', range: '0–39' },
];
