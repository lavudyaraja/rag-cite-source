'use client';

import Link from 'next/link';
import CitationHighlighter from '@/components/chat/citation-highlighter';
import ExportButtons from '@/components/common/export-buttons';
import PageFrame, { EmptyState } from '@/components/layout/page-frame';
import { useApi } from '@/hooks/use-api';
import { api, errorText } from '@/lib/client/api-client';
import { chatToBlocks } from '@/lib/client/export';
import type { MessageSource } from '@/types/rag';

interface Bookmark {
  id: string;
  session_id: string;
  question: string;
  answer: string;
  sources: MessageSource[];
}

export default function BookmarksPage() {
  const { data, error, setError, reload } = useApi<{ bookmarks: Bookmark[] }>('/api/bookmarks');
  const bookmarks = data?.bookmarks;

  const remove = async (id: string) => {
    try {
      await api(`/api/bookmarks?id=${id}`, { method: 'DELETE' });
      await reload();
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <PageFrame
      title="Bookmarks"
      error={error}
      actions={
        bookmarks && bookmarks.length > 0 ? (
          <ExportButtons
            title="Saved answers"
            blocks={() =>
              chatToBlocks(
                bookmarks.flatMap((b) => [
                  { role: 'user' as const, text: b.question },
                  { role: 'assistant' as const, text: b.answer, sources: b.sources },
                ])
              )
            }
          />
        ) : undefined
      }
    >
      {bookmarks?.length === 0 && (
        <EmptyState text="Select Bookmark under any answer to keep it here." href="/dashboard/chat" action="Go to chat" />
      )}
      <ul className="flex flex-col gap-10">
        {bookmarks?.map((b) => (
          <li key={b.id} className="max-w-3xl border-b border-border pb-10 last:border-0">
            <h3 className="text-lg font-semibold">{b.question}</h3>
            <div className="mt-3 leading-7">
              <CitationHighlighter
                text={b.answer}
                onCitationClick={(i) => {
                  const source = b.sources[i];
                  if (source) window.open(`/api/documents/file?id=${source.documentId}#page=${source.pageNumber}`, '_blank', 'noopener');
                }}
              />
            </div>
            <div className="mt-4 flex gap-5 text-sm font-semibold">
              <Link href={`/dashboard/chat?session=${b.session_id}`} className="text-primary underline-offset-4 hover:underline">
                Open chat
              </Link>
              <button type="button" onClick={() => remove(b.id)} className="cursor-pointer text-muted-foreground hover:text-destructive">
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    </PageFrame>
  );
}
