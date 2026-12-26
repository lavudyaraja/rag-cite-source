'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Pencil, Trash2 } from 'lucide-react';
import PageFrame, { EmptyState, fieldClass } from '@/components/layout/page-frame';
import { useApi } from '@/hooks/use-api';
import { api, errorText } from '@/lib/client/api-client';
import { searchSessions } from '@/lib/client/chat-sessions';
import type { ChatSession } from '@/types/rag';

export default function HistoryPage() {
  const { data, error, setError, reload } = useApi<{ sessions: ChatSession[] }>('/api/chat/sessions');
  const [query, setQuery] = useState('');
  const sessions = data?.sessions.filter((s) => s.messages.length > 0);
  const shown = searchSessions(sessions ?? [], query);

  const change = async (request: Promise<unknown>) => {
    try {
      await request;
      await reload();
    } catch (err) {
      setError(errorText(err));
    }
  };
  const rename = (s: ChatSession) => {
    const title = prompt('Chat name', s.title)?.trim();
    if (title) void change(api('/api/chat/sessions', { body: { ...s, title } }));
  };
  const remove = (s: ChatSession) => {
    if (confirm(`Delete "${s.title}"? This cannot be undone.`))
      void change(api(`/api/chat/sessions?id=${s.id}`, { method: 'DELETE' }));
  };

  return (
    <PageFrame title="History" error={error}>
      {sessions?.length === 0 ? (
        <EmptyState text="Chats are saved here as soon as you ask a question." href="/dashboard/chat" action="Start a chat" />
      ) : (
        <>
          <input
            type="search"
            aria-label="Search chats"
            placeholder="Search questions and answers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className={`${fieldClass} max-w-md`}
          />
          {sessions && shown.length === 0 && <p className="mt-6 text-muted-foreground">No chat contains “{query}”.</p>}
          <ul className="mt-6 divide-y divide-border">
            {shown.map((s) => (
              <li key={s.id} className="flex items-center gap-2 py-2">
                <Link href={`/dashboard/chat?session=${s.id}`} className="min-w-0 flex-1 py-2 hover:text-primary">
                  <span className="block truncate font-semibold">{s.title}</span>
                  <span className="text-sm text-muted-foreground">
                    {s.messages.filter((m) => m.role === 'user').length} questions, {new Date(s.updatedAt).toLocaleString()}
                  </span>
                </Link>
                <button type="button" onClick={() => rename(s)} aria-label={`Rename ${s.title}`} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary">
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => remove(s)} aria-label={`Delete ${s.title}`} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-destructive">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </PageFrame>
  );
}
