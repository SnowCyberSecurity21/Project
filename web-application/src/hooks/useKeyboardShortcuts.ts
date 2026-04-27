import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

const goShortcuts: Record<string, string> = {
  d: '/dashboard',
  t: '/threats',
  s: '/scanners',
  b: '/brand-assets',
};

export default function useKeyboardShortcuts() {
  const navigate = useNavigate();
  const pendingG = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Ignore when typing in inputs
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Escape') {
        window.dispatchEvent(new CustomEvent('close-modal'));
        return;
      }

      if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('show-help'));
        return;
      }

      if (e.key === 'g' && !e.ctrlKey && !e.metaKey) {
        pendingG.current = true;
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          pendingG.current = false;
        }, 500);
        return;
      }

      if (pendingG.current) {
        pendingG.current = false;
        clearTimeout(timerRef.current);
        const path = goShortcuts[e.key];
        if (path) {
          e.preventDefault();
          navigate(path);
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearTimeout(timerRef.current);
    };
  }, [navigate]);
}
