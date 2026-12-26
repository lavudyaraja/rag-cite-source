'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MessageSquareText, ScrollText, Trash2, Upload } from 'lucide-react';
import { finishIndexing } from '@/lib/client/finish-indexing';
import type { Document } from '@/types/rag';

const EXTENSIONS = ['.pdf', '.docx', '.txt', '.md', '.csv', '.json'];

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export default function DocumentsPage() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<Document[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await fetch('/api/documents').then((r) => r.json());
      if (!data.success) throw new Error(data.error);
      setDocuments(data.documents);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Could not load your documents.');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request returns
    void load();
  }, [load]);

  /** Works through a long file in steps. Stopping early is fine: the list offers to continue. */
  const finish = async (id: string, name: string, pending: number) => {
    const show = (left: number) =>
      setBusy(`Indexing ${name}: ${left} passages left. Free Gemini keys allow 100 a minute.`);
    show(pending);
    await finishIndexing(id, show);
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length || busy) return;
    setError(null);
    const problems: string[] = [];
    let lastId: string | null = null;

    for (const file of Array.from(files)) {
      if (!EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext))) {
        problems.push(`${file.name}: this file type is not supported.`);
        continue;
      }
      setBusy(`Reading ${file.name}. Long files can take a minute.`);
      const body = new FormData();
      body.append('file', file);
      try {
        const res = await fetch('/api/upload', { method: 'POST', body });
        const data = await res.json();
        if (data.success) {
          lastId = data.documentId;
          if (data.pendingEmbeddings > 0) await finish(data.documentId, file.name, data.pendingEmbeddings);
        } else problems.push(`${file.name}: ${data.error}`);
      } catch {
        problems.push(`${file.name}: the upload did not finish. Check the file size and try again.`);
      }
    }

    if (inputRef.current) inputRef.current.value = '';
    setBusy(null);
    if (problems.length > 0) setError(problems.join('\n'));
    // One file: go straight to asking about it.
    if (lastId && files.length === 1) router.push(`/dashboard/chat?doc=${lastId}`);
    else void load();
  };

  const addSample = async () => {
    setError(null);
    setBusy('Opening the sample document…');
    const data = await fetch('/api/documents/sample', { method: 'POST' })
      .then((r) => r.json())
      .catch(() => ({ success: false, error: 'Could not reach the server.' }));
    if (data.success) router.push(`/dashboard/chat?doc=${data.documentId}`);
    else {
      setError(data.error);
      setBusy(null);
    }
  };

  const remove = async (doc: Document) => {
    if (!confirm(`Delete ${doc.filename}? This cannot be undone.`)) return;
    const data = await fetch(`/api/documents?id=${doc.id}`, { method: 'DELETE' })
      .then((r) => r.json())
      .catch(() => ({ success: false, error: 'Could not reach the server.' }));
    if (data.success) setDocuments((all) => all?.filter((d) => d.id !== doc.id) ?? null);
    else setError(data.error);
  };

  const action =
    'inline-flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors hover:bg-secondary';

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-4xl px-5 py-8 lg:py-12">
        <h2 className="text-3xl font-bold tracking-[-0.03em]">Documents</h2>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void upload(e.dataTransfer.files);
          }}
          className={`mt-6 flex flex-col items-center rounded-2xl border-2 border-dashed px-6 py-12 text-center transition-colors ${
            dragging ? 'border-primary bg-highlight/40' : 'border-input'
          }`}
        >
          {busy ? (
            <p role="status" className="flex items-center gap-3 py-6 font-medium">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-primary" />
              {busy}
            </p>
          ) : (
            <>
              <p className="text-lg font-semibold">{dragging ? 'Drop to upload' : 'Drop files here'}</p>
              <p className="mt-1 text-muted-foreground">PDF, DOCX, TXT, Markdown, CSV or JSON</p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-primary px-5 font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  <Upload className="h-4 w-4" aria-hidden />
                  Choose files
                </button>
                <button
                  type="button"
                  onClick={addSample}
                  className="inline-flex h-11 cursor-pointer items-center rounded-lg border border-input px-5 font-semibold transition-colors hover:bg-secondary"
                >
                  Use a sample PDF
                </button>
              </div>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            multiple
            hidden
            accept={EXTENSIONS.join(',')}
            onChange={(e) => void upload(e.target.files)}
          />
        </div>

        {error && (
          <p role="alert" className="mt-4 whitespace-pre-line rounded-lg bg-destructive/8 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}

        {documents && documents.length > 0 && (
          <ul className="mt-10 divide-y divide-border border-y border-border">
            {documents.map((doc) => (
              <li key={doc.id} className="flex flex-col gap-3 py-5 sm:flex-row sm:items-start sm:gap-6">
                <div className="min-w-0 flex-1">
                  <h3 className="break-words font-semibold">{doc.filename}</h3>
                  {doc.summary && (
                    <p className="mt-1 line-clamp-2 leading-relaxed text-muted-foreground">{doc.summary}</p>
                  )}
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    {doc.is_sample ? 'Shared sample, ' : ''}
                    {formatSize(doc.file_size)}, added {new Date(doc.uploaded_at).toLocaleDateString()}
                  </p>
                  {!doc.is_sample && Boolean(doc.pending_embeddings) && !busy && (
                    <button
                      type="button"
                      onClick={async () => {
                        await finish(doc.id, doc.filename, doc.pending_embeddings!);
                        setBusy(null);
                        void load();
                      }}
                      className="mt-2 cursor-pointer text-sm font-semibold text-primary underline-offset-4 hover:underline"
                    >
                      Finish indexing ({doc.pending_embeddings} passages left)
                    </button>
                  )}
                </div>
                <div className="-ml-3 flex shrink-0 items-center sm:ml-0">
                  <Link href={`/dashboard/chat?doc=${doc.id}`} className={`${action} text-primary`}>
                    <MessageSquareText className="h-4 w-4" aria-hidden />
                    Ask
                  </Link>
                  <Link href={`/dashboard/chat?doc=${doc.id}&ask=summary`} className={action}>
                    <ScrollText className="h-4 w-4" aria-hidden />
                    Summarize
                  </Link>
                  {!doc.is_sample && (
                    <button
                      type="button"
                      onClick={() => remove(doc)}
                      aria-label={`Delete ${doc.filename}`}
                      className={`${action} cursor-pointer text-muted-foreground hover:text-destructive`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
