import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import { sql } from '@/lib/db/db';
import { getEmbeddingsBatch } from '@/lib/ai/gemini';
import { isQuotaExceededError } from '@/lib/ai/gemini-errors';

export const maxDuration = 60;

/**
 * POST { documentId }: embeds the next chunks of the user's document that have none.
 * Gemini limits embeddings per minute, so long files finish over several calls.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { documentId } = await request.json().catch(() => ({}));

  const pending = await sql`
    SELECT dc.id, dc.content, COUNT(*) OVER ()::int AS total
    FROM document_chunks dc JOIN documents d ON d.id = dc.document_id
    WHERE d.id::text = ${String(documentId)} AND d.user_id = ${user.id} AND dc.embedding IS NULL
    ORDER BY dc.chunk_index
    LIMIT 50
  `;
  if (pending.length === 0) return NextResponse.json({ success: true, remaining: 0 });

  try {
    const vectors = await getEmbeddingsBatch(pending.map((c) => c.content));
    await sql`
      UPDATE document_chunks dc SET embedding = v.embedding::vector
      FROM unnest(${pending.map((c) => c.id)}::uuid[], ${vectors.map((v) => JSON.stringify(v))}::text[]) v(id, embedding)
      WHERE dc.id = v.id
    `;
    return NextResponse.json({ success: true, remaining: pending[0].total - pending.length });
  } catch (err) {
    const busy = isQuotaExceededError(err);
    if (!busy) console.error('Embedding failed:', err);
    return NextResponse.json(
      { success: false, busy, remaining: pending[0].total, error: 'Indexing is paused for now.' },
      { status: busy ? 429 : 502 }
    );
  }
}
