interface RiskScaleProps {
  value: number | null | undefined;
}

export default function RiskScale({ value }: RiskScaleProps) {
  return (
    <div className="flex items-stretch h-1.5 rounded-full overflow-hidden bg-[#161B22] relative">
      <div className="absolute inset-y-0" style={{ width: '40%', background: '#00FF88' }} />
      <div className="absolute inset-y-0" style={{ left: '40%', width: '15%', background: '#FFE066' }} />
      <div className="absolute inset-y-0" style={{ left: '55%', width: '20%', background: '#FFB020' }} />
      <div className="absolute inset-y-0" style={{ left: '75%', width: '16%', background: '#FF6B35' }} />
      <div className="absolute inset-y-0" style={{ left: '91%', right: 0, background: '#FF3B5C' }} />
      {value != null && (
        <div
          className="absolute -top-1 w-0.5 h-3.5 bg-[#E6EDF3] rounded-full"
          style={{ left: `${Math.max(0, Math.min(100, value))}%` }}
        />
      )}
    </div>
  );
}
