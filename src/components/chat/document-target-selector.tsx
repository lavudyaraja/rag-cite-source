'use client';

import type { Document } from '@/types/rag';

interface DocumentTargetSelectorProps {
  documents: Document[];
  selectedIds: string[];
  onSelectionChange: (ids: string[]) => void;
  legend: string;
  /** Adds an "All documents" choice, stored as an empty selection. */
  allowAll?: boolean;
}

export default function DocumentTargetSelector({
  documents,
  selectedIds,
  onSelectionChange,
  legend,
  allowAll = false,
}: DocumentTargetSelectorProps) {
  const row = 'flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-secondary';

  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-3 text-sm text-muted-foreground">{legend}</legend>
      {allowAll && <label className={`${row} font-semibold`}>
        <input
          type="checkbox"
          checked={selectedIds.length === 0}
          onChange={() => onSelectionChange([])}
          className="h-4 w-4 accent-primary"
        />
        All documents
      </label>}
      {documents.map((doc) => (
        <label key={doc.id} className={row}>
          <input
            type="checkbox"
            checked={selectedIds.includes(doc.id)}
            onChange={(e) =>
              onSelectionChange(
                e.target.checked ? [...selectedIds, doc.id] : selectedIds.filter((id) => id !== doc.id)
              )
            }
            className="h-4 w-4 shrink-0 accent-primary"
          />
          <span className="min-w-0 break-words">{doc.filename}</span>
        </label>
      ))}
    </fieldset>
  );
}
