import { MessageSquare, Send, PenTool, Radar, Globe, AppWindow, Users, FileCode } from 'lucide-react';

const icons: Record<string, { icon: typeof MessageSquare; color: string; label: string; isScanner?: boolean }> = {
  AUTO_SMS: { icon: MessageSquare, color: '#00D4FF', label: 'SMS' },
  AUTO_TELEGRAM: { icon: Send, color: '#7C3AED', label: 'TG' },
  MANUAL: { icon: PenTool, color: '#7D8CA1', label: "QO'LDA" },
  SCANNER_DOMAIN: { icon: Globe, color: '#FFB020', label: 'DOMEN', isScanner: true },
  SCANNER_PHISHING: { icon: Radar, color: '#FF3B5C', label: 'FISHING', isScanner: true },
  SCANNER_APP_STORE: { icon: AppWindow, color: '#00FF88', label: 'ILOVA', isScanner: true },
  SCANNER_SOCIAL: { icon: Users, color: '#7C3AED', label: 'IJTIMOIY', isScanner: true },
  SCANNER_PASTE: { icon: FileCode, color: '#FFB020', label: 'PASTE', isScanner: true },
};

export default function SourceIcon({ source, showLabel = true }: { source: string; showLabel?: boolean }) {
  const cfg = icons[source] || icons.MANUAL;
  const Icon = cfg.icon;
  return (
    <div className="flex items-center gap-1.5">
      <Icon size={14} style={{ color: cfg.color }} />
      {cfg.isScanner && <Radar size={10} style={{ color: cfg.color }} className="opacity-60" />}
      {showLabel && <span className="text-xs" style={{ color: cfg.color }}>{cfg.label}</span>}
    </div>
  );
}
