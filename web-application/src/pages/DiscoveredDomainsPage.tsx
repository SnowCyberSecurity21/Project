import { useState, useMemo } from 'react';
import Header from '@/components/layout/Header';
import RiskBadge from '@/components/common/RiskBadge';
import RiskScale from '@/components/common/RiskScale';
import { classifyRisk, RISK_TIERS } from '@/lib/risk';
import { relativeDate } from '@/lib/utils';
import { useDiscoveredDomains, useUpdateDiscoveredDomain } from '@/hooks/useScanners';
import {
  Globe,
  Shield,
  ShieldCheck,
  Wifi,
  Search,
  ExternalLink,
  RefreshCw,
  Plus,
  Copy,
  Check,
  RotateCw,
  MapPin,
  Building2,
  Lock,
  ShieldX,
  Eye,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  live: { label: 'Faol', color: '#FF3B5C', bg: 'rgba(255,59,92,0.15)' },
  down: { label: "O'chiq", color: '#7D8CA1', bg: 'rgba(125,140,161,0.15)' },
  blocked: { label: 'Bloklangan', color: '#00FF88', bg: 'rgba(0,255,136,0.15)' },
  whitelisted: { label: "Oq ro'yxat", color: '#00D4FF', bg: 'rgba(0,212,255,0.15)' },
};

const SOURCE_LABELS: Record<string, string> = {
  typosquat: 'Typosquat',
  homoglyph: 'Homoglyph',
  ct_log: 'CT Log',
  urlhaus: 'URLhaus',
  manual: "Qo'lda",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function StatusDot({ status }: { status: string }) {
  const c = STATUS_CONFIG[status]?.color ?? '#484F58';
  return (
    <span className="relative flex h-2 w-2">
      <span className="absolute inline-flex h-full w-full rounded-full opacity-40 animate-ping" style={{ backgroundColor: c }} />
      <span className="relative inline-flex h-2 w-2 rounded-full" style={{ backgroundColor: c }} />
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="p-1 rounded hover:bg-[#21262D] text-[#7D8CA1] hover:text-[#E6EDF3] transition-colors"
    >
      {copied ? <Check size={12} className="text-[#00FF88]" /> : <Copy size={12} />}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function DiscoveredDomainsPage() {
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data, isLoading } = useDiscoveredDomains({
    status: statusFilter,
    search: searchQuery || undefined,
    limit: 100,
  });
  const updateDomain = useUpdateDiscoveredDomain();

  // Derived -------------------------------------------------------------------

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  const statusCounts = useMemo(() => {
    const acc: Record<string, number> = {};
    for (const d of items) acc[d.status] = (acc[d.status] || 0) + 1;
    return acc;
  }, [items]);

  const dnsResolvedCount = useMemo(() => items.filter((d) => d.dns_resolved).length, [items]);

  const riskCounts = useMemo(() => {
    const acc: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0, safe: 0 };
    for (const d of items) {
      const tier = classifyRisk(d.risk_score).tier;
      if (tier !== 'unknown') acc[tier] = (acc[tier] || 0) + 1;
    }
    return acc;
  }, [items]);

  const selectedDomain = useMemo(() => items.find((d) => d.id === selectedId) ?? null, [items, selectedId]);

  const neighbors = useMemo(() => {
    if (!selectedDomain) return [];
    return items
      .filter((d) => d.id !== selectedDomain.id && d.matched_brand === selectedDomain.matched_brand)
      .slice(0, 5);
  }, [items, selectedDomain]);

  // Actions -------------------------------------------------------------------

  const handleBlock = (id: string) => {
    if (confirm('Bu domenni bloklangan deb belgilamoqchimisiz?')) {
      updateDomain.mutate({ id, body: { status: 'blocked' } });
    }
  };

  const handleWhitelist = (id: string) => {
    if (confirm("Bu domenni oq ro'yxatga qo'shmoqchimisiz?")) {
      updateDomain.mutate({ id, body: { status: 'whitelisted' } });
    }
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="min-h-screen">
      {/* Header */}
      <Header
        title="Aniqlangan domenlar"
        subtitle="Real-vaqtda fishing va typosquat domenlarini kuzatish"
        headerRight={
          <div className="flex items-center gap-2">
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#21262D] bg-[#161B22] text-[#7D8CA1] hover:text-[#E6EDF3] text-xs font-medium transition-colors">
              <RefreshCw size={13} />
              Yangilash
            </button>
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-medium transition-colors">
              <Plus size={13} />
              Domen qo'shish
            </button>
          </div>
        }
      />

      <div className="p-6 space-y-5">
        {/* ================================================================= */}
        {/* Stats Row                                                         */}
        {/* ================================================================= */}
        <div className="grid grid-cols-12 gap-3">
          {/* Stat cards */}
          {([
            { label: 'Jami domenlar', value: total, color: '#E6EDF3', Icon: Globe },
            { label: 'Faol DNS', value: dnsResolvedCount, color: '#FF6B35', Icon: Wifi },
            { label: 'Bloklangan', value: statusCounts['blocked'] ?? 0, color: '#00FF88', Icon: ShieldCheck },
            { label: "Oq ro'yxat", value: statusCounts['whitelisted'] ?? 0, color: '#00D4FF', Icon: Shield },
          ] as const).map((s) => (
            <div key={s.label} className="col-span-2 bg-[#0D1117] border border-[#21262D] rounded-xl p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${s.color}15` }}>
                <s.Icon size={16} style={{ color: s.color }} />
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-[#484F58] mb-0.5">{s.label}</div>
                <div className="text-xl font-bold font-mono" style={{ color: s.color }}>{s.value}</div>
              </div>
            </div>
          ))}

          {/* Risk distribution bar */}
          <div className="col-span-4 bg-[#0D1117] border border-[#21262D] rounded-xl p-4">
            <div className="text-[10px] uppercase tracking-wider text-[#484F58] mb-2">Risk tarqalishi</div>
            <div className="flex h-5 rounded-md overflow-hidden gap-px">
              {RISK_TIERS.map((t) => {
                const count = riskCounts[t.tier] || 0;
                const pct = total > 0 ? Math.max(count > 0 ? 4 : 0, (count / total) * 100) : 0;
                return (
                  <div
                    key={t.tier}
                    className="relative group transition-all"
                    style={{ width: `${pct}%`, backgroundColor: t.color, minWidth: count > 0 ? 18 : 0 }}
                  >
                    <div className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-black/70 opacity-0 group-hover:opacity-100 transition-opacity">
                      {count}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex items-center gap-3 mt-2">
              {RISK_TIERS.map((t) => (
                <div key={t.tier} className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: t.color }} />
                  <span className="text-[10px] text-[#484F58]">{t.label}</span>
                  <span className="text-[10px] font-mono font-bold" style={{ color: t.color }}>{riskCounts[t.tier] || 0}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ================================================================= */}
        {/* Globe + Side Rail                                                 */}
        {/* ================================================================= */}
        <div className="grid grid-cols-12 gap-4">
          {/* Globe placeholder */}
          <div className="col-span-8 bg-[#0D1117] border border-[#21262D] rounded-xl overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-4 pt-3 pb-2">
              <div className="flex items-center gap-2">
                <Globe size={14} className="text-[#7C3AED]" />
                <span className="text-xs font-semibold tracking-widest text-[#484F58] uppercase">Global Threat Map</span>
              </div>
              <div className="flex items-center gap-1.5">
                {['#7C3AED', '#00D4FF', '#FF3B5C'].map((c) => (
                  <button key={c} className="w-4 h-4 rounded-full border-2 border-[#21262D]" style={{ backgroundColor: c }} />
                ))}
                <button className="ml-2 p-1 rounded-md border border-[#21262D] text-[#484F58] hover:text-[#7C3AED] transition-colors">
                  <RotateCw size={12} />
                </button>
              </div>
            </div>

            {/* Simulated globe area */}
            <div className="flex-1 min-h-[280px] relative mx-4 mb-3 rounded-lg overflow-hidden" style={{
              background: 'radial-gradient(ellipse at 50% 50%, #161B22 0%, #0D1117 70%, #080B0F 100%)',
            }}>
              {/* Crosshair grid lines */}
              <div className="absolute inset-0 opacity-[0.04]" style={{
                backgroundImage: 'linear-gradient(#E6EDF3 1px, transparent 1px), linear-gradient(90deg, #E6EDF3 1px, transparent 1px)',
                backgroundSize: '40px 40px',
              }} />
              {/* Glow orb */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full" style={{
                background: 'radial-gradient(circle, rgba(124,58,237,0.15) 0%, transparent 70%)',
              }} />
              {/* Fake dots representing selected + threats */}
              {selectedDomain && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                  <span className="block w-3 h-3 rounded-full bg-[#FF3B5C] animate-ping opacity-40" />
                  <span className="absolute inset-0 block w-3 h-3 rounded-full bg-[#FF3B5C]" />
                </div>
              )}
              {items.slice(0, 12).map((d, i) => {
                const angle = (i / 12) * Math.PI * 2;
                const r = 60 + (i % 3) * 30;
                const x = 50 + (Math.cos(angle) * r) / 3;
                const y = 50 + (Math.sin(angle) * r) / 3;
                const isSelected = d.id === selectedId;
                const riskColor = classifyRisk(d.risk_score).color;
                return (
                  <button
                    key={d.id}
                    onClick={() => setSelectedId(d.id)}
                    className="absolute w-2 h-2 rounded-full transition-all hover:scale-150"
                    style={{ left: `${x}%`, top: `${y}%`, backgroundColor: isSelected ? '#fff' : riskColor, boxShadow: isSelected ? `0 0 12px ${riskColor}` : 'none' }}
                  />
                );
              })}
              {/* Legend */}
              <div className="absolute bottom-3 left-3 flex gap-3">
                {RISK_TIERS.slice(0, 3).map((t) => (
                  <div key={t.tier} className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: t.color }} />
                    <span className="text-[9px] text-[#484F58]">{t.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Bottom strip */}
            <div className="flex items-center justify-between px-4 py-2 border-t border-[#21262D] text-[10px] font-mono text-[#484F58]">
              <span>FPS 60</span>
              <span>NODES {items.length}</span>
              <span>ARCS {items.filter((d) => d.dns_resolved).length}</span>
            </div>
          </div>

          {/* Side rail */}
          <div className="col-span-4 space-y-3">
            {selectedDomain ? (
              <>
                {/* Selected domain card */}
                <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-4 space-y-4">
                  {/* Top: status dot + badge */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <StatusDot status={selectedDomain.status} />
                      <span className="text-xs font-medium" style={{ color: STATUS_CONFIG[selectedDomain.status]?.color }}>
                        {STATUS_CONFIG[selectedDomain.status]?.label}
                      </span>
                    </div>
                    <RiskBadge score={selectedDomain.risk_score} size="sm" />
                  </div>

                  {/* Domain name */}
                  <div>
                    <div className="text-lg font-bold font-mono text-[#E6EDF3] break-all leading-tight">{selectedDomain.domain}</div>
                    <div className="text-xs text-[#484F58] mt-1">
                      {selectedDomain.matched_brand && <span className="text-[#7C3AED]">{selectedDomain.matched_brand}</span>}
                      {selectedDomain.matched_brand && selectedDomain.source && <span className="mx-1.5 text-[#21262D]">|</span>}
                      {SOURCE_LABELS[selectedDomain.source] ?? selectedDomain.source}
                    </div>
                  </div>

                  {/* IP box */}
                  {selectedDomain.ip_address && (
                    <div className="flex items-center justify-between bg-[#161B22] rounded-lg px-3 py-2 border border-[#21262D]">
                      <span className="font-mono text-sm text-[#FF6B35]">{selectedDomain.ip_address}</span>
                      <CopyButton text={selectedDomain.ip_address} />
                    </div>
                  )}

                  {/* Geo + registrar grid */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-[#161B22] rounded-lg px-3 py-2 border border-[#21262D]">
                      <div className="flex items-center gap-1 text-[10px] text-[#484F58] mb-0.5">
                        <MapPin size={10} /> Geo
                      </div>
                      <div className="text-xs text-[#E6EDF3] font-mono">--</div>
                    </div>
                    <div className="bg-[#161B22] rounded-lg px-3 py-2 border border-[#21262D]">
                      <div className="flex items-center gap-1 text-[10px] text-[#484F58] mb-0.5">
                        <Building2 size={10} /> Registrar
                      </div>
                      <div className="text-xs text-[#E6EDF3] font-mono">--</div>
                    </div>
                  </div>

                  {/* SSL */}
                  {selectedDomain.ssl_issuer && (
                    <div className="flex items-center gap-2 text-xs text-[#484F58]">
                      <Lock size={11} />
                      <span className="truncate">{selectedDomain.ssl_issuer}</span>
                    </div>
                  )}

                  {/* Risk scale */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] uppercase tracking-wider text-[#484F58]">Risk ball</span>
                      <span className="text-xs font-mono font-bold" style={{ color: classifyRisk(selectedDomain.risk_score).color }}>
                        {selectedDomain.risk_score ?? '--'}
                      </span>
                    </div>
                    <RiskScale value={selectedDomain.risk_score} />
                  </div>

                  {/* Brand similarity */}
                  {selectedDomain.similarity_score != null && (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] uppercase tracking-wider text-[#484F58]">Brend o'xshashligi</span>
                        <span className="text-xs font-mono font-bold text-[#E6EDF3]">{(selectedDomain.similarity_score * 100).toFixed(0)}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#161B22] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${selectedDomain.similarity_score * 100}%`,
                            background: selectedDomain.similarity_score >= 0.8 ? '#FF3B5C' : selectedDomain.similarity_score >= 0.5 ? '#FFB020' : '#00FF88',
                          }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => handleBlock(selectedDomain.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium bg-[#FF3B5C]/10 text-[#FF3B5C] hover:bg-[#FF3B5C]/20 border border-[#FF3B5C]/20 transition-colors"
                    >
                      <ShieldX size={13} /> Bloklash
                    </button>
                    <button
                      onClick={() => handleWhitelist(selectedDomain.id)}
                      className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium bg-[#00D4FF]/10 text-[#00D4FF] hover:bg-[#00D4FF]/20 border border-[#00D4FF]/20 transition-colors"
                    >
                      <ShieldCheck size={13} /> Oq ro'yxat
                    </button>
                    <a
                      href={`https://${selectedDomain.domain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[#7C3AED]/10 text-[#7C3AED] hover:bg-[#7C3AED]/20 border border-[#7C3AED]/20 transition-colors"
                    >
                      <ExternalLink size={13} />
                    </a>
                  </div>
                </div>

                {/* Neighbors */}
                {neighbors.length > 0 && (
                  <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-4">
                    <div className="text-[10px] uppercase tracking-wider text-[#484F58] mb-3">Yaqin domenlar</div>
                    <div className="space-y-1.5">
                      {neighbors.map((n) => {
                        const nSt = STATUS_CONFIG[n.status];
                        return (
                          <button
                            key={n.id}
                            onClick={() => setSelectedId(n.id)}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#161B22] border border-[#21262D] hover:border-[#7C3AED]/40 transition-colors text-left"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <StatusDot status={n.status} />
                              <span className="font-mono text-xs text-[#E6EDF3] truncate">{n.domain}</span>
                            </div>
                            <RiskBadge score={n.risk_score} size="sm" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-8 flex flex-col items-center justify-center text-center h-full min-h-[320px]">
                <div className="w-12 h-12 rounded-xl bg-[#161B22] border border-[#21262D] flex items-center justify-center mb-3">
                  <Eye size={20} className="text-[#484F58]" />
                </div>
                <div className="text-sm text-[#484F58]">Domen tanlang</div>
                <div className="text-[11px] text-[#30363D] mt-1">Jadvaldan yoki xaritadan domen tanlang</div>
              </div>
            )}
          </div>
        </div>

        {/* ================================================================= */}
        {/* Filter bar                                                        */}
        {/* ================================================================= */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 max-w-sm">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#484F58]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Domen qidirish..."
              className="w-full bg-[#0D1117] border border-[#21262D] rounded-lg pl-9 pr-3 py-2 text-sm text-[#E6EDF3] placeholder-[#484F58] focus:outline-none focus:border-[#7C3AED] transition-colors"
            />
          </div>
          <div className="flex gap-1.5">
            {([
              { value: undefined, label: 'Hammasi' },
              { value: 'live', label: 'Faol' },
              { value: 'down', label: "O'chiq" },
              { value: 'blocked', label: 'Bloklangan' },
              { value: 'whitelisted', label: "Oq ro'yxat" },
            ] as const).map((opt) => (
              <button
                key={opt.label}
                onClick={() => setStatusFilter(opt.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === opt.value
                    ? 'bg-[#7C3AED]/15 text-[#7C3AED] border border-[#7C3AED]/30'
                    : 'bg-[#0D1117] text-[#7D8CA1] border border-[#21262D] hover:text-[#E6EDF3]'
                }`}
              >
                {opt.label}
                {opt.value && (
                  <span className="ml-1 text-[10px] opacity-60">{statusCounts[opt.value] ?? 0}</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ================================================================= */}
        {/* Table                                                             */}
        {/* ================================================================= */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <RefreshCw size={20} className="animate-spin text-[#7C3AED]" />
          </div>
        ) : (
          <div className="bg-[#0D1117] border border-[#21262D] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#21262D] text-[10px] uppercase tracking-wider text-[#484F58]">
                    <th className="text-left py-3 px-4 font-medium">Holat</th>
                    <th className="text-left py-3 px-4 font-medium">Domen</th>
                    <th className="text-left py-3 px-4 font-medium">IP</th>
                    <th className="text-left py-3 px-4 font-medium">Geolokatsiya</th>
                    <th className="text-left py-3 px-4 font-medium">Brend</th>
                    <th className="text-left py-3 px-4 font-medium">O'xshashlik</th>
                    <th className="text-left py-3 px-4 font-medium">Risk</th>
                    <th className="text-left py-3 px-4 font-medium">Topilgan</th>
                    <th className="text-left py-3 px-4 font-medium w-10"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((d) => {
                    const st = STATUS_CONFIG[d.status] ?? STATUS_CONFIG['down'];
                    const isSelected = d.id === selectedId;
                    return (
                      <tr
                        key={d.id}
                        onClick={() => setSelectedId(d.id)}
                        className={`border-b border-[#21262D] cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#7C3AED]/8 border-l-2 border-l-[#7C3AED]' : 'hover:bg-[#161B22]'
                        }`}
                      >
                        {/* Status */}
                        <td className="py-3 px-4">
                          <span
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold"
                            style={{ backgroundColor: st.bg, color: st.color }}
                          >
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: st.color }} />
                            {st.label}
                          </span>
                        </td>

                        {/* Domain */}
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <Globe size={14} className={d.dns_resolved ? 'text-[#00FF88]' : 'text-[#30363D]'} />
                            <span className={`font-mono text-[13px] ${isSelected ? 'text-[#7C3AED]' : 'text-[#E6EDF3]'}`}>
                              {d.domain}
                            </span>
                            {isSelected && <span className="w-1 h-1 rounded-full bg-[#7C3AED]" />}
                          </div>
                        </td>

                        {/* IP */}
                        <td className="py-3 px-4">
                          <span className="font-mono text-xs text-[#FF6B35]">{d.ip_address || '--'}</span>
                        </td>

                        {/* Geolocation */}
                        <td className="py-3 px-4">
                          <span className="text-xs text-[#484F58]">--</span>
                        </td>

                        {/* Brand */}
                        <td className="py-3 px-4">
                          <span className="text-xs text-[#7D8CA1]">{d.matched_brand || '--'}</span>
                        </td>

                        {/* Similarity */}
                        <td className="py-3 px-4">
                          {d.similarity_score != null ? (
                            <span className="font-mono text-xs text-[#E6EDF3]">{(d.similarity_score * 100).toFixed(0)}%</span>
                          ) : (
                            <span className="text-xs text-[#30363D]">--</span>
                          )}
                        </td>

                        {/* Risk */}
                        <td className="py-3 px-4">
                          <RiskBadge score={d.risk_score} size="sm" />
                        </td>

                        {/* First seen */}
                        <td className="py-3 px-4 text-xs text-[#484F58] whitespace-nowrap">{relativeDate(d.first_seen_at)}</td>

                        {/* External link */}
                        <td className="py-3 px-4">
                          {d.dns_resolved && (
                            <a
                              href={`https://${d.domain}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="p-1.5 rounded-md text-[#484F58] hover:text-[#7C3AED] hover:bg-[#7C3AED]/10 transition-colors inline-flex"
                            >
                              <ExternalLink size={13} />
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-16 text-center text-[#484F58] text-sm">
                        Domenlar topilmadi
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="text-[11px] text-[#30363D] font-mono">
          Jami: {total} ta domen  ·  Oxirgi yangilanish: {new Date().toLocaleTimeString('uz-UZ', { timeZone: 'Asia/Tashkent' })}
        </div>
      </div>
    </div>
  );
}
