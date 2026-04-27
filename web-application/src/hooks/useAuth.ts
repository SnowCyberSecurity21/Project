import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { getMe } from '@/api/auth';

export function useAuth() {
  const { accessToken, user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      navigate('/login');
      return;
    }
    if (user) {
      setLoading(false);
      return;
    }
    getMe()
      .then((u) => useAuthStore.getState().setUser(u))
      .catch(() => {
        logout();
        navigate('/login');
      })
      .finally(() => setLoading(false));
  }, [accessToken]);

  return { user, loading, logout };
}
