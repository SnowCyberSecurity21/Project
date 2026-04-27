import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '@/components/layout/Header';
import RiskBadge from '@/components/common/RiskBadge';
import { classifyRisk, RISK_TIERS } from '@/lib/risk';
import { useThreatList } from '@/hooks/useThreats';
import { useUpdateThreat } from '@/hooks/useThreats';
import { relativeDate } from '@/lib/utils';
import {
  Search,
  Filter,
  LayoutGrid,
  Table2,
  ShieldBan,
  Eye,
  Ban,
  Loader2,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import type { ThreatFilters as TF } from '@/api/threats';
import type { Threat } from '@/types';

// --- Status mapping ---
const STATUS_MAP: Record<string, { label: string; color: string }> = {
  new: { label: 'Ochiq', color: '#FF3B5C' },
  confirmed: { label: 'Bloklangan', color: '#00FF88' },
  actioned: { label: 'Bloklangan', color: '#00FF88' },
  reviewing: { label: "Ko'rilmoqda", color: '#FFB020' },
  false_positive: { label: "Noto'g'ri", color: '#484F58' },
};

function getStatusInfo(status: string) {
  return STATUS_MAP[status] ?? { label: status, color: '#484F58' };
}

// --- Type color mapping ---
function getTypeColor(label: string): string {
  const l = label.toLowerCase();
  if (l.includes('phishing')) return '#FF3B5C';
  if (l.includes('sms')) return '#FFB020';
  if (l.includes('url')) return '#7C3AED';
  return '#00D4FF';
}

// --- Source-based type filters ---
const TYPE_FILTERS = [
  { key: '', label: 'Barcha tur' },
  { key: 'SCANNER_PHISHING', label: 'Phishing' },
  { key: 'SCANNER_DOMAIN', label: 'Domen/Typosquat' },
  { key: 'AUTO_SMS', label: 'SMS xabarlar' },
  { key: 'AUTO_TELEGRAM', label: 'Telegram' },
  { key: 'SCANNER_APP_STORE', label: 'App Store' },
];

const STATUS_FILTERS = [
  { key: '', label: 'Hammasi' },
  { key: 'new', label: 'Ochiq' },
  { key: 'reviewing', label: "Ko'rilmoqda" },
  { key: 'actioned', label: 'Bloklangan' },
];

type ViewMode = 'table' | 'board';

export default function ThreatsPage() {
  const [filters, setFilters] = useState<TF>({
    page: 1,
    page_size: 20,
    sort_by: 'received_at',
    sort_order: 'desc',
  });
  const [view, setView] = useState<ViewMode>('table');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [activeTier, setActiveTier] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [showFilters, setShowFilters] = useState(true);

  const { data, isLoading, error, refetch } = useThreatList(filters);
  const updateThreat = useUpdateThreat();
  const navigate = useNavigate();

  const items = data?.items ?? [];

  // Compute tier counts from current page items
  const tierCounts = useMemo(() => {
    const counts: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0, safe: 0 };
    items.forEach((t) => {
      const tier = classifyRisk(t.risk_score).tier;
      if (tier in counts) counts[tier]++;
    });
    return counts;
  }, [items]);

  // Filtered items (client-side tier + search overlay)
  const filteredItems = useMemo(() => {
    let result = items;
    if (activeTier) {
      result = result.filter((t) => classifyRisk(t.risk_score).tier === activeTier);
    }
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      result = result.filter(
        (t) =>
          (t.detected_url ?? '').toLowerCase().includes(q) ||
          (t.sender_name ?? '').toLowerCase().includes(q) ||
          (t.source_app ?? '').toLowerCase().includes(q) ||
          (t.source ?? '').toLowerCase().includes(q)
      );
    }
    return result;
  }, [items, activeTier, searchText]);

  const criticalCount = items.filter((t) => classifyRisk(t.risk_score).tier === 'critical').length;
  const highCount = items.filter((t) => classifyRisk(t.risk_score).tier === 'high').length;

  const setFilter = (key: string, value: unknown) => {
    setFilters((f) => ({ ...f, [key]: value, page: key === 'page' ? (value as number) : 1 }));
    setSelectedIds(new Set());
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredItems.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredItems.map((t) => t.id)));
    }
  };

  const handleBulkBlock = () => {
    selectedIds.forEach((id) => {
      updateThreat.mutate({ id, status: 'actioned' });
    });
    setSelectedIds(new Set());
  };

  // --- Subtitle ---
  const subtitle = data
    ? `${filteredItems.length} tahdid${criticalCount ? ` \u00b7 ${criticalCount} critical` : ''}${highCount ? ` \u00b7 ${highCount} high` : ''}`
    : undefined;

  // --- Header right ---
  const headerRight = (
    <div className="flex items-center gap-2">
      {/* View toggle */}
      <div className="flex rounded-lg border border-[#21262D] overflow-hidden">
        <button
          onClick={() => setView('table')}
          className={`px-3 py-1.5 text-xs flex items-center gap-1.5 transition-colors ${
            view === 'table' ? 'bg-[#161B22] text-[#E6EDF3]' : 'bg-[#0D1117] text-[#484F58] hover:text-[#7D8CA1]'
          }`}
        >
          <Table2 size={13} />
          Jadval
        </button>
        <button
          onClick={() => setView('board')}
          className={`px-3 py-1.5 text-xs flex items-center gap-1.5 transition-colors border-l border-[#21262D] ${
            view === 'board' ? 'bg-[#161B22] text-[#E6EDF3]' : 'bg-[#0D1117] text-[#484F58] hover:text-[#7D8CA1]'
          }`}
        >
          <LayoutGrid size={13} />
          Severity Board
        </button>
      </div>

      {/* Filter toggle */}
      <button
        onClick={() => setShowFilters((p) => !p)}
        className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-colors ${
          showFilters
            ? 'bg-[#161B22] border-[#30363D] text-[#E6EDF3]'
            : 'bg-[#0D1117] border-[#21262D] text-[#484F58] hover:text-[#7D8CA1]'
        }`}
      >
        <Filter size={13} />
        Filter
      </button>

      {/* Bulk block */}
      {selectedIds.size > 0 && (
        <button
          onClick={handleBulkBlock}
          className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors bg-[#FF3B5C]/15 border border-[#FF3B5C]/40 text-[#FF3B5C] hover:bg-[#FF3B5C]/25"
        >
          <ShieldBan size={13} />
          Bulk bloklash ({selectedIds.size})
        </button>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#010409]">
      <Header title="Tahdidlar" subtitle={subtitle} headerRight={headerRight} />

      <div className="p-6 space-y-4">
        {/* Risk telemetry strip */}
        <div className="grid grid-cols-5 gap-2">
          {RISK_TIERS.map((tier) => {
            const isActive = activeTier === tier.tier;
            return (
              <button
                key={tier.tier}
                onClick={() => setActiveTier(isActive ? null : tier.tier)}
                className="relative overflow-hidden rounded-lg border transition-all text-left px-3.5 py-2.5"
                style={{
                  borderColor: isActive ? tier.color : '#21262D',
                  background: isActive
                    ? `linear-gradient(135deg, ${tier.color}18, ${tier.color}08)`
                    : '#0D1117',
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-wide" style={{ color: tier.color }}>
                    {tier.label.toUpperCase()}
                  </span>
                  <span className="text-lg font-bold font-mono" style={{ color: tier.color }}>
                    {tierCounts[tier.tier] ?? 0}
                  </span>
                </div>
                <span className="text-[10px] text-[#484F58] font-mono">{tier.range}</span>
              </button>
            );
          })}
        </div>

        {/* Filter bar */}
        {showFilters && (
          <div className="space-y-3 bg-[#0D1117] border border-[#21262D] rounded-lg p-4">
            {/* Search */}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#484F58]" />
              <input
                type="text"
                placeholder="Domen yoki brend qidirish..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="w-full bg-[#010409] border border-[#21262D] rounded-lg pl-9 pr-3 py-2 text-sm text-[#E6EDF3] placeholder-[#484F58] focus:outline-none focus:border-[#388BFD] transition-colors"
              />
              {searchText && (
                <button
                  onClick={() => setSearchText('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#484F58] hover:text-[#7D8CA1]"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {/* Type filters */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-[#484F58] uppercase tracking-wider mr-1">Tur:</span>
                {TYPE_FILTERS.map((tf) => (
                  <button
                    key={tf.key}
                    onClick={() => setFilter('source', tf.key || undefined)}
                    className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                      (filters.source ?? '') === tf.key
                        ? 'bg-[#161B22] text-[#E6EDF3] border border-[#30363D]'
                        : 'text-[#7D8CA1] hover:text-[#E6EDF3] border border-transparent'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>

              {/* Status filters */}
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-[#484F58] uppercase tracking-wider mr-1">Holat:</span>
                {STATUS_FILTERS.map((sf) => (
                  <button
                    key={sf.key}
                    onClick={() => setFilter('status', sf.key || undefined)}
                    className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                      (filters.status ?? '') === sf.key
                        ? 'bg-[#161B22] text-[#E6EDF3] border border-[#30363D]'
                        : 'text-[#7D8CA1] hover:text-[#E6EDF3] border border-transparent'
                    }`}
                  >
                    {sf.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Loading */}
        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={24} className="animate-spin text-[#484F58]" />
            <span className="ml-3 text-sm text-[#484F58]">Yuklanmoqda...</span>
          </div>
        )}

        {/* Error */}
        {error && !isLoading && (
          <div className="text-center py-16">
            <p className="text-[#FF3B5C] text-sm mb-3">Xatolik yuz berdi</p>
            <button
              onClick={() => refetch()}
              className="px-4 py-2 rounded-lg bg-[#161B22] border border-[#21262D] text-xs text-[#7D8CA1] hover:text-[#E6EDF3] transition-colors"
            >
              Qayta urinish
            </button>
          </div>
        )}

        {/* No data — only in table view; board view renders its own empty columns */}
        {!isLoading && !error && filteredItems.length === 0 && view === 'table' && (
          <div className="text-center py-16 text-[#484F58] text-sm">Tahdidlar topilmadi</div>
        )}

        {/* Bulk action bar */}
        {selectedIds.size > 0 && view === 'table' && (
          <div className="flex items-center gap-3 bg-[#161B22] border border-[#21262D] rounded-lg px-4 py-2.5">
            <span className="text-xs text-[#7D8CA1]">{selectedIds.size} ta tanlangan</span>
            <button
              onClick={handleBulkBlock}
              className="ml-auto px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 bg-[#FF3B5C]/15 border border-[#FF3B5C]/40 text-[#FF3B5C] hover:bg-[#FF3B5C]/25 transition-colors"
            >
              <Ban size={12} />
              Bloklash
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="px-3 py-1.5 rounded-md text-xs text-[#484F58] hover:text-[#7D8CA1] transition-colors"
            >
              Bekor qilish
            </button>
          </div>
        )}

        {/* Table View */}
        {!isLoading && !error && filteredItems.length > 0 && view === 'table' && (
          <>
            <div className="bg-[#0D1117] border border-[#21262D] rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#21262D] text-[#484F58] text-[11px] uppercase tracking-wider">
                      <th className="py-3 px-4 w-10">
                        <input
                          type="checkbox"
                          checked={selectedIds.size === filteredItems.length && filteredItems.length > 0}
                          onChange={toggleSelectAll}
                          className="rounded border-[#21262D] bg-[#010409] accent-[#388BFD]"
                        />
                      </th>
                      <th className="text-left py-3 px-3 font-medium">Risk</th>
                      <th className="text-left py-3 px-3 font-medium">Maqsad</th>
                      <th className="text-left py-3 px-3 font-medium">Brend</th>
                      <th className="text-left py-3 px-3 font-medium">Tur</th>
                      <th className="text-left py-3 px-3 font-medium">Skaner</th>
                      <th className="text-left py-3 px-3 font-medium">Holat</th>
                      <th className="text-left py-3 px-3 font-medium">Vaqt</th>
                      <th className="text-left py-3 px-3 font-medium w-20">Amallar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((t) => {
                      const statusInfo = getStatusInfo(t.status);
                      const typeColor = getTypeColor(t.label);
                      const tagCount = (t.auto_tags ?? []).length;
                      const target = t.detected_url || t.sender_name || '\u2014';

                      return (
                        <tr
                          key={t.id}
                          className="border-b border-[#21262D]/60 hover:bg-[#161B22] transition-colors group"
                        >
                          <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={selectedIds.has(t.id)}
                              onChange={() => toggleSelect(t.id)}
                              className="rounded border-[#21262D] bg-[#010409] accent-[#388BFD]"
                            />
                          </td>
                          <td className="py-3 px-3">
                            <RiskBadge score={t.risk_score} size="sm" />
                          </td>
                          <td className="py-3 px-3 max-w-[220px]">
                            <div
                              className="text-[#E6EDF3] text-xs font-mono truncate cursor-pointer hover:text-[#388BFD] transition-colors"
                              title={target}
                              onClick={() => navigate(`/threats/${t.id}`)}
                            >
                              {target.length > 36 ? target.slice(0, 36) + '...' : target}
                            </div>
                            {tagCount > 0 && (
                              <div className="text-[10px] text-[#484F58] mt-0.5">{tagCount} tag</div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-xs text-[#7D8CA1]">{t.source_app || t.source}</td>
                          <td className="py-3 px-3">
                            <span
                              className="inline-block px-2 py-0.5 rounded text-[10px] font-medium"
                              style={{
                                color: typeColor,
                                background: `${typeColor}18`,
                                border: `1px solid ${typeColor}35`,
                              }}
                            >
                              {t.label}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <span className="text-xs font-mono text-[#484F58]">{t.source}</span>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className="inline-block px-2 py-0.5 rounded text-[10px] font-medium"
                              style={{
                                color: statusInfo.color,
                                background: `${statusInfo.color}15`,
                                border: `1px solid ${statusInfo.color}30`,
                              }}
                            >
                              {statusInfo.label}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-xs text-[#484F58] whitespace-nowrap">
                            {relativeDate(t.received_at)}
                          </td>
                          <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={() =>
                                  updateThreat.mutate({ id: t.id, status: 'actioned' })
                                }
                                className="p-1.5 rounded-md hover:bg-[#FF3B5C]/15 text-[#484F58] hover:text-[#FF3B5C] transition-colors"
                                title="Bloklash"
                              >
                                <Ban size={13} />
                              </button>
                              <button
                                onClick={() => navigate(`/threats/${t.id}`)}
                                className="p-1.5 rounded-md hover:bg-[#388BFD]/15 text-[#484F58] hover:text-[#388BFD] transition-colors"
                                title="Batafsil"
                              >
                                <Eye size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Pagination */}
            {data && (
              <div className="flex items-center justify-between text-sm text-[#7D8CA1]">
                <span className="text-xs">
                  {(data.page - 1) * data.page_size + 1}&ndash;
                  {Math.min(data.page * data.page_size, data.total)} / {data.total}
                </span>
                <div className="flex gap-2">
                  <button
                    onClick={() => setFilter('page', data.page - 1)}
                    disabled={data.page <= 1}
                    className="p-2 rounded-lg bg-[#0D1117] border border-[#21262D] disabled:opacity-30 hover:bg-[#161B22] transition-colors"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    onClick={() => setFilter('page', data.page + 1)}
                    disabled={data.page >= data.total_pages}
                    className="p-2 rounded-lg bg-[#0D1117] border border-[#21262D] disabled:opacity-30 hover:bg-[#161B22] transition-colors"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Board View */}
        {!isLoading && !error && view === 'board' && (
          <SeverityBoard items={filteredItems} navigate={navigate} />
        )}
      </div>
    </div>
  );
}

// --- Severity Board Component ---
function SeverityBoard({
  items,
  navigate,
}: {
  items: Threat[];
  navigate: ReturnType<typeof useNavigate>;
}) {
  const grouped = useMemo(() => {
    const buckets: Record<string, Threat[]> = {};
    RISK_TIERS.forEach((t) => (buckets[t.tier] = []));
    items.forEach((threat) => {
      const tier = classifyRisk(threat.risk_score).tier;
      if (buckets[tier]) buckets[tier].push(threat);
    });
    return buckets;
  }, [items]);

  return (
    <div className="grid grid-cols-5 gap-3 items-start">
      {RISK_TIERS.map((tier) => {
        const threats = grouped[tier.tier] ?? [];
        return (
          <div key={tier.tier} className="space-y-2">
            {/* Column header */}
            <div
              className="rounded-lg px-3 py-2 border flex items-center justify-between"
              style={{
                borderColor: `${tier.color}40`,
                background: `${tier.color}0A`,
              }}
            >
              <span className="text-[11px] font-semibold tracking-wide" style={{ color: tier.color }}>
                {tier.label.toUpperCase()}
              </span>
              <span
                className="text-[10px] font-mono rounded-full px-1.5 py-0.5"
                style={{ color: tier.color, background: `${tier.color}20` }}
              >
                {threats.length}
              </span>
            </div>

            {/* Cards */}
            {threats.map((t) => {
              const typeColor = getTypeColor(t.label);
              return (
                <div
                  key={t.id}
                  onClick={() => navigate(`/threats/${t.id}`)}
                  className="bg-[#0D1117] border border-[#21262D] rounded-lg p-3 space-y-2 cursor-pointer hover:border-[#30363D] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold font-mono" style={{ color: tier.color }}>
                      {t.risk_score}
                    </span>
                    <span className="text-[10px] text-[#484F58]">{relativeDate(t.received_at)}</span>
                  </div>
                  <div className="text-xs text-[#E6EDF3] font-mono truncate" title={t.detected_url || t.sender_name || ''}>
                    {t.detected_url || t.sender_name || '\u2014'}
                  </div>
                  <div className="flex items-center justify-between">
                    <span
                      className="inline-block px-1.5 py-0.5 rounded text-[9px] font-medium"
                      style={{
                        color: typeColor,
                        background: `${typeColor}18`,
                        border: `1px solid ${typeColor}35`,
                      }}
                    >
                      {t.label}
                    </span>
                    <span className="text-[10px] text-[#484F58] truncate max-w-[60px]">
                      {t.source_app || t.source}
                    </span>
                  </div>
                </div>
              );
            })}

            {threats.length === 0 && (
              <div className="text-center py-8 text-[10px] text-[#21262D]">Bo'sh</div>
            )}
          </div>
        );
      })}
    </div>
  );
}
