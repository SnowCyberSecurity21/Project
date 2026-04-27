import { useStats } from '@/hooks/useDashboard';
import { StatSkeleton } from '@/components/common/Skeleton';
import { AlertTriangle, ShieldAlert, ShieldCheck, ShieldX, Smartphone, Activity, Radar, Shield } from 'lucide-react';

const cards = [
  { key: 'total_threats', label: 'Jami tahdidlar', icon: Activity, color: '#E6EDF3' },
  { key: 'threats_today', label: 'Bugun', icon: AlertTriangle, color: '#00D4FF' },
  { key: 'new_count', label: 'Yangi (ko\'rilmagan)', icon: ShieldAlert, color: '#FFB020' },
  { key: 'confirmed_count', label: 'Tasdiqlangan', icon: ShieldX, color: '#FF3B5C' },
  { key: 'false_positive_count', label: 'Noto\'g\'ri', icon: ShieldCheck, color: '#7D8CA1' },
  { key: 'unique_devices', label: 'Qurilmalar', icon: Smartphone, color: '#00D4FF' },
  { key: 'scanner_threats_total', label: 'Skaner tahdidlari', icon: Radar, color: '#7C3AED' },
  { key: 'brand_assets_monitored', label: 'Monitoring', icon: Shield, color: '#00D4FF' },
];

export default function StatsGrid() {
  const { data, isLoading } = useStats();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
        {Array.from({ length: 8 }).map((_, i) => <StatSkeleton key={i} />)}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
      {cards.map((c) => {
        const Icon = c.icon;
        const value = data ? (data as any)[c.key] : 0;
        return (
          <div key={c.key} className="bg-[#0D1117] border border-[#21262D] rounded-lg p-4 hover:border-[#30363D] transition-colors">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-[#7D8CA1]">{c.label}</span>
              <Icon size={14} style={{ color: c.color }} />
            </div>
            <div className="text-2xl font-bold font-mono" style={{ color: c.color }}>
              {typeof value === 'number' ? value.toLocaleString() : value}
            </div>
          </div>
        );
      })}
    </div>
  );
}
