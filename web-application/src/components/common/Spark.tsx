interface SparkProps {
  data: number[];
  color: string;
  height?: number;
  width?: number;
  fill?: boolean;
}

export default function Spark({ data, color, height = 28, width = 110, fill = true }: SparkProps) {
  if (!data.length) return null;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * width},${height - ((v - min) / span) * (height - 4) - 2}`).join(' ');
  const lastY = height - ((data[data.length - 1] - min) / span) * (height - 4) - 2;
  return (
    <svg width={width} height={height} className="overflow-visible">
      {fill && <polyline points={`0,${height} ${pts} ${width},${height}`} fill={`${color}22`} stroke="none" />}
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={width} cy={lastY} r={2.5} fill={color} />
    </svg>
  );
}

export function Sparkline({ data, color, height = 32, width = 120 }: SparkProps) {
  if (!data.length) return null;
  const max = Math.max(...data, 1);
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * width},${height - (v / max) * (height - 4) - 2}`).join(' ');
  const last = data[data.length - 1];
  const gradId = `g-${color.replace('#', '')}`;
  return (
    <svg width={width} height={height} className="overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <polygon points={`0,${height} ${pts} ${width},${height}`} fill={`url(#${gradId})`} />
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={width} cy={height - (last / max) * (height - 4) - 2} r={2.5} fill={color} />
    </svg>
  );
}
