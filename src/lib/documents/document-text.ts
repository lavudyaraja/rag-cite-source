import { sql } from '@/lib/db/db';

export interface DocumentText {
  filename: string;
  /** Page-labelled text for a prompt. */
  text: string;
  /** True when the document was over the limit and only evenly spaced parts are included. */
  partial: boolean;
}

/** Loads the text of a document this user may read, or null. */
export async function loadDocumentText(
  userId: string,
  documentId: string,
  maxChars: number
): Promise<DocumentText | null> {
  const [doc] = await sql`
    SELECT filename FROM documents
    WHERE id::text = ${documentId} AND (user_id = ${userId} OR user_id IS NULL)
  `;
  if (!doc) return null;

  const chunks = (await sql`
    SELECT page_number, content FROM document_chunks
    WHERE document_id = ${documentId}
    ORDER BY chunk_index
  `) as { page_number: number; content: string }[];
  if (chunks.length === 0) return null;

  const labelled = chunks.map((c) => `[Page ${c.page_number}] ${c.content}`);
  const total = labelled.reduce((sum, part) => sum + part.length + 2, 0);
  const partial = total > maxChars;
  const step = partial ? total / maxChars : 1;
  const parts: string[] = [];
  let used = 0;
  for (let i = 0; Math.floor(i) < labelled.length; i += step) {
    const part = labelled[Math.floor(i)];
    if (parts.length > 0 && used + part.length > maxChars) break;
    parts.push(part);
    used += part.length + 2;
  }
  return { filename: doc.filename, text: parts.join('\n\n'), partial };
}
