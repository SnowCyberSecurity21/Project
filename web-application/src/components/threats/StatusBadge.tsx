const STATUS_CONFIG: Record<string, { label: string; bg: string; text: string }> = {
  new: { label: 'Yangi', bg: 'bg-[#FFB020]/15', text: 'text-[#FFB020]' },
  confirmed: { label: 'Tasdiqlangan', bg: 'bg-[#FF3B5C]/15', text: 'text-[#FF3B5C]' },
  false_positive: { label: "Noto'g'ri", bg: 'bg-[#7D8CA1]/15', text: 'text-[#7D8CA1]' },
  actioned: { label: "Chora ko'rilgan", bg: 'bg-[#00FF88]/15', text: 'text-[#00FF88]' },
  archived: { label: 'Arxivlangan', bg: 'bg-[#484F58]/15', text: 'text-[#484F58]' },
};

export default function StatusBadge({ status }: { status: string }) {
  const c = STATUS_CONFIG[status] || STATUS_CONFIG.new;
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
      {c.label}
    </span>
  );
}
