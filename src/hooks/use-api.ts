'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, errorText } from '@/lib/client/api-client';
import type { Document } from '@/types/rag';

/** Loads a JSON endpoint once, with a way to load it again. */
export function useApi<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setData(await api<T>(path));
      setError(null);
    } catch (err) {
      setError(errorText(err));
    }
  }, [path]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request returns
    void reload();
  }, [reload]);

  return { data, error, setError, reload };
}

export function useLibrary() {
  const { data, ...rest } = useApi<{ documents: Document[] }>('/api/documents');
  return { documents: data?.documents ?? null, ...rest };
}
