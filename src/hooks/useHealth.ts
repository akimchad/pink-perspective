import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import type { Health } from '@/lib/types';

/** Backend status: which integrations are live, and whether we're in demo mode. */
export function useHealth() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // True while a check has taken more than a few seconds (the hosted server is waking up).
  const [waking, setWaking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setWaking(true), 3000);
    const settle = () => {
      clearTimeout(timer.current);
      setWaking(false);
      setLoading(false);
    };
    return api.health().then(
      (h) => {
        setHealth(h);
        setError(null);
        settle();
      },
      (e) => {
        setHealth(null);
        setError(e instanceof ApiError ? e.message : 'Server unreachable');
        settle();
      },
    );
  }, []);

  const refresh = useCallback(() => {
    setLoading(true);
    load();
  }, [load]);

  useEffect(() => {
    load();
    return () => clearTimeout(timer.current);
  }, [load]);

  return { health, error, loading, waking, refresh, online: !!health };
}
