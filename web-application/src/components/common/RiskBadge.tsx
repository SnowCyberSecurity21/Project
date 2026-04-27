import { classifyRisk } from '@/lib/risk';

interface RiskBadgeProps {
  score: number | null | undefined;
  size?: 'sm' | 'md' | 'lg';
}

export default function RiskBadge({ score, size = 'md' }: RiskBadgeProps) {
  const r = classifyRisk(score);
  const px = size === 'sm' ? 'px-2 py-0.5 text-[10px]' : size === 'lg' ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-1 text-xs';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md font-bold font-mono tracking-wider ${px}`}
      style={{ background: r.bg, color: r.color, border: `1px solid ${r.border}` }}
    >
      <span className="font-mono">{score == null ? '—' : score}</span>
      <span className="opacity-80">{r.label}</span>
    </span>
  );
}
