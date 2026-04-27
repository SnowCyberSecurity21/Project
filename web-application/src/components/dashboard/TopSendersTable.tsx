import { useTopSenders } from '@/hooks/useDashboard';
import { Skeleton } from '@/components/common/Skeleton';
import { truncate } from '@/lib/utils';

export default function TopSendersTable() {
  const { data, isLoading } = useTopSenders(5);

  if (isLoading) return <Skeleton className="h-64" />;

  return (
    <div className="bg-[#0D1117] border border-[#21262D] rounded-lg p-5">
      <h3 className="text-sm font-semibold text-[#E6EDF3] mb-4">Top yuboruvchilar</h3>
      <div className="space-y-3">
        {(data || []).map((s, i) => (
          <div key={i} className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#484F58] font-mono w-4">{i + 1}</span>
              <span className="font-mono text-[#E6EDF3] text-xs">{truncate(s.sender_name, 20)}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#7D8CA1]">{s.threat_count} ta</span>
              <span className="font-mono text-xs px-1.5 py-0.5 rounded" style={{
                color: s.avg_risk_score >= 80 ? '#FF3B5C' : s.avg_risk_score >= 60 ? '#FFB020' : '#00FF88',
                backgroundColor: s.avg_risk_score >= 80 ? '#FF3B5C15' : s.avg_risk_score >= 60 ? '#FFB02015' : '#00FF8815',
              }}>
                {Math.round(s.avg_risk_score)}
              </span>
            </div>
          </div>
        ))}
        {(!data || data.length === 0) && <p className="text-xs text-[#484F58]">Ma'lumot yo'q</p>}
      </div>
    </div>
  );
}
