import { sql } from '@/lib/db/db';

const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** True for the user's own documents and for shared samples (no owner). */
export async function canReadDocument(userId: string, documentId: string): Promise<boolean> {
  if (!UUID_PATTERN.test(documentId)) return false;
  const rows = await sql`
    SELECT 1 FROM documents
    WHERE id = ${documentId} AND (user_id = ${userId} OR user_id IS NULL)
  `;
  return rows.length > 0;
}
