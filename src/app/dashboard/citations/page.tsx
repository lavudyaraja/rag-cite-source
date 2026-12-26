'use client';

import Link from 'next/link';
import PageFrame, { EmptyState } from '@/components/layout/page-frame';
import PageRef from '@/components/common/page-ref';
import { useApi } from '@/hooks/use-api';
import type { ChatSession } from '@/types/rag';

interface CitedPage {
  page: number;
  uses: { question: string; sessionId: string }[];
}
interface CitedDocument {
  id: string;
  filename: string;
  total: number;
  pages: CitedPage[];
}

/** Collects every page that saved answers actually cite, most cited first. */
function collectCitations(sessions: ChatSession[]): CitedDocument[] {
  const documents = new Map<string, { filename: string; pages: Map<number, CitedPage> }>();
  for (const session of sessions) {
    session.messages.forEach((message, i) => {
      const groups = message.text.match(/\[Source \d+(?:\s*,\s*(?:Source )?\d+)*\]/g);
      if (message.role !== 'assistant' || !message.sources || !groups) return;
      const numbers = new Set(groups.flatMap((g) => g.match(/\d+/g) ?? []));
      const pages = new Set<string>();
      for (const n of numbers) {
        const source = message.sources[Number(n) - 1];
        // Two chunks of one page count as one use of that page.
        if (!source || pages.has(`${source.documentId}:${source.pageNumber}`)) continue;
        pages.add(`${source.documentId}:${source.pageNumber}`);
        const doc = documents.get(source.documentId) ?? { filename: source.filename, pages: new Map() };
        const page = doc.pages.get(source.pageNumber) ?? { page: source.pageNumber, uses: [] };
        page.uses.push({ question: session.messages[i - 1]?.text ?? session.title, sessionId: session.id });
        doc.pages.set(source.pageNumber, page);
        documents.set(source.documentId, doc);
      }
    });
  }
  return [...documents]
    .map(([id, { filename, pages }]) => {
      const sorted = [...pages.values()].sort((a, b) => b.uses.length - a.uses.length || a.page - b.page);
      return { id, filename, pages: sorted, total: sorted.reduce((sum, p) => sum + p.uses.length, 0) };
    })
    .sort((a, b) => b.total - a.total);
}

export default function CitationsPage() {
  const { data, error } = useApi<{ sessions: ChatSession[] }>('/api/chat/sessions');
  const documents = data ? collectCitations(data.sessions) : null;
  const most = Math.max(1, ...(documents ?? []).flatMap((d) => d.pages.map((p) => p.uses.length)));

  return (
    <PageFrame title="Citation explorer" description="The pages your answers rely on, and the questions that led to them." error={error}>
      {documents?.length === 0 && (
        <EmptyState text="Cited pages appear here once you have asked a question." href="/dashboard/chat" action="Ask a question" />
      )}
      <div className="flex flex-col gap-12">
        {documents?.map((doc) => (
          <section key={doc.id}>
            <h3 className="break-words text-lg font-semibold">{doc.filename}</h3>
            <p className="text-sm text-muted-foreground">
              {doc.total} {doc.total === 1 ? 'citation' : 'citations'} across {doc.pages.length}{' '}
              {doc.pages.length === 1 ? 'page' : 'pages'}
            </p>
            <ul className="mt-4 divide-y divide-border border-y border-border">
              {doc.pages.map((p) => (
                <li key={p.page} className="grid gap-3 py-4 sm:grid-cols-[11rem_1fr]">
                  <div>
                    <PageRef documentId={doc.id} filename={doc.filename} page={p.page} />
                    <div className="mt-2 h-1.5 w-full max-w-40 rounded-full bg-secondary">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(p.uses.length / most) * 100}%` }} />
                    </div>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      Cited {p.uses.length === 1 ? 'once' : `${p.uses.length} times`}
                    </p>
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {p.uses.map((use, i) => (
                      <li key={i}>
                        <Link href={`/dashboard/chat?session=${use.sessionId}`} className="hover:text-primary hover:underline">
                          {use.question}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </PageFrame>
  );
}
