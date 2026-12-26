'use client';

import { useState } from 'react';
import { Bookmark } from 'lucide-react';
import { api } from '@/lib/client/api-client';
import type { ChatMessage } from '@/types/rag';

export default function BookmarkButton({ sessionId, question, answer }: { sessionId: string; question: string; answer: ChatMessage }) {
  const [state, setState] = useState<'idle' | 'saved' | 'failed'>('idle');
  const save = () =>
    api('/api/bookmarks', { body: { sessionId, question, answer: answer.text, sources: answer.sources } }).then(
      () => setState('saved'),
      () => setState('failed')
    );

  return (
    <button
      type="button"
      onClick={save}
      disabled={state === 'saved'}
      className="mt-2 flex h-9 cursor-pointer items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground disabled:cursor-default"
    >
      <Bookmark className={`h-4 w-4 ${state === 'saved' ? 'fill-primary text-primary' : ''}`} aria-hidden />
      <span role="status">{{ idle: 'Bookmark', saved: 'Bookmarked', failed: 'Not saved. Try again' }[state]}</span>
    </button>
  );
}
