import { X } from 'lucide-react';

export default function TagPill({ tag, onRemove }: { tag: string; onRemove?: () => void }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-[#161B22] border border-[#21262D] text-[#7D8CA1]">
      {tag}
      {onRemove && (
        <button onClick={onRemove} className="hover:text-[#FF3B5C] transition-colors">
          <X size={12} />
        </button>
      )}
    </span>
  );
}
