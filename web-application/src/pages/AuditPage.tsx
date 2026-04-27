import { useState, useMemo } from 'react';
import {
  ShieldX, Eye, Plus, X as XIcon, Wrench, Radar, Lock, Activity,
  Clock, Table2, Download, Search, ChevronLeft, ChevronRight, User,
} from 'lucide-react';
import Header from '@/components/layout/Header';
import { useAuditLog } from '@/hooks/useAudit';
import { relativeDate, formatDate } from '@/lib/utils';
import type { AuditEntry } from '@/types';

/* ─── Action config ─── */
type ActionCfg = { label: string; Icon: typeof Activity; color: string };

function getActionCfg(action: string): ActionCfg {
  if (action === 'threat.block')  return { label: 'Tahdid bloklandi',   Icon: ShieldX, color: '#FF3B5C' };
  if (action === 'threat.review') return { label: "Ko'rildi",           Icon: Eye,     color: '#FF3B5C' };
  if (action === 'asset.create')  return { label: "Aktiv qo'shildi",   Icon: Plus,    color: '#00D4FF' };
  if (action === 'asset.delete')  return { label: "O'chirildi",        Icon: XIcon,   color: '#00D4FF' };
  if (action === 'pattern.update') return { label: 'Shablon yangilandi', Icon: Wrench, color: '#FFB020' };
  const prefix = action.split('.')[0];
  if (prefix === 'threat') return { label: action,           Icon: ShieldX,  color: '#FF3B5C' };
  if (prefix === 'asset')  return { label: action,           Icon: Plus,     color: '#00D4FF' };
  if (prefix === 'pattern') return { label: action,          Icon: Wrench,   color: '#FFB020' };
  if (prefix === 'scan')   return { label: 'Skaner ishladi', Icon: Radar,    color: '#7C3AED' };
  if (prefix === 'auth')   return { label: 'Tizimga kirish', Icon: Lock,     color: '#00FF88' };
  return { label: action, Icon: Activity, color: '#7D8CA1' };
}

function getActionColor(action: string): string {
  const prefix = action.split('.')[0];
  const map: Record<string, string> = {
    threat: '#FF3B5C', asset: '#00D4FF', pattern: '#FFB020', scan: '#7C3AED', auth: '#00FF88',
  };
  return map[prefix] || '#7D8CA1';
}

/* ─── Filter categories ─── */
const filterButtons = [
  { key: 'all',     label: 'Hammasi',  match: () => true },
  { key: 'threat',  label: 'Tahdid',   match: (a: string) => a.includes('threat') },
  { key: 'asset',   label: 'Aktivlar', match: (a: string) => a.includes('asset') },
  { key: 'pattern', label: 'Shablon',  match: (a: string) => a.includes('pattern') },
  { key: 'scan',    label: 'Skaner',   match: (a: string) => a.includes('scan') },
  { key: 'auth',    label: 'Auth',     match: (a: string) => a.includes('auth') },
] as const;

const filterColors: Record<string, string> = {
  all: '#7D8CA1', threat: '#FF3B5C', asset: '#00D4FF', pattern: '#FFB020', scan: '#7C3AED', auth: '#00FF88',
};

/* ─── Avatar helper ─── */
function ActorAvatar({ userId, size = 28 }: { userId: string | null; size?: number }) {
  const label = userId ? userId.slice(0, 2).toUpperCase() : 'SY';
  const bg = userId ? '#21262D' : '#161B22';
  return (
    <div
      className="rounded-full flex items-center justify-center text-[10px] font-bold text-[#7D8CA1] shrink-0"
      style={{ width: size, height: size, backgroundColor: bg }}
    >
      {label}
    </div>
  );
}

/* ─── Main Page ─── */
export default function AuditPage() {
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'timeline' | 'table'>('timeline');
  const [activeFilter, setActiveFilter] = useState('all');
  const [search, setSearch] = useState('');

  const { data, isLoading } = useAuditLog({ page, page_size: 50 });

  const items: AuditEntry[] = data?.items || [];
  const totalCount = data?.total || 0;
  const totalPages = data?.total_pages || 1;

  /* Filter counts */
  const filterCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const fb of filterButtons) {
      counts[fb.key] = fb.key === 'all' ? items.length : items.filter((e) => fb.match(e.action)).length;
    }
    return counts;
  }, [items]);

  /* Active actors */
  const actorStats = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of items) {
      const actor = e.user_id || 'system';
      map[actor] = (map[actor] || 0) + 1;
    }
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [items]);

  const maxActorCount = actorStats.length > 0 ? actorStats[0][1] : 1;

  /* Filtered + searched entries */
  const filtered = useMemo(() => {
    const fb = filterButtons.find((f) => f.key === activeFilter) || filterButtons[0];
    let list = items.filter((e) => fb.match(e.action));
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (e) =>
          (e.user_id || 'system').toLowerCase().includes(q) ||
          (e.entity_type || '').toLowerCase().includes(q) ||
          (e.entity_id || '').toLowerCase().includes(q) ||
          e.action.toLowerCase().includes(q),
      );
    }
    return list;
  }, [items, activeFilter, search]);

  /* CSV export */
  const exportCSV = () => {
    const header = 'id,user_id,action,entity_type,entity_id,ip_address,created_at\n';
    const rows = items
      .map((e) =>
        [e.id, e.user_id || '', e.action, e.entity_type || '', e.entity_id || '', e.ip_address || '', e.created_at].join(','),
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'audit_log.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <Header
        title="Audit Log"
        subtitle={`${totalCount} yozuv · so'nggi 24 soat · structured + searchable`}
        headerRight={
          <div className="flex items-center gap-2">
            {/* View toggle */}
            <div className="flex items-center bg-[#161B22] border border-[#21262D] rounded-lg overflow-hidden">
              <button
                onClick={() => setView('timeline')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                  view === 'timeline' ? 'bg-[#21262D] text-[#E6EDF3]' : 'text-[#484F58] hover:text-[#7D8CA1]'
                }`}
              >
                <Clock size={13} />
                Timeline
              </button>
              <button
                onClick={() => setView('table')}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
                  view === 'table' ? 'bg-[#21262D] text-[#E6EDF3]' : 'text-[#484F58] hover:text-[#7D8CA1]'
                }`}
              >
                <Table2 size={13} />
                Jadval
              </button>
            </div>
            <button
              onClick={exportCSV}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#00D4FF]/10 border border-[#00D4FF]/30 text-[#00D4FF] hover:bg-[#00D4FF]/20 transition-colors"
            >
              <Download size={13} />
              Eksport CSV
            </button>
          </div>
        }
      />

      <div className="p-6 space-y-6">
        {/* Stats Section: 4+8 grid */}
        <div className="grid grid-cols-12 gap-4">
          {/* Left — Active actors */}
          <div className="col-span-4 bg-[#0D1117] border border-[#21262D] rounded-xl p-4">
            <h3 className="text-xs font-semibold text-[#7D8CA1] mb-4">Eng faol aktyorlar</h3>
            {actorStats.length === 0 ? (
              <p className="text-xs text-[#484F58]">Ma'lumot yo'q</p>
            ) : (
              <div className="space-y-3">
                {actorStats.map(([actor, count]) => (
                  <div key={actor} className="flex items-center gap-3">
                    <ActorAvatar userId={actor === 'system' ? null : actor} size={28} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs text-[#E6EDF3] font-mono truncate">
                          {actor === 'system' ? 'system' : actor.slice(0, 12)}
                        </span>
                        <span className="text-[10px] text-[#484F58] font-mono">{count}</span>
                      </div>
                      <div className="w-full h-1.5 bg-[#21262D] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#00D4FF]"
                          style={{ width: `${(count / maxActorCount) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right — Action types */}
          <div className="col-span-8 bg-[#0D1117] border border-[#21262D] rounded-xl p-4">
            <h3 className="text-xs font-semibold text-[#7D8CA1] mb-4">Harakat turlari</h3>
            <div className="grid grid-cols-3 gap-2">
              {filterButtons.map((fb) => {
                const color = filterColors[fb.key];
                const isActive = activeFilter === fb.key;
                return (
                  <button
                    key={fb.key}
                    onClick={() => setActiveFilter(fb.key)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border text-left transition-colors ${
                      isActive
                        ? 'border-opacity-50 bg-opacity-15'
                        : 'border-[#21262D] hover:border-[#30363D] bg-[#161B22]'
                    }`}
                    style={
                      isActive
                        ? { borderColor: color + '50', backgroundColor: color + '10' }
                        : undefined
                    }
                  >
                    <span className="text-xs font-medium" style={{ color: isActive ? color : '#7D8CA1' }}>
                      {fb.label}
                    </span>
                    <span
                      className="text-sm font-bold font-mono"
                      style={{ color: isActive ? color : '#484F58' }}
                    >
                      {filterCounts[fb.key] ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#484F58]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Aktyor yoki obyekt bo'yicha qidirish..."
            className="w-full bg-[#0D1117] border border-[#21262D] rounded-lg pl-9 pr-4 py-2.5 text-sm text-[#E6EDF3] placeholder-[#484F58] focus:outline-none focus:border-[#00D4FF]/50"
          />
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-14 bg-[#0D1117] border border-[#21262D] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-12 text-center">
            <User size={36} className="text-[#484F58] mx-auto mb-3" />
            <p className="text-sm text-[#7D8CA1]">Audit yozuvlari topilmadi</p>
          </div>
        ) : view === 'timeline' ? (
          <TimelineView entries={filtered} />
        ) : (
          <TableView entries={filtered} />
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-end gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-2 rounded-lg bg-[#0D1117] border border-[#21262D] disabled:opacity-30 hover:bg-[#161B22] text-[#7D8CA1]"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs text-[#7D8CA1] font-mono">{page} / {totalPages}</span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= totalPages}
              className="p-2 rounded-lg bg-[#0D1117] border border-[#21262D] disabled:opacity-30 hover:bg-[#161B22] text-[#7D8CA1]"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Timeline View ─── */
function TimelineView({ entries }: { entries: AuditEntry[] }) {
  return (
    <div className="relative">
      {/* Vertical line */}
      <div className="absolute left-[15px] top-0 bottom-0 w-px bg-[#21262D]" />

      <div className="space-y-1">
        {entries.map((entry) => {
          const cfg = getActionCfg(entry.action);
          const { Icon } = cfg;
          const color = getActionColor(entry.action);

          return (
            <div key={entry.id} className="relative flex items-start gap-4 pl-10 py-3 hover:bg-[#161B22]/30 rounded-lg transition-colors">
              {/* Dot */}
              <div
                className="absolute left-[11px] top-[18px] w-2 h-2 rounded-full ring-2 ring-[#0D1117]"
                style={{ backgroundColor: color }}
              />

              {/* Time */}
              <span className="text-[11px] text-[#484F58] font-mono w-32 shrink-0 pt-0.5">
                {formatDate(entry.created_at)}
              </span>

              {/* Action */}
              <div className="flex items-center gap-2 w-44 shrink-0">
                <div
                  className="w-6 h-6 rounded flex items-center justify-center"
                  style={{ backgroundColor: color + '15' }}
                >
                  <Icon size={12} style={{ color }} />
                </div>
                <span className="text-xs font-medium text-[#E6EDF3] truncate">{cfg.label}</span>
              </div>

              {/* Entity */}
              <span className="text-xs text-[#7D8CA1] font-mono w-40 truncate shrink-0">
                {entry.entity_type ? `${entry.entity_type}/${(entry.entity_id || '').slice(0, 8)}` : '\u2014'}
              </span>

              {/* Actor */}
              <div className="flex items-center gap-2 w-32 shrink-0">
                <ActorAvatar userId={entry.user_id} size={22} />
                <span className="text-xs text-[#7D8CA1] font-mono truncate">
                  {entry.user_id ? entry.user_id.slice(0, 10) : 'system'}
                </span>
              </div>

              {/* Details + IP */}
              <div className="flex-1 min-w-0 flex items-center gap-3">
                {entry.details && (
                  <span className="text-[11px] text-[#484F58] truncate">
                    {JSON.stringify(entry.details).slice(0, 60)}
                  </span>
                )}
                {entry.ip_address && (
                  <span className="text-[10px] text-[#484F58] font-mono bg-[#161B22] px-1.5 py-0.5 rounded shrink-0">
                    {entry.ip_address}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Table View ─── */
function TableView({ entries }: { entries: AuditEntry[] }) {
  return (
    <div className="bg-[#0D1117] border border-[#21262D] rounded-xl overflow-hidden overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[#21262D] text-[#7D8CA1] text-xs">
            <th className="text-left py-3 px-4 font-medium">Vaqt</th>
            <th className="text-left py-3 px-4 font-medium">Aktyor</th>
            <th className="text-left py-3 px-4 font-medium">Harakat</th>
            <th className="text-left py-3 px-4 font-medium">Obyekt</th>
            <th className="text-left py-3 px-4 font-medium">Tafsilot</th>
            <th className="text-left py-3 px-4 font-medium">IP</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const cfg = getActionCfg(entry.action);
            const color = getActionColor(entry.action);
            const { Icon } = cfg;

            return (
              <tr key={entry.id} className="border-b border-[#21262D] hover:bg-[#161B22] transition-colors">
                <td className="py-3 px-4 text-xs text-[#484F58] font-mono whitespace-nowrap">
                  {formatDate(entry.created_at)}
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <ActorAvatar userId={entry.user_id} size={22} />
                    <span className="text-xs text-[#E6EDF3] font-mono">
                      {entry.user_id ? entry.user_id.slice(0, 10) : 'system'}
                    </span>
                  </div>
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-5 h-5 rounded flex items-center justify-center"
                      style={{ backgroundColor: color + '15' }}
                    >
                      <Icon size={11} style={{ color }} />
                    </div>
                    <span className="text-xs font-medium" style={{ color }}>
                      {cfg.label}
                    </span>
                  </div>
                </td>
                <td className="py-3 px-4 text-xs text-[#7D8CA1] font-mono">
                  {entry.entity_type ? `${entry.entity_type}/${(entry.entity_id || '').slice(0, 8)}` : '\u2014'}
                </td>
                <td className="py-3 px-4 text-xs text-[#484F58] max-w-[200px] truncate">
                  {entry.details ? JSON.stringify(entry.details).slice(0, 50) : '\u2014'}
                </td>
                <td className="py-3 px-4 text-xs text-[#484F58] font-mono">
                  {entry.ip_address || '\u2014'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
