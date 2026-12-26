'use client';

import { useState } from 'react';
import Link from 'next/link';
import DocumentTargetSelector from '@/components/chat/document-target-selector';
import PageFrame, { EmptyState, fieldClass, plainButton, primaryButton } from '@/components/layout/page-frame';
import { useApi, useLibrary } from '@/hooks/use-api';
import { api, errorText } from '@/lib/client/api-client';

interface Collection {
  id: string;
  name: string;
  document_ids: string[];
}

export default function CollectionsPage() {
  const { documents } = useLibrary();
  const { data, error, setError, reload } = useApi<{ collections: Collection[] }>('/api/collections');
  const [draft, setDraft] = useState<{ id?: string; name: string; documentIds: string[] } | null>(null);
  const collections = data?.collections;

  const change = async (request: Promise<unknown>) => {
    try {
      await request;
      setDraft(null);
      await reload();
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <PageFrame
      title="Collections"
      description="Group documents by subject, then ask questions across the whole group."
      error={error}
      actions={
        documents && documents.length > 0 && !draft ? (
          <button type="button" className={primaryButton} onClick={() => setDraft({ name: '', documentIds: [] })}>
            New collection
          </button>
        ) : undefined
      }
    >
      {documents?.length === 0 && (
        <EmptyState text="Add documents first, then group them here." href="/dashboard/documents" action="Add documents" />
      )}

      {draft && documents && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void change(api('/api/collections', { body: draft }));
          }}
          className="mb-10 flex max-w-xl flex-col gap-5 rounded-2xl border border-border p-5 sm:p-6"
        >
          <div>
            <label htmlFor="collection-name" className="mb-2 block text-sm font-semibold">
              Name
            </label>
            <input
              id="collection-name"
              required
              maxLength={80}
              autoFocus
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className={fieldClass}
            />
          </div>
          <DocumentTargetSelector
            legend="Documents in this collection"
            documents={documents}
            selectedIds={draft.documentIds}
            onSelectionChange={(documentIds) => setDraft({ ...draft, documentIds })}
          />
          <div className="flex gap-2">
            <button type="submit" className={primaryButton} disabled={draft.documentIds.length === 0}>
              Save collection
            </button>
            <button type="button" className={plainButton} onClick={() => setDraft(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {collections?.length === 0 && !draft && documents && documents.length > 0 && (
        <p className="text-muted-foreground">You have no collections yet.</p>
      )}
      <ul className="divide-y divide-border">
        {collections?.map((c) => (
          <li key={c.id} className="flex flex-col gap-4 py-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <h3 className="text-lg font-semibold">{c.name}</h3>
              <p className="mt-1 break-words text-muted-foreground">
                {documents
                  ?.filter((d) => c.document_ids.includes(d.id))
                  .map((d) => d.filename)
                  .join(', ') || 'No documents left in this collection'}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              {c.document_ids.length > 0 && (
                <Link href={`/dashboard/chat?docs=${c.document_ids.join(',')}`} className={primaryButton}>
                  Ask
                </Link>
              )}
              <button type="button" className={plainButton} onClick={() => setDraft({ id: c.id, name: c.name, documentIds: c.document_ids })}>
                Edit
              </button>
              <button
                type="button"
                className={plainButton}
                onClick={() => {
                  if (confirm(`Delete the collection "${c.name}"? Its documents stay in your library.`))
                    void change(api(`/api/collections?id=${c.id}`, { method: 'DELETE' }));
                }}
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </PageFrame>
  );
}
