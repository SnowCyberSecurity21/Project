import { useState, useMemo } from 'react';
import {
  Shield, CheckCircle, Wrench, Target, Globe, Flag, Package, Mail, Cpu,
  Plus, Trash2, X, ToggleLeft, ToggleRight, Search,
} from 'lucide-react';
import Header from '@/components/layout/Header';
import {
  useBrandAssets,
  useCreateBrandAsset,
  useDeleteBrandAsset,
  useScannerPatterns,
  useCreateScannerPattern,
  useUpdateScannerPattern,
  useDeleteScannerPattern,
} from '@/hooks/useScanners';
import { relativeDate } from '@/lib/utils';
import type { BrandAsset, ScannerPattern } from '@/types';

/* ─── Config ─── */
const assetTypeCfg: Record<string, { label: string; color: string; Icon: typeof Globe }> = {
  domain:        { label: 'Domen',           color: '#00D4FF', Icon: Globe },
  keyword:       { label: "Kalit so'z",      color: '#FFB020', Icon: Flag },
  app_name:      { label: 'Ilova nomi',      color: '#00FF88', Icon: Package },
  social_handle: { label: 'Ijtimoiy profil', color: '#7C3AED', Icon: Mail },
  app_package:   { label: 'Ilova paketi',    color: '#FF3B5C', Icon: Cpu },
};

const patternTypeColors: Record<string, string> = {
  url: '#00D4FF', domain: '#FFB020', content: '#7C3AED', regex: '#00FF88',
};

const assetTypeOptions = [
  { value: 'domain', label: 'Domen' },
  { value: 'keyword', label: "Kalit so'z" },
  { value: 'app_name', label: 'Ilova nomi' },
  { value: 'social_handle', label: 'Ijtimoiy profil' },
  { value: 'app_package', label: 'Ilova paketi' },
];

const patternTypeOptions = [
  { value: 'url', label: 'URL' },
  { value: 'domain', label: 'Domen' },
  { value: 'content', label: 'Kontent' },
  { value: 'regex', label: 'Regex' },
];

/* ─── Add Asset Modal ─── */
function AddAssetModal({ onClose }: { onClose: () => void }) {
  const [assetType, setAssetType] = useState('domain');
  const [value, setValue] = useState('');
  const create = useCreateBrandAsset();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    create.mutate({ asset_type: assetType, value: value.trim() }, { onSuccess: onClose });
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-sm font-semibold text-[#E6EDF3]">Yangi aktiv qo'shish</h3>
          <button onClick={onClose} className="text-[#484F58] hover:text-[#7D8CA1]"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs text-[#7D8CA1] block mb-1.5">Tur</label>
            <select
              value={assetType}
              onChange={(e) => setAssetType(e.target.value)}
              className="w-full bg-[#161B22] border border-[#21262D] rounded-lg px-3 py-2 text-sm text-[#E6EDF3] focus:outline-none focus:border-[#00D4FF]"
            >
              {assetTypeOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-[#7D8CA1] block mb-1.5">Qiymat</label>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="masalan: example.uz"
              className="w-full bg-[#161B22] border border-[#21262D] rounded-lg px-3 py-2 text-sm text-[#E6EDF3] placeholder-[#484F58] focus:outline-none focus:border-[#00D4FF]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-[#7D8CA1] hover:text-[#E6EDF3] transition-colors">
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={!value.trim() || create.isPending}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#00D4FF]/10 border border-[#00D4FF]/30 text-[#00D4FF] hover:bg-[#00D4FF]/20 disabled:opacity-50 transition-colors"
            >
              Qo'shish
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Add Pattern Modal ─── */
function AddPatternModal({ onClose }: { onClose: () => void }) {
  const [patternType, setPatternType] = useState('url');
  const [regex, setRegex] = useState('');
  const [description, setDescription] = useState('');
  const create = useCreateScannerPattern();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!regex.trim()) return;
    create.mutate(
      { pattern_type: patternType, regex_pattern: regex.trim(), description: description.trim() || undefined },
      { onSuccess: onClose },
    );
  };

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-sm font-semibold text-[#E6EDF3]">Yangi shablon qo'shish</h3>
          <button onClick={onClose} className="text-[#484F58] hover:text-[#7D8CA1]"><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs text-[#7D8CA1] block mb-1.5">Tur</label>
            <select
              value={patternType}
              onChange={(e) => setPatternType(e.target.value)}
              className="w-full bg-[#161B22] border border-[#21262D] rounded-lg px-3 py-2 text-sm text-[#E6EDF3] focus:outline-none focus:border-[#00D4FF]"
            >
              {patternTypeOptions.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-[#7D8CA1] block mb-1.5">Regex shablon</label>
            <input
              value={regex}
              onChange={(e) => setRegex(e.target.value)}
              placeholder="masalan: .*safetalk.*\.uz"
              className="w-full bg-[#161B22] border border-[#21262D] rounded-lg px-3 py-2 text-sm text-[#E6EDF3] font-mono placeholder-[#484F58] focus:outline-none focus:border-[#00D4FF]"
            />
          </div>
          <div>
            <label className="text-xs text-[#7D8CA1] block mb-1.5">Tavsif (ixtiyoriy)</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Shablon haqida qisqa izoh"
              className="w-full bg-[#161B22] border border-[#21262D] rounded-lg px-3 py-2 text-sm text-[#E6EDF3] placeholder-[#484F58] focus:outline-none focus:border-[#00D4FF]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs text-[#7D8CA1] hover:text-[#E6EDF3] transition-colors">
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={!regex.trim() || create.isPending}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-[#7C3AED]/10 border border-[#7C3AED]/30 text-[#7C3AED] hover:bg-[#7C3AED]/20 disabled:opacity-50 transition-colors"
            >
              Qo'shish
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── Stat Card ─── */
function StatCard({ label, value, color, Icon }: { label: string; value: number; color: string; Icon: typeof Shield }) {
  return (
    <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: color + '15' }}>
          <Icon size={18} style={{ color }} />
        </div>
        <div>
          <p className="text-xl font-bold text-[#E6EDF3] leading-none">{value}</p>
          <p className="text-xs text-[#484F58] mt-1">{label}</p>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Page ─── */
export default function BrandAssetsPage() {
  const [showAddAsset, setShowAddAsset] = useState(false);
  const [showAddPattern, setShowAddPattern] = useState(false);
  const [activeTab, setActiveTab] = useState<'assets' | 'patterns'>('assets');

  const { data: assets, isLoading: assetsLoading } = useBrandAssets();
  const { data: patterns, isLoading: patternsLoading } = useScannerPatterns();

  const assetList = assets || [];
  const patternList = patterns || [];
  const activeAssets = assetList.filter((a) => a.is_active).length;
  const totalMatches = patternList.reduce((s, p) => s + p.matches_found, 0);

  const grouped = useMemo(() => {
    return assetList.reduce<Record<string, BrandAsset[]>>((acc, a) => {
      (acc[a.asset_type] ||= []).push(a);
      return acc;
    }, {});
  }, [assetList]);

  return (
    <div>
      <Header
        title="Brend aktivlar va shablonlar"
        subtitle={`${assetList.length} ta aktiv · ${patternList.length} ta shablon`}
        headerRight={
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowAddAsset(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#00D4FF]/10 border border-[#00D4FF]/30 text-[#00D4FF] hover:bg-[#00D4FF]/20 transition-colors"
            >
              <Plus size={14} />
              Aktiv qo'shish
            </button>
            <button
              onClick={() => setShowAddPattern(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-[#7C3AED]/10 border border-[#7C3AED]/30 text-[#7C3AED] hover:bg-[#7C3AED]/20 transition-colors"
            >
              <Plus size={14} />
              Shablon qo'shish
            </button>
          </div>
        }
      />

      <div className="p-6 space-y-6">
        {/* Stats Row */}
        <div className="grid grid-cols-4 gap-4">
          <StatCard label="Brend aktivlar" value={assetList.length} color="#00D4FF" Icon={Shield} />
          <StatCard label="Faol aktivlar" value={activeAssets} color="#00FF88" Icon={CheckCircle} />
          <StatCard label="Skaner shablonlari" value={patternList.length} color="#7C3AED" Icon={Wrench} />
          <StatCard label="Topilgan moslik" value={totalMatches} color="#FF3B5C" Icon={Target} />
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-0 border-b border-[#21262D]">
          {(['assets', 'patterns'] as const).map((tab) => {
            const isActive = activeTab === tab;
            const label = tab === 'assets'
              ? `Brend aktivlar (${assetList.length})`
              : `Skaner shablonlari (${patternList.length})`;
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'text-[#E6EDF3]' : 'text-[#484F58] hover:text-[#7D8CA1]'
                }`}
              >
                {label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#00D4FF] rounded-t" />
                )}
              </button>
            );
          })}
        </div>

        {/* Assets Tab */}
        {activeTab === 'assets' && (
          <>
            {assetsLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-32 bg-[#0D1117] border border-[#21262D] rounded-xl animate-pulse" />
                ))}
              </div>
            ) : Object.keys(grouped).length === 0 ? (
              <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-12 text-center">
                <Search size={36} className="text-[#484F58] mx-auto mb-3" />
                <p className="text-sm text-[#7D8CA1]">Hali brand aktivlar qo'shilmagan</p>
                <p className="text-xs text-[#484F58] mt-1">Skanerlar monitoring qilishi uchun aktiv qo'shing</p>
              </div>
            ) : (
              <div className="space-y-4">
                {Object.entries(grouped).map(([type, items]) => {
                  const cfg = assetTypeCfg[type] || { label: type, color: '#7D8CA1', Icon: Shield };
                  const { Icon } = cfg;
                  return (
                    <div key={type} className="bg-[#0D1117] border border-[#21262D] rounded-xl overflow-hidden">
                      {/* Group Header */}
                      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#21262D]">
                        <div className="w-7 h-7 rounded-md flex items-center justify-center" style={{ backgroundColor: cfg.color + '15' }}>
                          <Icon size={14} style={{ color: cfg.color }} />
                        </div>
                        <span className="text-sm font-medium text-[#E6EDF3]">{cfg.label}</span>
                        <span className="text-xs text-[#484F58]">({items.length})</span>
                      </div>
                      {/* Items */}
                      <div className="divide-y divide-[#21262D]">
                        {items.map((asset) => (
                          <AssetRow key={asset.id} asset={asset} />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Patterns Tab */}
        {activeTab === 'patterns' && (
          <>
            {patternsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-16 bg-[#0D1117] border border-[#21262D] rounded-xl animate-pulse" />
                ))}
              </div>
            ) : patternList.length === 0 ? (
              <div className="bg-[#0D1117] border border-[#21262D] rounded-xl p-12 text-center">
                <Wrench size={36} className="text-[#484F58] mx-auto mb-3" />
                <p className="text-sm text-[#7D8CA1]">Hali shablonlar qo'shilmagan</p>
                <p className="text-xs text-[#484F58] mt-1">Maxsus regex shablonlar bilan kuzatishni kuchaytiring</p>
              </div>
            ) : (
              <div className="bg-[#0D1117] border border-[#21262D] rounded-xl overflow-hidden divide-y divide-[#21262D]">
                {patternList.map((pattern) => (
                  <PatternRow key={pattern.id} pattern={pattern} />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {showAddAsset && <AddAssetModal onClose={() => setShowAddAsset(false)} />}
      {showAddPattern && <AddPatternModal onClose={() => setShowAddPattern(false)} />}
    </div>
  );
}

/* ─── Asset Row ─── */
function AssetRow({ asset }: { asset: BrandAsset }) {
  const deleteMut = useDeleteBrandAsset();

  return (
    <div className="flex items-center justify-between px-4 py-3 hover:bg-[#161B22]/50 transition-colors">
      <div className="flex items-center gap-3 min-w-0">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: asset.is_active ? '#00FF88' : '#484F58' }}
        />
        <span className="text-sm text-[#E6EDF3] font-mono truncate">{asset.value}</span>
        {!asset.is_active && (
          <span className="text-[10px] text-[#484F58] bg-[#21262D] px-1.5 py-0.5 rounded shrink-0">nofaol</span>
        )}
      </div>
      <div className="flex items-center gap-4 shrink-0 ml-4">
        <span className="text-xs text-[#484F58] font-mono">&mdash;</span>
        <button
          onClick={() => deleteMut.mutate(asset.id)}
          disabled={deleteMut.isPending}
          className="text-[#484F58] hover:text-[#FF3B5C] transition-colors"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}

/* ─── Pattern Row ─── */
function PatternRow({ pattern }: { pattern: ScannerPattern }) {
  const updateMut = useUpdateScannerPattern();
  const deleteMut = useDeleteScannerPattern();
  const color = patternTypeColors[pattern.pattern_type] || '#7D8CA1';

  const toggleActive = () => {
    updateMut.mutate({ id: pattern.id, body: { is_active: !pattern.is_active } });
  };

  return (
    <div className="flex items-center justify-between px-4 py-3.5 hover:bg-[#161B22]/50 transition-colors">
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: pattern.is_active ? '#00FF88' : '#484F58' }}
        />
        <span
          className="text-[10px] font-mono font-medium px-2 py-0.5 rounded shrink-0"
          style={{ backgroundColor: color + '15', color }}
        >
          {pattern.pattern_type}
        </span>
        <code className="text-sm text-[#E6EDF3] font-mono truncate">{pattern.regex_pattern}</code>
        {pattern.description && (
          <span className="text-xs text-[#484F58] truncate hidden lg:inline">{pattern.description}</span>
        )}
      </div>
      <div className="flex items-center gap-4 shrink-0 ml-4">
        <div className="text-right">
          <span className="text-xs text-[#7D8CA1] font-mono">{pattern.matches_found} topildi</span>
          {pattern.last_matched_at && (
            <p className="text-[10px] text-[#484F58]">{relativeDate(pattern.last_matched_at)}</p>
          )}
        </div>
        <button onClick={toggleActive} className="text-[#7D8CA1] hover:text-[#E6EDF3] transition-colors">
          {pattern.is_active ? (
            <ToggleRight size={20} className="text-[#00FF88]" />
          ) : (
            <ToggleLeft size={20} className="text-[#484F58]" />
          )}
        </button>
        <button
          onClick={() => deleteMut.mutate(pattern.id)}
          disabled={deleteMut.isPending}
          className="text-[#484F58] hover:text-[#FF3B5C] transition-colors"
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}
