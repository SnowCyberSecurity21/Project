import { AlertTriangle } from 'lucide-react';

export default function ErrorState({ message = 'Xatolik yuz berdi', onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-[#FF3B5C]">
      <AlertTriangle size={40} strokeWidth={1.5} />
      <p className="mt-3 text-sm text-[#E6EDF3]">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-4 px-4 py-2 text-sm bg-[#161B22] border border-[#21262D] rounded-lg hover:bg-[#21262D] text-[#00D4FF] transition-colors">
          Qayta urinish
        </button>
      )}
    </div>
  );
}
