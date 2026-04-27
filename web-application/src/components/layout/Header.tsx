import { Bell } from 'lucide-react';

interface HeaderProps {
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
}

export default function Header({ title, subtitle, headerRight }: HeaderProps) {
  return (
    <header className="h-16 border-b border-[#21262D] bg-[#0D1117]/80 backdrop-blur-sm flex items-center px-6 gap-4 sticky top-0 z-40">
      <div className="flex-1 min-w-0">
        <h1 className="text-base font-semibold text-[#E6EDF3] leading-tight">{title}</h1>
        {subtitle && <div className="text-xs text-[#7D8CA1] truncate">{subtitle}</div>}
      </div>
      <div className="flex items-center gap-3">
        {headerRight}
        <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#161B22] border border-[#21262D] text-xs">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00FF88] animate-pulse" />
          <span className="text-[#7D8CA1] font-mono">live</span>
        </div>
        <button className="w-8 h-8 rounded-md bg-[#161B22] border border-[#21262D] flex items-center justify-center text-[#7D8CA1] hover:text-[#E6EDF3] transition-colors">
          <Bell size={14} />
        </button>
      </div>
    </header>
  );
}
