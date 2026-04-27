export default function RiskBadge({ score }: { score: number }) {
  const color = score >= 80 ? '#FF3B5C' : score >= 60 ? '#FFB020' : '#00FF88';
  return (
    <div className="flex items-center gap-2">
      <div
        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold font-mono border-2"
        style={{ borderColor: color, color }}
      >
        {score}
      </div>
    </div>
  );
}
