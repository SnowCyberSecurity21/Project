import { Inbox } from 'lucide-react';

export default function EmptyState({ message = "Ma'lumot topilmadi" }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-[#7D8CA1]">
      <Inbox size={48} strokeWidth={1} />
      <p className="mt-3 text-sm">{message}</p>
    </div>
  );
}
