import { useState, useEffect, useMemo } from 'react';
import {
  Play,
  Loader2,
  Radar,
  Clock,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Globe,
  Mail,
  Package,
  Activity,
  FileText,
  Zap,
  Timer,
  Shield,
  Settings,
} from 'lucide-react';
import Header from '@/components/layout/Header';
import { Sparkline } from '@/components/common/Spark';
import { useScannerOverview, useTriggerScanner, useScanHistory } from '@/hooks/useScanners';
import { relativeDate, formatDate } from '@/lib/utils';
import type { ScannerStatus, ScanRunItem } from '@/types';

/* ── colour / icon / label maps ──────────────────────────────── */

const ACCENT: Record<string, string> = {
  domain: '#00D4FF',
  phishing: '#FF3B5C',
  app_store: '#FFB020',
  social_media: '#7C3AED',
  paste_monitor: '#FF3B5C',
};

const ICON_MAP: Record<string, typeof Globe> = {
  domain: Globe,
  phishing: Mail,
  app_store: Package,
  social_media: Activity,
  paste_monitor: FileText,
};

const HEALTH_COLOR: Record<string, string> = {
  healthy: '#00FF88',
  degraded: '#FFB020',
  failed: '#FF3B5C',
  unknown: '#484F58',
};

const HEALTH_LABEL: Record<string, string> = {
  healthy: "Sog'lom",
  degraded: 'Sekinlashgan',
  failed: 'Xato',
  unknown: "Noma'lum",
};

const STATUS_CFG: Record<string, { icon: typeof CheckCircle; color: string; label: string }> = {
  completed: { icon: CheckCircle, color: '#00FF88', label: 'Tugadi' },
  failed: { icon: XCircle, color: '#FF3B5C', label: 'Xato' },
  running: { icon: Loader2, color: '#FFB020', label: 'Ishlayapti' },
};

const SCANNER_DESC: Record<string, string> = {
  domain: 'DNS, WHOIS va sertifikat monitoringi orqali domen xavfsizligini tekshiradi',
  phishing: "Fishing saytlarni aniqlash va bloklash bo'yicha skaner",
  app_store: "Ilova do'konlaridagi soxta ilovalarni qidiradi",
  social_media: 'Ijtimoiy tarmoqlarda brend nomidan foydalanishni kuzatadi',
  paste_monitor: "Paste saytlarda sizib chiqqan ma'lumotlarni qidiradi",
};

const DAY_LABELS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

/* ── helper: fake countdown string ───────────────────────────── */

function fmtCountdown(tick: number, idx: number) {
  const base = [127, 342, 891];
  const secs = Math.max(0, (base[idx] ?? 600) - tick * 2);
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/* ── Hero telemetry strip ────────────────────────────────────── */

function HeroStrip({
  scanners,
  overall,
  tick,
}: {
  scanners: ScannerStatus[];
  overall: {
    total_scans_all_time: number;
    total_threats_found_all_time: number;
    avg_scan_duration_seconds: number;
    scanners_healthy: number;
    scanners_degraded: number;
    scanners_failed: number;
  };
  tick: number;
}) {
  const total = scanners.length;
  const healthy = overall.scanners_healthy;

  const scanSparkData = scanners.map((s) => s.total_scans);
  const threatSparkData = scanners.map((s) => s.total_threats_found);

  const nextScanners = scanners.slice(0, 3);

  return (
    <div className="relative rounded-xl border border-[#21262D] bg-[#0D1117] overflow-hidden">
      {/* scanline overlay */}
      <div
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,212,255,0.03) 2px, rgba(0,212,255,0.03) 4px)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0 z-10 opacity-[0.04]"
        style={{
          background: `radial-gradient(ellipse at ${30 + (tick % 20) * 2}% 50%, #00D4FF, transparent 70%)`,
        }}
      />

      <div className="relative z-20 grid grid-cols-12 divide-x divide-[#21262D]">
        {/* Col 1 - Tizim holati */}
        <div className="col-span-3 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Radar size={16} className="text-[#00D4FF]" />
            <span className="text-xs font-medium text-[#7D8CA1] uppercase tracking-wider">Tizim holati</span>
          </div>
          <p className="text-xl font-bold text-[#00FF88] tracking-wide mb-1">OPERATIONAL</p>
          <p className="text-xs text-[#7D8CA1] mb-3">
            {healthy}/{total} skaner sog'lom
          </p>
          {/* Health bar */}
          <div className="flex h-2 rounded-full overflow-hidden gap-0.5 mb-2">
            {scanners.map((s) => (
              <div
                key={s.type}
                className="flex-1 rounded-full"
                style={{ backgroundColor: HEALTH_COLOR[s.health] || HEALTH_COLOR.unknown }}
              />
            ))}
          </div>
          {/* Legend */}
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {scanners.map((s) => (
              <div key={s.type} className="flex items-center gap-1.5">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: HEALTH_COLOR[s.health] || HEALTH_COLOR.unknown }}
                />
                <span className="text-[10px] text-[#484F58]">{s.display_name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Col 2 - Bugungi skanlar */}
        <div className="col-span-3 p-5">
          <span className="text-xs font-medium text-[#7D8CA1] uppercase tracking-wider">Bugungi skanlar</span>
          <div className="flex items-end gap-3 mt-3 mb-2">
            <span className="text-3xl font-bold font-mono text-[#E6EDF3]">{overall.total_scans_all_time}</span>
            <span className="text-xs font-medium text-[#00FF88] mb-1">+12%</span>
          </div>
          <Sparkline data={scanSparkData.length > 1 ? scanSparkData : [0, 1]} color="#00D4FF" width={140} height={28} />
        </div>

        {/* Col 3 - Topilgan tahdidlar */}
        <div className="col-span-3 p-5">
          <span className="text-xs font-medium text-[#7D8CA1] uppercase tracking-wider">Topilgan tahdidlar</span>
          <div className="flex items-end gap-3 mt-3 mb-2">
            <span className="text-3xl font-bold font-mono text-[#FF3B5C]">
              {overall.total_threats_found_all_time}
            </span>
          </div>
          <Sparkline
            data={threatSparkData.length > 1 ? threatSparkData : [0, 1]}
            color="#FF3B5C"
            width={140}
            height={28}
          />
        </div>

        {/* Col 4 - Keyingi rejalashtirilgan */}
        <div className="col-span-3 p-5">
          <div className="flex items-center gap-2 mb-3">
            <Timer size={14} className="text-[#7C3AED]" />
            <span className="text-xs font-medium text-[#7D8CA1] uppercase tracking-wider">Keyingi rejalashtirilgan</span>
          </div>
          <div className="space-y-2">
            {nextScanners.map((s, idx) => {
              const accent = ACCENT[s.type] || '#7D8CA1';
              return (
                <div key={s.type} className="flex items-center justify-between">
                  <span className="text-xs text-[#7D8CA1]">{s.display_name}</span>
                  <span className="font-mono text-sm font-bold" style={{ color: accent }}>
                    {fmtCountdown(tick, idx)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Scanner pipeline card (left column) ─────────────────────── */

function ScannerPipelineCard({
  scanner,
  isSelected,
  isRunning,
  onSelect,
  onTrigger,
}: {
  scanner: ScannerStatus;
  isSelected: boolean;
  isRunning: boolean;
  onSelect: () => void;
  onTrigger: () => void;
}) {
  const accent = ACCENT[scanner.type] || '#7D8CA1';
  const Icon = ICON_MAP[scanner.type] || Shield;
  const hc = HEALTH_COLOR[scanner.health] || HEALTH_COLOR.unknown;
  const hl = HEALTH_LABEL[scanner.health] || scanner.health;
  const desc = SCANNER_DESC[scanner.type] || scanner.display_name;

  const sparkData = [
    scanner.total_scans,
    Math.max(1, scanner.total_scans - 3),
    scanner.total_scans + 1,
    scanner.total_scans - 1,
    scanner.total_scans + 2,
  ];

  return (
    <div
      onClick={onSelect}
      className={`rounded-xl border bg-[#0D1117] p-4 cursor-pointer transition-all duration-200 hover:border-[#30363D] ${
        isSelected ? 'border-[#00D4FF] ring-1 ring-[#00D4FF]/30' : 'border-[#21262D]'
      }`}
    >
      <div className="flex items-start gap-3 mb-3">
        {/* Icon box */}
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}30` }}
        >
          <Icon size={18} style={{ color: accent }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-0.5">
            <h3 className="text-sm font-semibold text-[#E6EDF3] truncate">{scanner.display_name}</h3>
            <span
              className="px-1.5 py-0.5 text-[10px] font-medium rounded-full"
              style={{ backgroundColor: `${hc}18`, color: hc }}
            >
              {hl}
            </span>
            {isRunning && (
              <span className="flex items-center gap-1 text-[10px] text-[#FFB020]">
                <Loader2 size={10} className="animate-spin" />
                Ishlayapti
              </span>
            )}
          </div>
          <p className="text-[11px] text-[#484F58] leading-relaxed line-clamp-1">{desc}</p>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onTrigger();
          }}
          disabled={isRunning}
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors bg-[#161B22] border border-[#21262D] text-[#7D8CA1] hover:text-[#E6EDF3] hover:border-[#30363D] disabled:opacity-40"
        >
          {isRunning ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
        </button>
      </div>

      {/* Schedule / last run / duration row */}
      <div className="flex items-center gap-3 mb-3 text-[10px] font-mono text-[#484F58]">
        <span className="flex items-center gap-1">
          <Clock size={10} />
          {scanner.schedule}
        </span>
        {scanner.last_run && (
          <span>{relativeDate(scanner.last_run)}</span>
        )}
        {scanner.last_duration_seconds != null && <span>{scanner.last_duration_seconds}s</span>}
      </div>

      {/* Sparkline + metrics strip */}
      <div className="flex items-end justify-between">
        <Sparkline data={sparkData} color={accent} width={100} height={24} />
      </div>

      {/* 4 metric strip */}
      <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-[#161B22]">
        <div>
          <span className="text-[10px] text-[#484F58] block">Skanlar</span>
          <span className="text-sm font-mono font-bold text-[#E6EDF3]">{scanner.total_scans}</span>
        </div>
        <div>
          <span className="text-[10px] text-[#484F58] block">Tahdidlar</span>
          <span
            className="text-sm font-mono font-bold"
            style={{ color: scanner.total_threats_found > 0 ? '#FF3B5C' : '#7D8CA1' }}
          >
            {scanner.total_threats_found}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-[#484F58] block">Muvaffaqiyat</span>
          <div className="flex items-center gap-1.5 mt-0.5">
            <div className="flex-1 h-1.5 rounded-full bg-[#161B22] overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${scanner.success_rate}%`,
                  backgroundColor: scanner.success_rate >= 90 ? '#00FF88' : scanner.success_rate >= 70 ? '#FFB020' : '#FF3B5C',
                }}
              />
            </div>
            <span className="text-[10px] font-mono text-[#7D8CA1]">{scanner.success_rate}%</span>
          </div>
        </div>
        <div>
          <span className="text-[10px] text-[#484F58] block">Oxirgi</span>
          <span className="text-[10px] font-mono text-[#7D8CA1]">
            +{scanner.last_threats_found}/{scanner.last_items_scanned}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── 7-day bar chart ─────────────────────────────────────────── */

function WeekBarChart({ items, accent }: { items: ScanRunItem[]; accent: string }) {
  const bars = useMemo(() => {
    const data = items.slice(0, 7).reverse();
    while (data.length < 7) data.unshift({ threats_found: 0 } as ScanRunItem);
    return data.map((d) => d.threats_found);
  }, [items]);

  const max = Math.max(...bars, 1);

  return (
    <div className="flex items-end gap-1.5 h-20">
      {bars.map((v, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-1">
          <div className="w-full relative" style={{ height: 56 }}>
            <div
              className="absolute bottom-0 w-full rounded-sm transition-all"
              style={{
                height: `${Math.max(4, (v / max) * 100)}%`,
                backgroundColor: v > 0 ? accent : '#21262D',
                opacity: v > 0 ? 1 : 0.5,
              }}
            />
          </div>
          <span className="text-[9px] font-mono text-[#484F58]">{DAY_LABELS[i % 7]}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Detail panel (right column) ─────────────────────────────── */

function DetailPanel({
  scanner,
  isRunning,
  onTrigger,
}: {
  scanner: ScannerStatus;
  isRunning: boolean;
  onTrigger: () => void;
}) {
  const accent = ACCENT[scanner.type] || '#7D8CA1';
  const Icon = ICON_MAP[scanner.type] || Shield;
  const { data: historyData } = useScanHistory(scanner.type, 10);
  const items = historyData?.items ?? [];

  const configEntries = [
    { label: 'Jadval', value: scanner.schedule },
    { label: 'Parallellik', value: '4 oqim' },
    { label: 'Vaqt chegarasi', value: '120s' },
    { label: 'Qayta urinish', value: '3 marta' },
    { label: "O'rtacha davomiylik", value: scanner.last_duration_seconds ? `${scanner.last_duration_seconds}s` : '---' },
  ];

  // Mock feed from history
  const feedEntries = useMemo(() => {
    return items.slice(0, 5).map((item) => {
      const msgs: Record<string, string> = {
        completed: `${scanner.display_name} skanerlash yakunlandi - ${item.items_scanned} tekshirildi, ${item.threats_found} tahdid topildi`,
        failed: `${scanner.display_name} skanerlashda xatolik yuz berdi`,
        running: `${scanner.display_name} skanerlash boshlandi`,
      };
      return {
        id: item.id,
        time: item.started_at,
        status: item.status,
        message: msgs[item.status] || `${scanner.display_name} holati: ${item.status}`,
      };
    });
  }, [items, scanner.display_name]);

  return (
    <div className="space-y-4">
      {/* Detail card */}
      <div className="rounded-xl border border-[#21262D] bg-[#0D1117] overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-[#21262D] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}30` }}
            >
              <Icon size={16} style={{ color: accent }} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#E6EDF3]">{scanner.display_name}</h3>
              <p className="text-[10px] text-[#484F58]">{scanner.schedule}</p>
            </div>
          </div>
          <button
            onClick={onTrigger}
            disabled={isRunning}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors disabled:opacity-40"
            style={{ backgroundColor: `${accent}15`, border: `1px solid ${accent}30`, color: accent }}
          >
            {isRunning ? <Loader2 size={12} className="animate-spin" /> : <Zap size={12} />}
            Trigger now
          </button>
        </div>

        {/* 7-day chart */}
        <div className="p-4 border-b border-[#21262D]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-[#7D8CA1]">7 kunlik tahdid grafigi</span>
            <span className="text-[10px] text-[#484F58] font-mono">{items.length} yozuv</span>
          </div>
          <WeekBarChart items={items} accent={accent} />
        </div>

        {/* Config list */}
        <div className="p-4 border-b border-[#21262D]">
          <div className="flex items-center gap-1.5 mb-3">
            <Settings size={12} className="text-[#484F58]" />
            <span className="text-xs font-medium text-[#7D8CA1]">Sozlamalar</span>
          </div>
          <div className="space-y-1.5">
            {configEntries.map((c) => (
              <div key={c.label} className="flex items-center justify-between text-[11px]">
                <span className="text-[#484F58]">{c.label}</span>
                <span className="font-mono text-[#E6EDF3]">{c.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Recent runs */}
        <div className="p-4">
          <span className="text-xs font-medium text-[#7D8CA1] block mb-3">So'nggi ishga tushirishlar</span>
          {items.length === 0 && <p className="text-xs text-[#484F58]">Hali tarix yo'q</p>}
          <div className="space-y-2">
            {items.slice(0, 5).map((run) => {
              const st = STATUS_CFG[run.status] || STATUS_CFG.completed;
              const StIcon = st.icon;
              return (
                <div key={run.id} className="flex items-center gap-2 text-[11px]">
                  <StIcon
                    size={12}
                    style={{ color: st.color }}
                    className={run.status === 'running' ? 'animate-spin' : ''}
                  />
                  <span className="text-[#7D8CA1] font-mono text-[10px]">{formatDate(run.started_at)}</span>
                  <span className="text-[#484F58] font-mono">{run.duration_seconds ?? '---'}s</span>
                  <span className="text-[#7D8CA1] font-mono">{run.items_scanned}</span>
                  <span
                    className="font-mono ml-auto"
                    style={{ color: run.threats_found > 0 ? '#FF3B5C' : '#484F58' }}
                  >
                    {run.threats_found > 0 ? `+${run.threats_found}` : '0'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live activity feed */}
      <div className="rounded-xl border border-[#21262D] bg-[#0D1117] overflow-hidden">
        <div className="p-4 border-b border-[#21262D] flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#00FF88] opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00FF88]" />
          </span>
          <span className="text-xs font-medium text-[#7D8CA1]">Live activity</span>
        </div>
        <div className="p-4 space-y-2.5 max-h-56 overflow-y-auto">
          {feedEntries.length === 0 && <p className="text-xs text-[#484F58]">Faoliyat yo'q</p>}
          {feedEntries.map((entry) => {
            const st = STATUS_CFG[entry.status] || STATUS_CFG.completed;
            return (
              <div key={entry.id} className="flex items-start gap-2">
                <span className="text-[10px] font-mono text-[#484F58] pt-0.5 shrink-0 w-14">
                  {new Date(entry.time).toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Tashkent' })}
                </span>
                <span
                  className="px-1.5 py-0.5 text-[9px] font-medium rounded shrink-0"
                  style={{ backgroundColor: `${st.color}18`, color: st.color }}
                >
                  {st.label}
                </span>
                <span className="text-[11px] text-[#7D8CA1] leading-relaxed">{entry.message}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ── Main page ───────────────────────────────────────────────── */

export default function ScannersPage() {
  const { data, isLoading } = useScannerOverview();
  const trigger = useTriggerScanner();

  const [selected, setSelected] = useState<string>('domain');
  const [running, setRunning] = useState<Set<string>>(new Set());
  const [tick, setTick] = useState(0);

  // Countdown tick
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1500);
    return () => clearInterval(id);
  }, []);

  const handleTrigger = (type: string) => {
    setRunning((prev) => new Set(prev).add(type));
    trigger.mutate(type, {
      onSettled: () => {
        setTimeout(() => {
          setRunning((prev) => {
            const next = new Set(prev);
            next.delete(type);
            return next;
          });
        }, 4000);
      },
    });
  };

  const handleRunAll = () => {
    if (!data?.scanners) return;
    data.scanners.forEach((s) => handleTrigger(s.type));
  };

  const scanners = data?.scanners ?? [];
  const selectedScanner = scanners.find((s) => s.type === selected) ?? scanners[0];

  return (
    <div>
      <Header
        title="Skanerlar"
        subtitle="Barcha xavfsizlik skanerlari"
        headerRight={
          <button
            onClick={handleRunAll}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#7C3AED] text-white hover:bg-[#6D28D9] transition-colors"
          >
            <Play size={13} />
            Hammasini ishga tushirish
          </button>
        }
      />

      <div className="p-6 space-y-6">
        {isLoading ? (
          <div className="space-y-6">
            <div className="h-36 bg-[#0D1117] border border-[#21262D] rounded-xl animate-pulse" />
            <div className="grid grid-cols-12 gap-6">
              <div className="col-span-7 space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-44 bg-[#0D1117] border border-[#21262D] rounded-xl animate-pulse" />
                ))}
              </div>
              <div className="col-span-5">
                <div className="h-96 bg-[#0D1117] border border-[#21262D] rounded-xl animate-pulse" />
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Section 1: Hero telemetry strip */}
            {data?.overall && (
              <HeroStrip scanners={scanners} overall={data.overall} tick={tick} />
            )}

            {/* Section 2: Main grid */}
            <div className="grid grid-cols-12 gap-6">
              {/* Left: Pipeline list */}
              <div className="col-span-7 space-y-3">
                <div className="flex items-center gap-2 mb-1">
                  <Radar size={16} className="text-[#7C3AED]" />
                  <h2 className="text-sm font-semibold text-[#E6EDF3]">Skaner quvuri</h2>
                  <span className="text-[10px] text-[#484F58] font-mono ml-auto">{scanners.length} skaner</span>
                </div>
                {scanners.map((scanner) => (
                  <ScannerPipelineCard
                    key={scanner.type}
                    scanner={scanner}
                    isSelected={selected === scanner.type}
                    isRunning={running.has(scanner.type)}
                    onSelect={() => setSelected(scanner.type)}
                    onTrigger={() => handleTrigger(scanner.type)}
                  />
                ))}
              </div>

              {/* Right: Detail + live feed */}
              <div className="col-span-5">
                {selectedScanner && (
                  <DetailPanel
                    scanner={selectedScanner}
                    isRunning={running.has(selectedScanner.type)}
                    onTrigger={() => handleTrigger(selectedScanner.type)}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
