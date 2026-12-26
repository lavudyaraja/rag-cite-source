'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, FileText, Files, History, SquarePen } from 'lucide-react';
import DocumentViewer from '@/components/documents/document-viewer';
import TraceVisualizer from '@/components/analytics/trace-visualizer';
import ChatSessionSidebar from './chat-session-sidebar';
import ChatWindow from './chat-window';
import DocumentTargetSelector from './document-target-selector';
import ExportMenu from './export-menu';
import ResizableSlidePanel from './resizable-slide-panel';
import {
  createSession,
  deleteSession,
  deleteSessionFromDb,
  deriveSessionTitle,
  fetchSessionsFromDb,
  saveSessionToDb,
  searchSessions,
  upsertSession,
} from '@/lib/client/chat-sessions';
import { SUMMARY_PROMPT } from '@/lib/ai/prompts';
import { saveLastTrace } from '@/lib/client/trace-store';
import type { ActiveCitation, ChatMessage, ChatSession, Document, MessageSource, RagTrace } from '@/types/rag';

type Panel = 'history' | 'documents' | 'trace';

const PANELS: Record<Panel, { title: string; side: 'left' | 'right'; width: number }> = {
  history: { title: 'Past chats', side: 'left', width: 320 },
  documents: { title: 'Search in', side: 'left', width: 360 },
  trace: { title: 'How this answer was found', side: 'right', width: 460 },
};

const GENERAL_STARTERS = [SUMMARY_PROMPT, 'What are the key points?', 'List the important numbers and dates'];

interface ChatEngineProps {
  /** Opens a saved chat. */
  sessionId?: string;
  /** Opens an empty chat. */
  startNew?: boolean;
  /** Opens a new chat about these documents. */
  documentIds?: string[];
  /** Opens a new chat about this document. */
  documentId?: string;
  /** Asked as soon as the chat about documentId opens. */
  firstQuestion?: string;
}

export default function ChatEngine({ sessionId, startNew, documentIds, documentId, firstQuestion }: ChatEngineProps) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [session, setSession] = useState<ChatSession | null>(null);
  const [search, setSearch] = useState('');
  const [documents, setDocuments] = useState<Document[] | null>(null);
  const [trace, setTrace] = useState<RagTrace | null>(null);
  const [citation, setCitation] = useState<ActiveCitation | null>(null);
  const [viewed, setViewed] = useState<{ id: string; filename: string } | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [saved, library] = await Promise.all([
        fetchSessionsFromDb(),
        fetch('/api/documents')
          .then((r) => r.json())
          .catch(() => ({ success: false })),
      ]);
      if (cancelled) return;
      if (!library.success) {
        setLoadError(library.error || 'Could not load your documents. Refresh the page to try again.');
        return;
      }
      const docs = library.documents as Document[];
      setDocuments(docs);
      setSessions(saved ?? []);

      const target = docs.find((d) => d.id === documentId);
      const group = docs.filter((d) => documentIds?.includes(d.id)).map((d) => d.id);
      const wanted = saved?.find((s) => s.id === sessionId);
      if (target) {
        setSession({ ...createSession(), selectedDocIds: [target.id] });
        setViewed({ id: target.id, filename: target.filename });
      } else if (group.length > 0) {
        setSession({ ...createSession(), selectedDocIds: group });
      } else {
        setSession(wanted ?? (startNew ? undefined : saved?.[0]) ?? createSession());
      }
      // So a refresh continues normally instead of starting another chat.
      window.history.replaceState(null, '', '/dashboard/chat');
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- documentIds is a new array each render, and the page remounts this component when it changes
  }, [documentId, sessionId, startNew]);

  const persist = useCallback((next: ChatSession) => {
    setSessions((all) => upsertSession(all, next));
    setSession((current) => (current?.id === next.id ? next : current));
    void saveSessionToDb(next);
  }, []);

  if (loadError) return <p className="p-8 text-destructive">{loadError}</p>;
  if (!session || !documents) return <p className="p-8 text-muted-foreground">Loading your chats…</p>;

  if (documents.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-start justify-center px-8 lg:px-16">
        <h2 className="text-3xl font-bold tracking-[-0.03em]">Add a document to start</h2>
        <p className="mb-6 mt-2 text-muted-foreground">Your chats need something to read first.</p>
        <Link
          href="/dashboard/documents"
          className="inline-flex h-11 items-center rounded-lg bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary/90"
        >
          Go to documents
        </Link>
      </div>
    );
  }

  const open = (next: ChatSession) => {
    setSession(next);
    setPanel(null);
    setCitation(null);
    setViewed(null);
    setTrace(null);
  };

  const handleMessages = (messages: ChatMessage[]) => {
    const title = session.title === 'New conversation' ? deriveSessionTitle(messages) : session.title;
    persist({ ...session, messages, title });
  };

  const handleCitation = (source: MessageSource, claim: string) => {
    setViewed({ id: source.documentId, filename: source.filename });
    setCitation({ ...source, claim });
  };

  const handleDelete = (id: string) => {
    void deleteSessionFromDb(id);
    const rest = deleteSession(sessions, id);
    setSessions(rest);
    if (session.id === id) open(rest[0] ?? createSession());
  };

  const scoped = documents.filter((d) => session.selectedDocIds.includes(d.id));
  const only = scoped.length === 1 ? scoped[0] : null;
  const starters = only?.questions?.length ? [...only.questions, SUMMARY_PROMPT] : GENERAL_STARTERS;
  const scopeLabel = only?.filename ?? (scoped.length > 1 ? `${scoped.length} documents` : 'All documents');

  const toolButton =
    'inline-flex h-10 min-w-10 cursor-pointer items-center justify-center gap-2 rounded-lg px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground';

  return (
    <div className="flex min-h-0 flex-1">
      <section className="@container flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
          <button type="button" onClick={() => setPanel('documents')} className={`${toolButton} min-w-0`}>
            <Files className="h-4 w-4 shrink-0" aria-hidden />
            <span className="min-w-16 truncate text-foreground">{scopeLabel}</span>
            <span className="shrink-0 underline underline-offset-4">Change</span>
          </button>
          <div className="flex shrink-0 items-center">
            {trace && (
              <button type="button" onClick={() => setPanel('trace')} className={toolButton} title="How this answer was found">
                <Activity className="h-4 w-4" aria-hidden />
                <span className="sr-only">How this answer was found</span>
              </button>
            )}
            {(viewed || only) && (
              <button
                type="button"
                aria-pressed={Boolean(viewed)}
                onClick={() => setViewed(viewed || !only ? null : { id: only.id, filename: only.filename })}
                className={toolButton}
              >
                <FileText className="h-4 w-4" aria-hidden />
                <span className="sr-only @3xl:not-sr-only">{viewed ? 'Hide document' : 'Show document'}</span>
              </button>
            )}
            {session.messages.length > 0 && (
              <ExportMenu title={session.title} messages={session.messages} className={toolButton} />
            )}
            <button type="button" onClick={() => setPanel('history')} className={toolButton}>
              <History className="h-4 w-4" aria-hidden />
              <span className="sr-only @3xl:not-sr-only">History</span>
            </button>
            <button
              type="button"
              onClick={() => open({ ...createSession(), selectedDocIds: session.selectedDocIds })}
              className={toolButton}
            >
              <SquarePen className="h-4 w-4" aria-hidden />
              <span className="sr-only @3xl:not-sr-only">New chat</span>
            </button>
          </div>
        </div>

        <ChatWindow
          key={session.id}
          sessionId={session.id}
          initialMessages={session.messages}
          selectedDocIds={session.selectedDocIds}
          starters={starters}
          autoAsk={session.messages.length === 0 && only?.id === documentId ? firstQuestion : undefined}
          onMessagesChange={handleMessages}
          onTraceReceived={(next, answer) => {
            setTrace(next);
            saveLastTrace(next, answer);
          }}
          onCitationClick={handleCitation}
        />
      </section>

      {viewed && (
        <div className="fixed inset-0 z-50 bg-background lg:static lg:z-auto lg:w-[44%] lg:shrink-0 lg:border-l lg:border-border">
          <DocumentViewer
            documentId={viewed.id}
            filename={viewed.filename}
            citation={citation?.documentId === viewed.id ? citation : null}
            onClose={() => setViewed(null)}
          />
        </div>
      )}

      {panel && (
        <ResizableSlidePanel
          key={panel}
          open
          side={PANELS[panel].side}
          title={PANELS[panel].title}
          onClose={() => setPanel(null)}
          storageKey={`insightrag:panel-width-${panel}`}
          defaultWidth={PANELS[panel].width}
          resizable={panel === 'trace'}
        >
          {panel === 'history' && (
            <ChatSessionSidebar
              sessions={searchSessions(sessions, search)}
              activeSessionId={session.id}
              onSelect={(id) => {
                const next = sessions.find((s) => s.id === id);
                if (next) open(next);
              }}
              onNew={() => open(createSession())}
              onRename={(id, title) => {
                const target = sessions.find((s) => s.id === id);
                if (target) persist({ ...target, title });
              }}
              onDelete={handleDelete}
              onSearch={setSearch}
              embedded
            />
          )}
          {panel === 'documents' && (
            <div className="overflow-y-auto p-4">
              <DocumentTargetSelector
                legend="Choose what your questions should search."
                allowAll
                documents={documents}
                selectedIds={session.selectedDocIds}
                onSelectionChange={(selectedDocIds) => {
                  const next = { ...session, selectedDocIds };
                  if (session.messages.length > 0) persist(next);
                  else setSession(next);
                }}
              />
            </div>
          )}
          {panel === 'trace' && (
            <TraceVisualizer trace={trace} highlightedChunkIndex={null} onClearHighlight={() => {}} />
          )}
        </ResizableSlidePanel>
      )}
    </div>
  );
}
