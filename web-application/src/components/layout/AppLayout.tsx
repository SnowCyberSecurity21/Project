import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import { useAuth } from '@/hooks/useAuth';
import LoadingSpinner from '@/components/common/LoadingSpinner';
import ToastContainer from '@/components/common/Toast';
import useKeyboardShortcuts from '@/hooks/useKeyboardShortcuts';

export default function AppLayout() {
  const { loading } = useAuth();
  useKeyboardShortcuts();

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-[#010409]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#010409]">
      <Sidebar />
      <main className="ml-60">
        <Outlet />
      </main>
      <ToastContainer />
    </div>
  );
}
