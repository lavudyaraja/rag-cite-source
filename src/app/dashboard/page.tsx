'use client';

import Link from 'next/link';
import { GitCompareArrows, GraduationCap, MessageSquareText, Network, ScrollText, TableProperties, Upload } from 'lucide-react';
import PageFrame, { EmptyState, plainButton, primaryButton } from '@/components/layout/page-frame';
import { useApi, useLibrary } from '@/hooks/use-api';
import type { ChatSession } from '@/types/rag';

const TOOLS = [
  { href: '/dashboard/tools/summary', name: 'Summarize', desc: 'Key points with pages', icon: ScrollText },
  { href: '/dashboard/tools/compare', name: 'Compare', desc: 'Where two files differ', icon: GitCompareArrows },
  { href: '/dashboard/tools/study', name: 'Study', desc: 'Flashcards, quiz, notes', icon: GraduationCap },
  { href: '/dashboard/tools/mindmap', name: 'Mind map', desc: 'See how ideas connect', icon: Network },
  { href: '/dashboard/tools/extract', name: 'Extract data', desc: 'Facts into a spreadsheet', icon: TableProperties },
];

export default function HomePage() {
  const { documents, error } = useLibrary();
  const chats = useApi<{ sessions: ChatSession[] }>('/api/chat/sessions');
  const recentChats = chats.data?.sessions.filter((s) => s.messages.length > 0).slice(0, 5);

  return (
    <PageFrame
      title="Home"
      error={error ?? chats.error}
      actions={
        <>
          <Link href="/dashboard/documents" className={plainButton}>
            <Upload className="h-4 w-4" aria-hidden /> Add documents
          </Link>
          <Link href="/dashboard/chat?new=1" className={primaryButton}>
            <MessageSquareText className="h-4 w-4" aria-hidden /> Ask a question
          </Link>
        </>
      }
    >
      {documents?.length === 0 ? (
        <EmptyState
          text="Add your first document, or open the sample PDF, and start asking questions."
          href="/dashboard/documents"
          action="Add a document"
        />
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {TOOLS.map(({ href, name, desc, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  className="flex h-full flex-col rounded-2xl border border-border p-4 transition-colors hover:border-foreground/30 hover:bg-secondary"
                >
                  <Icon className="h-5 w-5 text-primary" aria-hidden />
                  <span className="mt-3 font-semibold">{name}</span>
                  <span className="mt-0.5 text-sm text-muted-foreground">{desc}</span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="mt-12 grid gap-12 lg:grid-cols-2">
            <section>
              <h3 className="text-lg font-semibold">Recent chats</h3>
              {recentChats?.length === 0 && <p className="mt-3 text-muted-foreground">Your chats will be listed here.</p>}
              <ul className="mt-3 divide-y divide-border">
                {recentChats?.map((s) => (
                  <li key={s.id}>
                    <Link href={`/dashboard/chat?session=${s.id}`} className="flex items-baseline justify-between gap-4 py-3 hover:text-primary">
                      <span className="truncate font-medium">{s.title}</span>
                      <span className="shrink-0 text-sm text-muted-foreground">{new Date(s.updatedAt).toLocaleDateString()}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h3 className="text-lg font-semibold">Recent documents</h3>
              <ul className="mt-3 divide-y divide-border">
                {documents?.slice(0, 5).map((d) => (
                  <li key={d.id}>
                    <Link href={`/dashboard/chat?doc=${d.id}`} className="flex items-baseline justify-between gap-4 py-3 hover:text-primary">
                      <span className="truncate font-medium">{d.filename}</span>
                      <span className="shrink-0 text-sm text-muted-foreground">{new Date(d.uploaded_at).toLocaleDateString()}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </PageFrame>
  );
}
