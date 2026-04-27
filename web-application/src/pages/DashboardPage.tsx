import { useState, useMemo } from 'react';
import {
  AlertTriangle,
  ShieldCheck,
  Globe,
  Smartphone,
  Activity,
  Loader2,
} from 'lucide-react';
import Header from '@/components/layout/Header';
import RiskBadge from '@/components/common/RiskBadge';
import Spark from '@/components/common/Spark';
import { classifyRisk, RISK_TIERS } from '@/lib/risk';
import { relativeDate, cn } from '@/lib/utils';
import { useStats, useTrends } from '@/hooks/useDashboard';
import { useScannerOverview } from '@/hooks/useScanners';
import { useThreatList } from '@/hooks/useThreats';
import type { Threat } from '@/types';

/* ── status helpers ─────────────────────────────────── */

const STATUS_MAP: Record<string, { label: string; color: string; bg: string }> = {
  new:             { label: 'Ochiq',        color: '#00D4FF', bg: 'rgba(0,212,255,0.15)' },
  investigating:   { label: "Ko'rilmoqda",  color: '#FFB020', bg: 'rgba(255,176,32,0.15)' },
  confirmed:       { label: 'Tasdiqlangan', color: '#FF6B35', bg: 'rgba(255,107,53,0.15)' },
  actioned:        { label: 'Bloklangan',   color: '#00FF88', bg: 'rgba(0,255,136,0.15)' },
  false_positive:  { label: 'Xato signal',  color: '#484F58', bg: 'rgba(72,79,88,0.15)' },
};

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_MAP[status] ?? { label: status, color: '#7D8CA1', bg: 'rgba(125,140,161,0.12)' };
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
      style={{ background: s.bg, color: s.color }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.color }} />
      {s.label}
    </span>
  );
}

function TypeBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider bg-[#161B22] text-[#7D8CA1] border border-[#21262D]">
      {label}
    </span>
  );
}

/* ── tab filters ─────────────────────────────────────── */

const TABS = [
  { key: '',              label: 'Hammasi' },
  { key: 'new',           label: 'Ochiq' },
  { key: 'investigating', label: "Ko'rilmoqda" },
  { key: 'actioned',      label: 'Bloklangan' },
] as const;

/* ── donut chart ─────────────────────────────────────── */

function DonutChart({ threats }: { threats: Threat[] }) {
  const dist = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const t of threats) {
      const tier = classifyRisk(t.risk_score).tier;
      counts[tier] = (counts[tier] || 0) + 1;
    }
    return RISK_TIERS.map((rt) => ({ ...rt, count: counts[rt.tier] || 0 }));
  }, [threats]);

  const total = dist.reduce((s, d) => s + d.count, 0) || 1;
  const R = 54;
  const C = 2 * Math.PI * R;
  let offset = 0;

  return (
    <div className="flex items-center gap-5">
      <svg width={140} height={140} viewBox="0 0 140 140">
        {dist.map((d) => {
          const len = (d.count / total) * C;
          const el = (
            <circle
              key={d.tier}
              cx={70}
              cy={70}
              r={R}
              fill="none"
              stroke={d.color}
              strokeWidth={14}
              strokeDasharray={`${len} ${C - len}`}
              strokeDashoffset={-offset}
              strokeLinecap="round"
              className="transition-all duration-700"
            />
          );
          offset += len;
          return el;
        })}
        <text x={70} y={66} textAnchor="middle" fill="#E6EDF3" fontSize={22} fontFamily="monospace" fontWeight={700}>
          {threats.length}
        </text>
        <text x={70} y={82} textAnchor="middle" fill="#7D8CA1" fontSize={9} fontFamily="sans-serif">
          JAMI
        </text>
      </svg>
      <div className="flex flex-col gap-1.5 flex-1 min-w-0">
        {dist.map((d) => (
          <div key={d.tier} className="flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full shrink-0" style={{ background: d.color }} />
            <span className="text-[#7D8CA1] flex-1">{d.label}</span>
            <span className="font-mono text-[#E6EDF3]">{d.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── scanner health dot ──────────────────────────────── */

function HealthDot({ health }: { health: string }) {
  const c = health === 'healthy' ? '#00FF88' : health === 'degraded' ? '#FFB020' : '#FF3B5C';
  return <span className="w-2 h-2 rounded-full shrink-0" style={{ background: c }} />;
}

/* ── spinner ─────────────────────────────────────────── */

function Spinner() {
  return (
    <div className="flex items-center justify-center py-16">
      <Loader2 size={24} className="animate-spin text-[#7D8CA1]" />
    </div>
  );
}

/* ── KPI tile ────────────────────────────────────────── */

interface KPIProps {
  icon: React.ReactNode;
  color: string;
  label: string;
  value: number | string;
  delta?: number;
  sparkData?: number[];
}

function KPITile({ icon, color, label, value, delta, sparkData }: KPIProps) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-[#21262D] bg-[#0D1117] p-4 flex flex-col gap-2">
      {/* sparkline background */}
      {sparkData && sparkData.length > 1 && (
        <div className="absolute bottom-0 right-0 opacity-30 pointer-events-none">
          <Spark data={sparkData} color={color} height={48} width={100} fill />
        </div>
      )}
      <div className="flex items-center gap-2.5">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: `${color}18`, border: `1px solid ${color}33` }}
        >
          {icon}
        </div>
        {delta != null && (
          <span
            className="ml-auto text-[10px] font-mono font-bold px-1.5 py-0.5 rounded"
            style={{
              color: delta >= 0 ? '#00FF88' : '#FF3B5C',
              background: delta >= 0 ? 'rgba(0,255,136,0.12)' : 'rgba(255,59,92,0.12)',
            }}
          >
            {delta >= 0 ? '+' : ''}{delta}%
          </span>
        )}
      </div>
      <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7D8CA1]">{label}</span>
      <span className="text-2xl font-mono font-bold text-[#E6EDF3] leading-none">{value}</span>
    </div>
  );
}

/* ── main page ───────────────────────────────────────── */

export default function DashboardPage() {
  const [statusFilter, setStatusFilter] = useState('');

  const { data: stats, isLoading: statsLoading } = useStats();
  const { data: trends } = useTrends(14);
  const { data: scannerData, isLoading: scannersLoading } = useScannerOverview();
  const { data: threatData, isLoading: threatsLoading } = useThreatList({
    page: 1,
    page_size: 50,
    sort_by: 'received_at',
    sort_order: 'desc',
    ...(statusFilter ? { status: statusFilter } : {}),
  });

  const threats = threatData?.items ?? [];
  const trendCounts = trends?.map((t) => t.count) ?? [];

  return (
    <div className="min-h-screen bg-[#010409]">
      <Header title="Dashboard" subtitle="Real-time threat monitoring" />

      <div className="p-6 space-y-6">
        {/* ── KPI Tiles ─────────────────────────────── */}
        {statsLoading ? (
          <Spinner />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KPITile
              icon={<AlertTriangle size={16} color="#FF3B5C" />}
              color="#FF3B5C"
              label="Aniqlangan tahdidlar"
              value={stats?.total_threats ?? 0}
              sparkData={trendCounts}
            />
            <KPITile
              icon={<ShieldCheck size={16} color="#00FF88" />}
              color="#00FF88"
              label="Bloklangan"
              value={stats?.actioned_count ?? 0}
            />
            <KPITile
              icon={<Globe size={16} color="#00D4FF" />}
              color="#00D4FF"
              label="Kuzatilayotgan domenlar"
              value={stats?.brand_assets_monitored ?? 0}
            />
            <KPITile
              icon={<Smartphone size={16} color="#7C3AED" />}
              color="#7C3AED"
              label="Faol qurilmalar"
              value={stats?.unique_devices ?? 0}
            />
          </div>
        )}

        {/* ── Globe + Risk / Scanners ───────────────── */}
        <div className="grid grid-cols-12 gap-4">
          {/* globe placeholder */}
          <div className="col-span-12 lg:col-span-8 rounded-xl border border-[#21262D] bg-[#0D1117] overflow-hidden flex flex-col">
            {/* title bar */}
            <div className="flex items-center gap-2 px-4 py-3 border-b border-[#21262D]">
              <Globe size={14} className="text-[#00D4FF]" />
              <span className="text-xs font-semibold text-[#E6EDF3] tracking-wide uppercase">Real-time threat map</span>
              <span className="ml-auto text-[10px] font-mono text-[#484F58]">WebGL Earth</span>
            </div>
            <div
              className="flex-1 min-h-[320px] flex items-center justify-center"
              style={{
                background: 'radial-gradient(ellipse at center, rgba(0,212,255,0.08) 0%, rgba(1,4,9,0) 70%)',
              }}
            >
              <div className="text-center space-y-2">
                <Globe size={48} className="mx-auto text-[#21262D]" strokeWidth={1} />
                <p className="text-xs text-[#484F58] font-mono">Globe visualization coming soon</p>
              </div>
            </div>
          </div>

          {/* right stack */}
          <div className="col-span-12 lg:col-span-4 flex flex-col gap-4">
            {/* risk distribution */}
            <div className="rounded-xl border border-[#21262D] bg-[#0D1117] p-4 flex flex-col gap-3">
              <h3 className="text-xs font-semibold text-[#E6EDF3] uppercase tracking-wide">Risk taqsimoti</h3>
              {threatsLoading ? <Spinner /> : <DonutChart threats={threats} />}
            </div>

            {/* scanner health */}
            <div className="rounded-xl border border-[#21262D] bg-[#0D1117] p-4 flex flex-col gap-3 flex-1">
              <h3 className="text-xs font-semibold text-[#E6EDF3] uppercase tracking-wide">Skaner holati</h3>
              {scannersLoading ? (
                <Spinner />
              ) : (
                <div className="flex flex-col gap-2.5">
                  {scannerData?.scanners.map((sc) => {
                    const loadPct = sc.success_rate;
                    return (
                      <div key={sc.type} className="flex items-center gap-2.5">
                        <HealthDot health={sc.health} />
                        <span className="text-xs font-mono text-[#E6EDF3] w-28 truncate">{sc.display_name}</span>
                        <div className="flex-1 h-1.5 rounded-full bg-[#161B22] overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-500"
                            style={{
                              width: `${loadPct}%`,
                              background: sc.health === 'healthy' ? '#00FF88' : sc.health === 'degraded' ? '#FFB020' : '#FF3B5C',
                            }}
                          />
                        </div>
                        <span className="text-[10px] text-[#484F58] font-mono w-16 text-right shrink-0">
                          {relativeDate(sc.last_run)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ── Recent threats table ──────────────────── */}
        <div className="rounded-xl border border-[#21262D] bg-[#0D1117] overflow-hidden">
          {/* header */}
          <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-[#21262D]">
            <Activity size={14} className="text-[#00D4FF]" />
            <span className="text-xs font-semibold text-[#E6EDF3] tracking-wide uppercase">So'nggi tahdidlar</span>
            <span className="text-[10px] font-mono text-[#484F58]">
              live{' '}
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#00FF88] animate-pulse align-middle mx-0.5" />
              {threatData?.total ?? 0}
            </span>
            <div className="ml-auto flex items-center gap-1">
              {TABS.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setStatusFilter(tab.key)}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors',
                    statusFilter === tab.key
                      ? 'bg-[#161B22] text-[#E6EDF3] border border-[#30363D]'
                      : 'text-[#7D8CA1] hover:text-[#E6EDF3]',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {threatsLoading ? (
            <Spinner />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#21262D] text-[10px] uppercase tracking-wider text-[#484F58]">
                    <th className="text-left px-4 py-2.5 font-semibold">Risk</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Maqsad</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Brend</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Tur</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Skaner</th>
                    <th className="text-left px-4 py-2.5 font-semibold">Holat</th>
                    <th className="text-right px-4 py-2.5 font-semibold">Vaqt</th>
                  </tr>
                </thead>
                <tbody>
                  {threats.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-12 text-[#484F58]">
                        Tahdidlar topilmadi
                      </td>
                    </tr>
                  )}
                  {threats.map((t) => (
                    <tr
                      key={t.id}
                      className="border-b border-[#21262D]/50 hover:bg-[#161B22]/60 transition-colors"
                    >
                      <td className="px-4 py-2.5">
                        <RiskBadge score={t.risk_score} size="sm" />
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[#E6EDF3] max-w-[200px] truncate">
                        {t.detected_url || t.sender_name || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-[#7D8CA1]">
                        {t.source_app || '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <TypeBadge label={t.label} />
                      </td>
                      <td className="px-4 py-2.5 text-[#7D8CA1] font-mono">
                        {t.source}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#484F58] font-mono whitespace-nowrap">
                        {relativeDate(t.received_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
