import { useState } from 'react';
import { Play, Loader2, Radar } from 'lucide-react';
import { useScannerOverview, useTriggerScanner } from '@/hooks/useScanners';
import { relativeDate } from '@/lib/utils';
import type { ScannerStatus } from '@/types';

const healthColor: Record<string, string> = {
  healthy: '#00FF88',
  degraded: '#FFB020',
  failed: '#FF3B5C',
  unknown: '#484F58',
};

const scannerNames: Record<string, string> = {
  domain: 'Domen skaner',
  phishing: 'Fishing skaner',
  app_store: 'Ilova skaner',
  social_media: 'Ijtimoiy tarmoq',
  paste_monitor: 'Paste monitor',
};

function ScannerCard({ scanner, onRun, isRunning }: { scanner: ScannerStatus; onRun: () => void; isRunning: boolean }) {
  const dot = healthColor[scanner.health] || healthColor.unknown;
  const name = scannerNames[scanner.type] || scanner.display_name;

  return (
    <div className="bg-[#0D1117] border border-[#21262D] rounded-lg p-4 hover:border-[#30363D] transition-colors">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dot }} />
          <span className="text-sm text-[#E6EDF3] font-medium">{name}</span>
        </div>
        <button
          onClick={onRun}
          disabled={isRunning}
          className="flex items-center gap-1 px-2 py-1 text-xs rounded bg-[#161B22] border border-[#21262D] text-[#00D4FF] hover:bg-[#21262D] disabled:opacity-50 transition-colors"
        >
          {isRunning ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
          {isRunning ? 'Ishlamoqda...' : 'Ishga tushirish'}
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2 text-xs">
        <div>
          <span className="text-[#484F58] block">Tahdidlar</span>
          <span className="text-[#E6EDF3] font-mono">{scanner.total_threats_found}</span>
        </div>
        <div>
          <span className="text-[#484F58] block">Jadval</span>
          <span className="text-[#7D8CA1] font-mono">{scanner.schedule}</span>
        </div>
        <div>
          <span className="text-[#484F58] block">Oxirgi</span>
          <span className="text-[#7D8CA1]">{scanner.last_run ? relativeDate(scanner.last_run) : '---'}</span>
        </div>
      </div>
    </div>
  );
}

export default function ScannerPanel() {
  const { data, isLoading } = useScannerOverview();
  const trigger = useTriggerScanner();
  const [runningSet, setRunningSet] = useState<Set<string>>(new Set());

  const handleRun = (type: string) => {
    setRunningSet((prev) => new Set(prev).add(type));
    trigger.mutate(type, {
      onSettled: () => {
        setTimeout(() => {
          setRunningSet((prev) => {
            const next = new Set(prev);
            next.delete(type);
            return next;
          });
        }, 3000);
      },
    });
  };

  const handleRunAll = () => {
    if (!data?.scanners) return;
    data.scanners.forEach((s) => handleRun(s.type));
  };

  if (isLoading) {
    return (
      <div className="bg-[#0D1117] border border-[#21262D] rounded-lg p-6">
        <div className="animate-pulse space-y-3">
          <div className="h-5 bg-[#161B22] rounded w-40" />
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-24 bg-[#161B22] rounded" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="bg-[#0D1117] border border-[#21262D] rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Radar size={18} className="text-[#7C3AED]" />
          <h3 className="text-sm font-semibold text-[#E6EDF3]">Skanerlar holati</h3>
          <span className="text-xs text-[#484F58] font-mono ml-2">
            {data.overall.scanners_healthy} sog'lom / {data.overall.scanners_degraded} sekin / {data.overall.scanners_failed} xato
          </span>
        </div>
        <button
          onClick={handleRunAll}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-[#7C3AED]/10 border border-[#7C3AED]/30 text-[#7C3AED] hover:bg-[#7C3AED]/20 transition-colors"
        >
          <Play size={12} />
          Hammasini ishga tushirish
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {data.scanners.map((scanner) => (
          <ScannerCard
            key={scanner.type}
            scanner={scanner}
            onRun={() => handleRun(scanner.type)}
            isRunning={runningSet.has(scanner.type)}
          />
        ))}
      </div>
    </div>
  );
}
