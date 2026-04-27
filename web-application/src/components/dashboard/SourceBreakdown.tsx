import { useSourceBreakdown } from '@/hooks/useDashboard';
import { Skeleton } from '@/components/common/Skeleton';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const SOURCE_COLORS: Record<string, string> = {
  AUTO_SMS: '#00D4FF',
  AUTO_TELEGRAM: '#7C3AED',
  MANUAL: '#7D8CA1',
};

const SOURCE_NAMES: Record<string, string> = {
  AUTO_SMS: 'SMS',
  AUTO_TELEGRAM: 'Telegram',
  MANUAL: "Qo'lda",
};

export default function SourceBreakdown() {
  const { data, isLoading } = useSourceBreakdown();

  if (isLoading) return <Skeleton className="h-64" />;

  const chartData = (data || []).map((d) => ({
    name: SOURCE_NAMES[d.source] || d.source,
    value: d.count,
    color: SOURCE_COLORS[d.source] || '#484F58',
  }));

  return (
    <div className="bg-[#0D1117] border border-[#21262D] rounded-lg p-5">
      <h3 className="text-sm font-semibold text-[#E6EDF3] mb-4">Manba taqsimoti</h3>
      <ResponsiveContainer width="100%" height={180}>
        <PieChart>
          <Pie data={chartData} cx="50%" cy="50%" innerRadius={45} outerRadius={70} dataKey="value" paddingAngle={3}>
            {chartData.map((e, i) => (
              <Cell key={i} fill={e.color} />
            ))}
          </Pie>
          <Tooltip contentStyle={{ backgroundColor: '#161B22', border: '1px solid #21262D', borderRadius: 8, color: '#E6EDF3', fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
      <div className="flex justify-center gap-4 mt-2">
        {chartData.map((d) => (
          <div key={d.name} className="flex items-center gap-1.5 text-xs">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
            <span className="text-[#7D8CA1]">{d.name}</span>
            <span className="font-mono text-[#E6EDF3]">{d.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
