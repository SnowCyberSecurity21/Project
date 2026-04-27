import { NavLink, useNavigate } from 'react-router-dom';
import { BarChart3, AlertTriangle, Smartphone, FileText, LogOut, Shield, Radar, Globe } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useStats } from '@/hooks/useDashboard';

const navItems = [
  { to: '/dashboard', icon: BarChart3, label: 'Dashboard' },
  { to: '/threats', icon: AlertTriangle, label: 'Tahdidlar', badge: true },
  { to: '/scanners', icon: Radar, label: 'Skanerlar' },
  { to: '/brand-assets', icon: Shield, label: 'Brand aktivlar' },
  { to: '/domains', icon: Globe, label: 'Domenlar' },
  { to: '/devices', icon: Smartphone, label: 'Qurilmalar' },
  { to: '/audit', icon: FileText, label: 'Audit Log', adminOnly: true },
];

export default function Sidebar() {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const { data: stats } = useStats();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = user?.full_name
    ? user.full_name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  return (
    <aside className="fixed left-0 top-0 h-screen w-60 bg-[#0D1117] border-r border-[#21262D] flex flex-col z-50">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 h-16 border-b border-[#21262D]">
        <div className="relative">
          <Shield size={22} className="text-[#00D4FF]" />
          <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-[#00FF88] animate-pulse" />
        </div>
        <div>
          <div className="font-semibold text-[#E6EDF3] text-sm tracking-wide leading-tight">SafeTalk DRP</div>
          <div className="text-[10px] text-[#484F58] font-mono leading-tight">v2.4.1 · prod</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 px-3 space-y-0.5">
        {navItems.map((item) => {
          if (item.adminOnly && user?.role !== 'super_admin') return null;
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors relative ${
                  isActive
                    ? 'bg-[#161B22] text-[#00D4FF]'
                    : 'text-[#7D8CA1] hover:text-[#E6EDF3] hover:bg-[#161B22]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] bg-[#00D4FF] rounded-r-full" />
                  )}
                  <Icon size={17} />
                  <span>{item.label}</span>
                  {item.badge && stats?.new_count ? (
                    <span className="ml-auto bg-[#FFB020]/15 text-[#FFB020] text-[10px] font-mono font-bold px-1.5 py-0.5 rounded">
                      {stats.new_count}
                    </span>
                  ) : null}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* User */}
      <div className="border-t border-[#21262D] p-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#00D4FF] to-[#7C3AED] flex items-center justify-center text-xs font-bold text-[#010409]">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-[#E6EDF3] font-medium truncate">{user?.full_name}</div>
            <div className="text-[10px] text-[#484F58]">{user?.role}</div>
          </div>
          <button
            onClick={handleLogout}
            className="text-[#484F58] hover:text-[#FF3B5C] transition-colors"
          >
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
}
