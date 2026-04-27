import { useTopUrls } from '@/hooks/useDashboard';
import { Skeleton } from '@/components/common/Skeleton';
import { truncate } from '@/lib/utils';

export default function TopUrlsTable() {
  const { data, isLoading } = useTopUrls(5);

  if (isLoading) return <Skeleton className="h-64" />;

  return (
    <div className="bg-[#0D1117] border border-[#21262D] rounded-lg p-5">
      <h3 className="text-sm font-semibold text-[#E6EDF3] mb-4">Top URL lar</h3>
      <div className="space-y-3">
        {(data || []).map((u, i) => (
          <div key={i} className="flex items-center justify-between text-sm">
            <span className="font-mono text-xs text-[#FF3B5C] truncate max-w-[200px]" title={u.url}>
              {truncate(u.url, 35)}
            </span>
            <span className="text-xs text-[#7D8CA1] ml-2 shrink-0">{u.threat_count} ta</span>
          </div>
        ))}
        {(!data || data.length === 0) && <p className="text-xs text-[#484F58]">Ma'lumot yo'q</p>}
      </div>
    </div>
  );
}
