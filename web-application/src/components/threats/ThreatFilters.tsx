import { Search, RotateCcw } from 'lucide-react';

interface Props {
  filters: Record<string, any>;
  onChange: (key: string, value: any) => void;
}

export default function ThreatFilters({ filters, onChange }: Props) {
  const selectCls = "bg-[#161B22] border border-[#21262D] rounded-lg px-3 py-2 text-sm text-[#E6EDF3] focus:outline-none focus:border-[#00D4FF]";
  const inputCls = selectCls;

  return (
    <div className="flex flex-wrap items-center gap-3 bg-[#0D1117] border border-[#21262D] rounded-lg p-4">
      <select value={filters.status || ''} onChange={(e) => onChange('status', e.target.value || undefined)} className={selectCls}>
        <option value="">Barcha status</option>
        <option value="new">Yangi</option>
        <option value="confirmed">Tasdiqlangan</option>
        <option value="false_positive">Noto'g'ri</option>
        <option value="actioned">Chora ko'rilgan</option>
        <option value="archived">Arxivlangan</option>
      </select>

      <select value={filters.source || ''} onChange={(e) => onChange('source', e.target.value || undefined)} className={selectCls}>
        <option value="">Barcha manba</option>
        <option value="AUTO_SMS">SMS</option>
        <option value="AUTO_TELEGRAM">Telegram</option>
        <option value="MANUAL">Qo'lda</option>
      </select>

      <input
        type="number"
        placeholder="Min risk"
        value={filters.risk_min || ''}
        onChange={(e) => onChange('risk_min', e.target.value ? Number(e.target.value) : undefined)}
        className={`${inputCls} w-24`}
        min={0} max={100}
      />
      <input
        type="number"
        placeholder="Max risk"
        value={filters.risk_max || ''}
        onChange={(e) => onChange('risk_max', e.target.value ? Number(e.target.value) : undefined)}
        className={`${inputCls} w-24`}
        min={0} max={100}
      />

      <div className="relative flex-1 min-w-[200px]">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#484F58]" />
        <input
          type="text"
          placeholder="Qidirish..."
          value={filters.search || ''}
          onChange={(e) => onChange('search', e.target.value || undefined)}
          className={`${inputCls} w-full pl-8`}
        />
      </div>

      <button
        onClick={() => {
          onChange('status', undefined);
          onChange('source', undefined);
          onChange('risk_min', undefined);
          onChange('risk_max', undefined);
          onChange('search', undefined);
        }}
        className="flex items-center gap-1.5 px-3 py-2 text-xs text-[#7D8CA1] hover:text-[#E6EDF3] bg-[#161B22] border border-[#21262D] rounded-lg transition-colors"
      >
        <RotateCcw size={12} /> Tozalash
      </button>
    </div>
  );
}
