'use client';

import { useId, useState } from 'react';
import PageFrame, { EmptyState, fieldClass, primaryButton } from '@/components/layout/page-frame';
import { useLibrary } from '@/hooks/use-api';
import { api, errorText } from '@/lib/client/api-client';
import { LANGUAGES, type Language } from '@/lib/ai/languages';
import type { Document } from '@/types/rag';
import type { ToolId, ToolResponse, ToolResults } from '@/types/tools';

export interface ToolPageProps<T extends ToolId> {
  title: string;
  description: string;
  /** Tools offered on this page. With more than one, the reader picks. */
  modes: { id: T; label: string }[];
  action: string;
  /** Preselects a document, from ?doc=. */
  initialDocument?: string;
  /** Extra inputs, such as the fields to extract. */
  extraFields?: React.ReactNode;
  getFields?: () => string[];
  hideLanguage?: boolean;
  children: (output: { [K in T]: { tool: K; result: ToolResults[K] } }[T], documents: Document[]) => React.ReactNode;
}

export default function ToolPage<T extends ToolId>({
  title,
  description,
  modes,
  action,
  initialDocument = '',
  extraFields,
  getFields,
  hideLanguage,
  children,
}: ToolPageProps<T>) {
  const id = useId();
  const { documents, error: loadError } = useLibrary();
  const pickers = modes[0].id === 'compare' ? ['First document', 'Second document'] : ['Document'];
  const [picked, setPicked] = useState<string[]>([initialDocument, '']);
  const [tool, setTool] = useState<T>(modes[0].id);
  const [language, setLanguage] = useState<Language>('English');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<{
    key: number;
    tool: T;
    result: ToolResults[T];
    partial: boolean;
    documents: Document[];
  } | null>(null);

  const chosen = pickers.map((_, i) => documents?.find((d) => d.id === picked[i]));
  const ready = chosen.every(Boolean) && new Set(chosen).size === pickers.length;

  const run = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const data = await api<ToolResponse<T>>('/api/tools', {
        body: { tool, language, documentIds: chosen.map((d) => d!.id), fields: getFields?.() },
      });
      setOutput({ key: Date.now(), tool, result: data.result, partial: data.partial, documents: chosen as Document[] });
    } catch (err) {
      setError(errorText(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <PageFrame title={title} description={description} error={error ?? loadError}>
      {documents && documents.length < pickers.length ? (
        <EmptyState
          text={pickers.length > 1 ? 'Comparing needs two documents in your library.' : 'Add a document first.'}
          href="/dashboard/documents"
          action="Add documents"
        />
      ) : (
        <form onSubmit={run} className="flex flex-col gap-5 rounded-2xl border border-border p-5 sm:p-6">
          {modes.length > 1 && (
            <div role="radiogroup" aria-label="What to create" className="flex w-fit max-w-full flex-wrap gap-1 rounded-xl bg-secondary p-1">
              {modes.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  role="radio"
                  aria-checked={tool === mode.id}
                  onClick={() => setTool(mode.id)}
                  className={`h-10 cursor-pointer rounded-lg px-4 text-sm font-semibold transition-colors ${
                    tool === mode.id ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {pickers.map((label, i) => (
              <div key={label} className="min-w-0">
                <label htmlFor={`${id}-${i}`} className="mb-2 block text-sm font-semibold">
                  {label}
                </label>
                <select
                  id={`${id}-${i}`}
                  className={fieldClass}
                  value={picked[i]}
                  onChange={(e) => setPicked((all) => all.map((v, n) => (n === i ? e.target.value : v)))}
                >
                  <option value="">{documents ? 'Choose a document' : 'Loading…'}</option>
                  {documents?.map((doc) => (
                    <option key={doc.id} value={doc.id} disabled={picked.some((v, n) => n !== i && v === doc.id)}>
                      {doc.filename}
                    </option>
                  ))}
                </select>
              </div>
            ))}
            {!hideLanguage && (
              <div>
                <label htmlFor={`${id}-language`} className="mb-2 block text-sm font-semibold">
                  Language
                </label>
                <select
                  id={`${id}-language`}
                  className={fieldClass}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as Language)}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {extraFields}
          <button type="submit" disabled={!ready || pending} className={`${primaryButton} w-fit`}>
            {pending ? 'Reading the document…' : action}
          </button>
        </form>
      )}

      {output && !pending && (
        <section key={output.key} aria-live="polite" className="mt-10">
          {output.partial && (
            <p className="mb-6 rounded-lg bg-accent px-4 py-3 text-sm">
              This is a long document, so the result is based on sections spread across it, not every page.
            </p>
          )}
          {children(
            { tool: output.tool, result: output.result } as { [K in T]: { tool: K; result: ToolResults[K] } }[T],
            output.documents
          )}
        </section>
      )}
    </PageFrame>
  );
}
