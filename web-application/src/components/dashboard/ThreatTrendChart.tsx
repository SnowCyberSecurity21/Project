import { useTrends } from '@/hooks/useDashboard';
import { Skeleton } from '@/components/common/Skeleton';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function ThreatTrendChart() {
  const { data, isLoading } = useTrends(30);

  if (isLoading) return <Skeleton className="h-72 w-full" />;

  return (
    <div className="bg-[#0D1117] border border-[#21262D] rounded-lg p-5">
      <h3 className="text-sm font-semibold text-[#E6EDF3] mb-4">Tahdid tendensiyasi (30 kun)</h3>
      <ResponsiveContainer width="100%" height={260}>
        <AreaChart data={data || []}>
          <defs>
            <linearGradient id="gDanger" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#FF3B5C" stopOpacity={0.3} />
              <stop offset="95%" stopColor="#FF3B5C" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="gTotal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#00D4FF" stopOpacity={0.15} />
              <stop offset="95%" stopColor="#00D4FF" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#21262D" vertical={false} />
          <XAxis dataKey="date" tick={{ fill: '#484F58', fontSize: 11 }} axisLine={{ stroke: '#21262D' }} tickLine={false} tickFormatter={(v) => v.slice(5)} />
          <YAxis tick={{ fill: '#484F58', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ backgroundColor: '#161B22', border: '1px solid #21262D', borderRadius: 8, color: '#E6EDF3', fontSize: 12 }}
            labelStyle={{ color: '#7D8CA1' }}
          />
          <Area type="monotone" dataKey="count" stroke="#00D4FF" fill="url(#gTotal)" strokeWidth={2} name="Jami" />
          <Area type="monotone" dataKey="dangerous" stroke="#FF3B5C" fill="url(#gDanger)" strokeWidth={2} name="Xavfli" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
