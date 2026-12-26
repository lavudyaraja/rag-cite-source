'use client';

import { useEffect, useState } from 'react';

interface Health {
  databaseMs: number;
  chunks: { total: number; embedded: number };
  geminiKey: boolean;
  nvidiaKey: boolean;
}

export default function SystemHealth() {
  const [health, setHealth] = useState<Health | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data) => (data.success ? setHealth(data) : setError(data.error)))
      .catch(() => setError('Could not reach the server.'));
  }, []);

  if (error) return <p className="text-destructive">{error}</p>;
  if (!health) return <p className="text-muted-foreground">Checking…</p>;

  const rows = [
    { label: 'Database response', value: `${health.databaseMs} ms`, ok: true },
    {
      label: 'Chunks with embeddings',
      value: `${health.chunks.embedded} of ${health.chunks.total}`,
      ok: health.chunks.embedded === health.chunks.total,
    },
    { label: 'Gemini API key', value: health.geminiKey ? 'Set' : 'Missing', ok: health.geminiKey },
    { label: 'NVIDIA fallback key', value: health.nvidiaKey ? 'Set' : 'Not set (optional)', ok: true },
  ];

  return (
    <dl className="divide-y divide-border">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-4 py-3">
          <dt className="text-muted-foreground">{row.label}</dt>
          <dd className={`font-semibold tabular-nums ${row.ok ? '' : 'text-destructive'}`}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}
