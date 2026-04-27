import { useState, useMemo } from 'react';
import Header from '@/components/layout/Header';
import { useDevices } from '@/hooks/useDevices';
import { useStats } from '@/hooks/useDashboard';
import { relativeDate, formatDate, cn } from '@/lib/utils';
import type { Device } from '@/types';
import {
  Smartphone,
  Wifi,
  Clock,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Search,
  ChevronLeft,
  ChevronRight,
  Trophy,
} from 'lucide-react';

/* ── Status helpers ─────────────────────────────────── */

type DeviceStatus = 'online' | 'idle' | 'offline';

function deriveStatus(lastSeen: string | null | undefined): DeviceStatus {
  if (!lastSeen) return 'offline';
  const diff = Date.now() - new Date(lastSeen).getTime();
  if (diff < 15 * 60 * 1000) return 'online';
  if (diff < 6 * 60 * 60 * 1000) return 'idle';
  return 'offline';
}

const STATUS_META: Record<DeviceStatus, { label: string; color: string; dotClass: string }> = {
  online: { label: 'Onlayn', color: '#00FF88', dotClass: 'bg-[#00FF88]' },
  idle: { label: "Bo'sh", color: '#FFB020', dotClass: 'bg-[#FFB020]' },
  offline: { label: 'Oflayn', color: '#484F58', dotClass: 'bg-[#484F58]' },
};

type FilterKey = 'all' | DeviceStatus;

/* ── Version color palette ──────────────────────────── */

const VERSION_COLORS = [
  '#00FF88', '#3DDC84', '#00D4FF', '#7C3AED',
  '#FFB020', '#FF6B35', '#FF3B5C',
];

function versionColor(index: number, total: number): string {
  if (total <= 1) return VERSION_COLORS[0];
  const ratio = index / (total - 1);
  const i = Math.round(ratio * (VERSION_COLORS.length - 1));
  return VERSION_COLORS[i];
}

/* ── Threat count color ─────────────────────────────── */

function threatColor(count: number): string {
  if (count === 0) return '#484F58';
  if (count <= 3) return '#7D8CA1';
  if (count <= 10) return '#FFB020';
  return '#FF3B5C';
}

/* ── Page size ──────────────────────────────────────── */

const PAGE_SIZE = 20;

/* ================================================================
   DevicesPage
   ================================================================ */

export default function DevicesPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterKey>('all');

  /* Fetch all devices for analytics, paginated view for the table */
  const { data: allData, isLoading: allLoading, refetch } = useDevices({ page: 1, pageSize: 500 });
  const { data: stats } = useStats();

  const allDevices: Device[] = allData?.items ?? [];

  /* ── Derived analytics ────────────────────────────── */

  const statusCounts = useMemo(() => {
    const counts = { online: 0, idle: 0, offline: 0 };
    allDevices.forEach((d) => {
      counts[deriveStatus(d.last_seen_at)]++;
    });
    return counts;
  }, [allDevices]);

  const totalDevices = allData?.total ?? allDevices.length;

  /* ── Version distribution ─────────────────────────── */

  const versionGroups = useMemo(() => {
    const map = new Map<string, number>();
    allDevices.forEach((d) => {
      map.set(d.app_version, (map.get(d.app_version) ?? 0) + 1);
    });
    return Array.from(map.entries())
      .map(([version, count]) => ({ version, count }))
      .sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }));
  }, [allDevices]);

  /* ── Top reporters ────────────────────────────────── */

  const topReporters = useMemo(
    () =>
      [...allDevices]
        .sort((a, b) => b.total_threats_reported - a.total_threats_reported)
        .slice(0, 5),
    [allDevices],
  );

  /* ── Filtered & searched devices for table ────────── */

  const filteredDevices = useMemo(() => {
    let list = allDevices;
    if (statusFilter !== 'all') {
      list = list.filter((d) => deriveStatus(d.last_seen_at) === statusFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((d) => d.device_hash.toLowerCase().includes(q));
    }
    return list;
  }, [allDevices, statusFilter, search]);

  /* Client-side pagination */
  const totalPages = Math.max(1, Math.ceil(filteredDevices.length / PAGE_SIZE));
  const paginatedDevices = filteredDevices.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  /* Reset page on filter change */
  const handleFilterChange = (key: FilterKey) => {
    setStatusFilter(key);
    setPage(1);
  };
  const handleSearchChange = (v: string) => {
    setSearch(v);
    setPage(1);
  };

  /* ── KPI card data ────────────────────────────────── */

  const kpiCards = [
    {
      label: 'Jami qurilmalar',
      value: totalDevices,
      icon: Smartphone,
      color: '#E6EDF3',
      bg: 'rgba(230,237,243,0.06)',
    },
    {
      label: 'Onlayn',
      value: statusCounts.online,
      icon: Wifi,
      color: '#00FF88',
      bg: 'rgba(0,255,136,0.06)',
    },
    {
      label: "Bo'sh turgan",
      value: statusCounts.idle,
      icon: Clock,
      color: '#FFB020',
      bg: 'rgba(255,176,32,0.06)',
    },
    {
      label: 'Oflayn',
      value: statusCounts.offline,
      icon: XCircle,
      color: '#7D8CA1',
      bg: 'rgba(125,140,161,0.06)',
    },
    {
      label: '24h tahdidlar',
      value: stats?.threats_today ?? 0,
      icon: AlertTriangle,
      color: '#FF3B5C',
      bg: 'rgba(255,59,92,0.06)',
    },
  ];

  /* ── Filter buttons ───────────────────────────────── */

  const filterButtons: { key: FilterKey; label: string }[] = [
    { key: 'all', label: 'Hammasi' },
    { key: 'online', label: 'Onlayn' },
    { key: 'idle', label: "Bo'sh" },
    { key: 'offline', label: 'Oflayn' },
  ];

  /* ================================================================ */

  return (
    <div className="min-h-screen">
      {/* ── Header ──────────────────────────────────── */}
      <Header
        title="Qurilmalar"
        subtitle={`${totalDevices} ta qurilma  ·  so'nggi 24 soat ichida ${stats?.threats_today ?? 0} ta tahdid xabar qilindi`}
        headerRight={
          <button
            onClick={() => refetch()}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg
                       bg-[#161B22] border border-[#21262D] text-[#E6EDF3]
                       hover:bg-[#1C2128] hover:border-[#30363D] transition-all active:scale-95"
          >
            <RefreshCw size={14} />
            Yangilash
          </button>
        }
      />

      <div className="p-6 space-y-6">
        {/* ── KPI Cards ─────────────────────────────── */}
        <div className="grid grid-cols-5 gap-4">
          {kpiCards.map((card) => (
            <div
              key={card.label}
              className="relative overflow-hidden rounded-xl border border-[#21262D] bg-[#0D1117] p-5
                         hover:border-[#30363D] transition-all group"
            >
              {/* Glow accent */}
              <div
                className="absolute -top-8 -right-8 w-24 h-24 rounded-full blur-2xl opacity-20 group-hover:opacity-30 transition-opacity"
                style={{ background: card.color }}
              />
              <div className="relative">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium tracking-wide text-[#7D8CA1] uppercase">
                    {card.label}
                  </span>
                  <div
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ background: card.bg }}
                  >
                    <card.icon size={16} style={{ color: card.color }} />
                  </div>
                </div>
                <span className="text-2xl font-bold tabular-nums" style={{ color: card.color }}>
                  {allLoading ? '...' : card.value.toLocaleString()}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* ── Version Distribution + Top Reporters ──── */}
        <div className="grid grid-cols-12 gap-4">
          {/* Left: Version distribution */}
          <div className="col-span-7 rounded-xl border border-[#21262D] bg-[#0D1117] p-5">
            <h3 className="text-sm font-semibold text-[#E6EDF3] mb-4">
              Ilova versiyasi taqsimoti
            </h3>

            {versionGroups.length > 0 && (
              <>
                {/* Stacked horizontal bar */}
                <div className="flex h-3 rounded-full overflow-hidden mb-5">
                  {versionGroups.map((g, i) => {
                    const pct = (g.count / allDevices.length) * 100;
                    return (
                      <div
                        key={g.version}
                        className="h-full transition-all first:rounded-l-full last:rounded-r-full"
                        style={{
                          width: `${pct}%`,
                          background: versionColor(i, versionGroups.length),
                          minWidth: pct > 0 ? '4px' : 0,
                        }}
                        title={`${g.version}: ${g.count} (${pct.toFixed(1)}%)`}
                      />
                    );
                  })}
                </div>

                {/* Version cards grid */}
                <div className="grid grid-cols-3 gap-2">
                  {versionGroups.map((g, i) => {
                    const pct = allDevices.length > 0 ? (g.count / allDevices.length) * 100 : 0;
                    const color = versionColor(i, versionGroups.length);
                    return (
                      <div
                        key={g.version}
                        className="flex items-center gap-3 rounded-lg bg-[#161B22] border border-[#21262D] px-3 py-2.5"
                      >
                        <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: color }} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-mono font-medium text-[#E6EDF3]">v{g.version}</p>
                          <p className="text-xs text-[#484F58]">
                            {g.count} qurilma · {pct.toFixed(1)}%
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {versionGroups.length === 0 && !allLoading && (
              <p className="text-sm text-[#484F58]">Ma'lumot topilmadi</p>
            )}
          </div>

          {/* Right: Top reporters */}
          <div className="col-span-5 rounded-xl border border-[#21262D] bg-[#0D1117] p-5">
            <div className="flex items-center gap-2 mb-4">
              <Trophy size={14} className="text-[#FFB020]" />
              <h3 className="text-sm font-semibold text-[#E6EDF3]">
                Eng faol xabar beruvchilar
              </h3>
            </div>

            <div className="space-y-1">
              {topReporters.map((d, idx) => {
                const status = deriveStatus(d.last_seen_at);
                const meta = STATUS_META[status];
                const maxThreats = topReporters[0]?.total_threats_reported || 1;
                const barPct = (d.total_threats_reported / maxThreats) * 100;

                return (
                  <div
                    key={d.id}
                    className="relative flex items-center gap-3 rounded-lg px-3 py-3
                               hover:bg-[#161B22] transition-colors group"
                  >
                    {/* Background bar */}
                    <div
                      className="absolute inset-0 rounded-lg opacity-[0.04] group-hover:opacity-[0.08] transition-opacity"
                      style={{
                        background: `linear-gradient(90deg, ${meta.color} 0%, transparent ${barPct}%)`,
                      }}
                    />

                    {/* Rank */}
                    <span
                      className={cn(
                        'relative w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold shrink-0',
                        idx === 0 && 'bg-[#FFB020]/15 text-[#FFB020]',
                        idx === 1 && 'bg-[#7D8CA1]/15 text-[#7D8CA1]',
                        idx === 2 && 'bg-[#CD7F32]/15 text-[#CD7F32]',
                        idx > 2 && 'bg-[#21262D] text-[#484F58]',
                      )}
                    >
                      #{idx + 1}
                    </span>

                    {/* Status dot */}
                    <div className={cn('relative w-2.5 h-2.5 rounded-full shrink-0', meta.dotClass)}>
                      {status === 'online' && (
                        <div className="absolute inset-0 rounded-full animate-ping bg-[#00FF88] opacity-40" />
                      )}
                    </div>

                    {/* Hash */}
                    <span className="relative flex-1 font-mono text-xs text-[#E6EDF3] truncate">
                      {d.device_hash.slice(0, 16)}...
                    </span>

                    {/* Count */}
                    <span
                      className="relative font-mono text-sm font-semibold tabular-nums"
                      style={{ color: threatColor(d.total_threats_reported) }}
                    >
                      {d.total_threats_reported}
                    </span>
                  </div>
                );
              })}

              {topReporters.length === 0 && !allLoading && (
                <p className="text-sm text-[#484F58] py-4 text-center">Ma'lumot topilmadi</p>
              )}
            </div>
          </div>
        </div>

        {/* ── Filter Bar ────────────────────────────── */}
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#484F58]" />
            <input
              type="text"
              placeholder="Hash yoki model..."
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm rounded-lg bg-[#0D1117] border border-[#21262D]
                         text-[#E6EDF3] placeholder-[#484F58]
                         focus:outline-none focus:border-[#388BFD] focus:ring-1 focus:ring-[#388BFD]/30
                         transition-all"
            />
          </div>

          {/* Status filter buttons */}
          <div className="flex gap-1 rounded-lg bg-[#0D1117] border border-[#21262D] p-1">
            {filterButtons.map((btn) => (
              <button
                key={btn.key}
                onClick={() => handleFilterChange(btn.key)}
                className={cn(
                  'px-3 py-1.5 text-xs font-medium rounded-md transition-all',
                  statusFilter === btn.key
                    ? 'bg-[#161B22] text-[#E6EDF3] shadow-sm'
                    : 'text-[#7D8CA1] hover:text-[#E6EDF3]',
                )}
              >
                {btn.label}
                {btn.key !== 'all' && (
                  <span className="ml-1.5 text-[#484F58]">
                    {statusCounts[btn.key as DeviceStatus]}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Count label */}
          <span className="text-xs text-[#484F58] ml-auto tabular-nums">
            {filteredDevices.length} natija
          </span>
        </div>

        {/* ── Table ─────────────────────────────────── */}
        <div className="rounded-xl border border-[#21262D] bg-[#0D1117] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#21262D]">
                {['Holat', 'Qurilma hash', 'Model·OS', 'Versiya', 'Birinchi', 'Oxirgi', 'Tahdidlar'].map(
                  (col) => (
                    <th
                      key={col}
                      className="text-left py-3 px-4 text-[10px] font-semibold tracking-wider uppercase text-[#484F58]"
                    >
                      {col}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {allLoading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-[#21262D]/50">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="py-3.5 px-4">
                        <div className="h-3 w-20 rounded bg-[#161B22] animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : paginatedDevices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-sm text-[#484F58]">
                    Qurilma topilmadi
                  </td>
                </tr>
              ) : (
                paginatedDevices.map((d) => {
                  const status = deriveStatus(d.last_seen_at);
                  const meta = STATUS_META[status];
                  return (
                    <tr
                      key={d.id}
                      className="border-b border-[#21262D]/50 hover:bg-[#161B22]/60 transition-colors"
                    >
                      {/* Holat */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className={cn('w-2 h-2 rounded-full', meta.dotClass)}>
                            {status === 'online' && (
                              <div className="w-2 h-2 rounded-full animate-ping bg-[#00FF88] opacity-40" />
                            )}
                          </div>
                          <span className="text-xs font-medium" style={{ color: meta.color }}>
                            {meta.label}
                          </span>
                        </div>
                      </td>

                      {/* Qurilma hash */}
                      <td className="py-3 px-4 font-mono text-xs text-[#E6EDF3]">
                        {d.device_hash.slice(0, 20)}
                        {d.device_hash.length > 20 && (
                          <span className="text-[#484F58]">...</span>
                        )}
                      </td>

                      {/* Model·OS */}
                      <td className="py-3 px-4 text-xs text-[#484F58]">
                        {d.device_hash.slice(0, 6).toUpperCase()}
                      </td>

                      {/* Versiya */}
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-mono font-medium bg-[#161B22] text-[#7D8CA1] border border-[#21262D]">
                          v{d.app_version}
                        </span>
                      </td>

                      {/* Birinchi */}
                      <td className="py-3 px-4 text-xs text-[#484F58] tabular-nums">
                        {formatDate(d.first_seen_at)}
                      </td>

                      {/* Oxirgi */}
                      <td className="py-3 px-4 text-xs text-[#7D8CA1]">
                        {relativeDate(d.last_seen_at)}
                      </td>

                      {/* Tahdidlar */}
                      <td className="py-3 px-4">
                        <span
                          className="font-mono text-sm font-semibold tabular-nums"
                          style={{ color: threatColor(d.total_threats_reported) }}
                        >
                          {d.total_threats_reported}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── Pagination ────────────────────────────── */}
        {filteredDevices.length > PAGE_SIZE && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-[#484F58] text-xs tabular-nums">
              {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filteredDevices.length)} / {filteredDevices.length}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="p-2 rounded-lg bg-[#0D1117] border border-[#21262D]
                           disabled:opacity-30 hover:bg-[#161B22] transition-colors"
              >
                <ChevronLeft size={14} className="text-[#7D8CA1]" />
              </button>

              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                let pageNum: number;
                if (totalPages <= 5) {
                  pageNum = i + 1;
                } else if (page <= 3) {
                  pageNum = i + 1;
                } else if (page >= totalPages - 2) {
                  pageNum = totalPages - 4 + i;
                } else {
                  pageNum = page - 2 + i;
                }
                return (
                  <button
                    key={pageNum}
                    onClick={() => setPage(pageNum)}
                    className={cn(
                      'w-8 h-8 rounded-lg text-xs font-medium transition-colors',
                      page === pageNum
                        ? 'bg-[#161B22] border border-[#30363D] text-[#E6EDF3]'
                        : 'text-[#484F58] hover:text-[#7D8CA1]',
                    )}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="p-2 rounded-lg bg-[#0D1117] border border-[#21262D]
                           disabled:opacity-30 hover:bg-[#161B22] transition-colors"
              >
                <ChevronRight size={14} className="text-[#7D8CA1]" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
