import { X, CheckCircle, AlertTriangle, Info, AlertOctagon } from 'lucide-react';
import { useToastStore, type Toast } from '@/stores/toastStore';

const typeConfig: Record<Toast['type'], { color: string; icon: typeof Info }> = {
  success: { color: '#00FF88', icon: CheckCircle },
  error: { color: '#FF3B5C', icon: AlertOctagon },
  info: { color: '#00D4FF', icon: Info },
  warning: { color: '#FFB020', icon: AlertTriangle },
};

function ToastItem({ toast }: { toast: Toast }) {
  const { removeToast } = useToastStore();
  const cfg = typeConfig[toast.type];
  const Icon = cfg.icon;

  return (
    <div
      className="flex items-start gap-3 bg-[#161B22] border border-[#21262D] rounded-lg px-4 py-3 shadow-lg min-w-[300px] max-w-[420px] animate-[slideIn_0.2s_ease-out]"
      style={{ borderLeftWidth: 3, borderLeftColor: cfg.color }}
    >
      <Icon size={16} style={{ color: cfg.color }} className="mt-0.5 shrink-0" />
      <span className="text-sm text-[#E6EDF3] flex-1">{toast.message}</span>
      <button
        onClick={() => removeToast(toast.id)}
        className="text-[#484F58] hover:text-[#7D8CA1] transition-colors shrink-0"
      >
        <X size={14} />
      </button>
    </div>
  );
}

export default function ToastContainer() {
  const { toasts } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </div>
  );
}
