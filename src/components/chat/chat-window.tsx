'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import BookmarkButton from './bookmark-button';
import CitationHighlighter from './citation-highlighter';
import { formatUserFacingError } from '@/lib/ai/gemini-errors';
import type { ChatMessage, MessageSource, RagTrace } from '@/types/rag';

interface ChatWindowProps {
  sessionId: string;
  initialMessages: ChatMessage[];
  selectedDocIds: string[];
  /** Questions offered before the first message. */
  starters: string[];
  /** Sent once when the chat opens. */
  autoAsk?: string;
  onMessagesChange: (messages: ChatMessage[]) => void;
  onTraceReceived: (trace: RagTrace, answer: string) => void;
  onCitationClick: (source: MessageSource, claim: string) => void;
}

const toSources = (trace: RagTrace): MessageSource[] =>
  (trace.retrievedChunks ?? []).map(({ documentId, filename, pageNumber, chunkIndex }) => ({
    documentId,
    filename,
    pageNumber,
    chunkIndex,
  }));

function QuestionList({ questions, onAsk }: { questions: string[]; onAsk: (q: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {questions.map((q) => (
        <button
          key={q}
          type="button"
          onClick={() => onAsk(q)}
          className="cursor-pointer rounded-lg border border-input bg-background px-3.5 py-2.5 text-left text-sm font-medium transition-colors hover:border-foreground/40 hover:bg-secondary"
        >
          {q}
        </button>
      ))}
    </div>
  );
}

export default function ChatWindow({
  sessionId,
  initialMessages,
  selectedDocIds,
  starters,
  autoAsk,
  onMessagesChange,
  onTraceReceived,
  onCitationClick,
}: ChatWindowProps) {
  const [messages, setMessages] = useState(initialMessages);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const autoAsked = useRef(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const ask = async (raw: string) => {
    const question = raw.trim();
    if (!question || busy) return;
    setInput('');
    setBusy(true);

    const asked: ChatMessage[] = [...messages, { role: 'user', text: question }];
    const answer: ChatMessage = { role: 'assistant', text: '' };
    const show = () => setMessages([...asked, { ...answer }]);
    const save = () => onMessagesChange([...asked, { ...answer }]);
    let complete = false;
    show();

    try {
      const res = await fetch('/api/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: question, documentIds: selectedDocIds }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `The server answered with status ${res.status}.`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let event = '';
      let trace: RagTrace | null = null;

      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (line.startsWith('event: ')) event = line.slice(7).trim();
          if (!line.startsWith('data: ') || line === 'data: [DONE]') continue;
          const data = JSON.parse(line.slice(6));

          if (event === 'trace' || event === 'trace_update') {
            trace = data as RagTrace;
            answer.sources = toSources(trace);
          } else if (event === 'chunk') {
            answer.text += data.text;
            show();
          } else if (event === 'error') {
            throw new Error(data.error);
          }
        }
      }
      if (trace) onTraceReceived(trace, answer.text);
      complete = Boolean(answer.sources?.length) && /\[Source \d/.test(answer.text);
    } catch (err) {
      answer.text = answer.text
        ? `${answer.text}\n\nThe answer stopped early. Ask again to get all of it.`
        : formatUserFacingError(err);
      show();
    }

    save();
    setBusy(false);
    if (!complete) return;

    // Suggestions arrive after the answer, so they never hold it up.
    const followUps = await fetch('/api/query/follow-ups', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, answer: answer.text }),
    })
      .then((r) => r.json())
      .then((d): string[] => d.followUps ?? [])
      .catch(() => []);
    if (followUps.length === 0) return;
    setMessages((current) => {
      const last = current.length - 1;
      if (last !== asked.length) return current; // another question was already asked
      return [...current.slice(0, last), { ...current[last], followUps }];
    });
  };

  useEffect(() => {
    if (!autoAsk || autoAsked.current) return;
    autoAsked.current = true;
    void ask(autoAsk);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, when the chat opens
  }, []);

  const lastMessage = messages.at(-1);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-8 px-5 py-8">
          {messages.length === 0 && (
            <div className="pt-[8vh]">
              <h2 className="text-3xl font-bold tracking-[-0.03em]">What do you want to know?</h2>
              <p className="mb-6 mt-2 text-muted-foreground">
                Ask in any language. Every answer shows where it came from.
              </p>
              <QuestionList questions={starters} onAsk={ask} />
            </div>
          )}

          {messages.map((msg, i) =>
            msg.role === 'user' ? (
              <p
                key={i}
                className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-foreground px-4 py-3 leading-relaxed text-background"
              >
                {msg.text}
              </p>
            ) : (
              <div key={i} className="leading-7" aria-live={i === messages.length - 1 ? 'polite' : undefined}>
                {msg.text ? (
                  <CitationHighlighter
                    text={msg.text}
                    onCitationClick={(index, claim) => {
                      const source = msg.sources?.[index];
                      if (source) onCitationClick(source, claim);
                    }}
                  />
                ) : (
                  <span className="animate-pulse text-muted-foreground">Reading your documents…</span>
                )}
                {msg.sources?.length && !(busy && i === messages.length - 1) ? (
                  <BookmarkButton sessionId={sessionId} question={messages[i - 1]?.text ?? ''} answer={msg} />
                ) : null}
              </div>
            )
          )}

          {!busy && lastMessage?.followUps && (
            <div>
              <p className="mb-3 text-sm font-semibold text-muted-foreground">Ask next</p>
              <QuestionList questions={lastMessage.followUps} onAsk={ask} />
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(input);
        }}
        className="mx-auto w-full max-w-3xl shrink-0 px-5 pb-5"
      >
        <div className="flex items-end gap-2 rounded-2xl border border-input bg-background p-2 transition-shadow focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15">
          <textarea
            ref={inputRef}
            rows={1}
            value={input}
            aria-label="Your question"
            placeholder="Ask a question about your documents"
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void ask(input);
              }
            }}
            className="min-h-10 flex-1 resize-none bg-transparent px-2.5 py-2 text-base outline-none placeholder:text-muted-foreground"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send question"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:cursor-default disabled:opacity-35"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
        </div>
      </form>
    </div>
  );
}
