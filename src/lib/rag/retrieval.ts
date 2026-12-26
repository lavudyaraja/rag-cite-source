import { sql } from '@/lib/db/db';
import { getEmbeddingsBatch } from '@/lib/ai/gemini';
import { expandQuery } from '@/lib/ai/llm-provider';
import type { RetrievedChunk } from '@/types/rag';

/** A chunk plus the wider section text that goes into the prompt. */
export interface PromptChunk extends RetrievedChunk {
  contextContent: string;
}

export interface RetrievalOptions {
  /** Results are limited to this user's documents and the shared samples. */
  userId: string;
  query: string;
  documentIds?: string[];
  topK?: number;
  rrfConstant?: number;
}

export interface RetrievalResult {
  originalQuery: string;
  expandedQueries: string[];
  embeddingTimeMs: number;
  dbRetrievalTimeMs: number;
  totalChunksFound: number;
  retrievedChunks: RetrievedChunk[];
  topChunks: PromptChunk[];
  totalLatencyMs: number;
}

function resolveContextContent(content: string, metadata: unknown): string {
  const parent = (metadata as { parentContent?: unknown } | null)?.parentContent;
  return typeof parent === 'string' && parent.trim() ? parent : content;
}

export async function runHybridRetrieval({
  userId,
  query,
  documentIds,
  topK = 5,
  rrfConstant = 60,
}: RetrievalOptions): Promise<RetrievalResult> {
  const startTime = Date.now();
  const expandedQueries = await expandQuery(query);

  const embeddingStartTime = Date.now();
  const queryEmbeddings = await getEmbeddingsBatch(expandedQueries);
  const embeddingTime = Date.now() - embeddingStartTime;

  const dbStartTime = Date.now();
  // null means "every document this user can read"
  const scope = Array.isArray(documentIds) && documentIds.length > 0 ? documentIds : null;
  const retrievalPromises: Promise<Record<string, unknown>[]>[] = [];

  expandedQueries.forEach((expandedQuery, idx) => {
    const vectorJson = JSON.stringify(queryEmbeddings[idx]);

    // Pick the user's chunks first, then rank them exactly. Filtering after an
    // approximate index scan could drop matches when other users have more data.
    const vectorPromise = sql`
      WITH readable AS MATERIALIZED (
        SELECT dc.id, dc.document_id, dc.content, dc.page_number, dc.chunk_index, dc.metadata,
               dc.embedding, d.filename
        FROM document_chunks dc
        JOIN documents d ON dc.document_id = d.id
        WHERE (d.user_id = ${userId} OR d.user_id IS NULL)
          AND (${scope}::uuid[] IS NULL OR d.id = ANY(${scope}::uuid[]))
          AND dc.embedding IS NOT NULL
      )
      SELECT id, document_id, content, page_number, chunk_index, metadata, filename
      FROM readable
      ORDER BY embedding <=> ${vectorJson}::vector
      LIMIT 30
    `;

    // Match any word of the question, and let the rank favour passages with more of them.
    // plainto_tsquery alone requires every word, which full questions almost never meet.
    const textPromise = sql`
      WITH q AS (
        SELECT replace(plainto_tsquery('english', ${expandedQuery})::text, '&', '|')::tsquery AS words
      )
      SELECT dc.id, dc.document_id, dc.content, dc.page_number, dc.chunk_index, dc.metadata, d.filename
      FROM document_chunks dc
      JOIN documents d ON dc.document_id = d.id
      CROSS JOIN q
      WHERE dc.tsv @@ q.words
        AND (d.user_id = ${userId} OR d.user_id IS NULL)
        AND (${scope}::uuid[] IS NULL OR d.id = ANY(${scope}::uuid[]))
      ORDER BY ts_rank(dc.tsv, q.words) DESC
      LIMIT 30
    `;

    retrievalPromises.push(vectorPromise, textPromise);
  });

  const dbResults = await Promise.all(retrievalPromises);
  const dbTime = Date.now() - dbStartTime;

  const chunkMap = new Map<string, PromptChunk>();

  expandedQueries.forEach((expandedQuery, idx) => {
    const vectorResults = dbResults[idx * 2];
    const textResults = dbResults[idx * 2 + 1];

    vectorResults.forEach((row: Record<string, unknown>, rankIdx: number) => {
      const rank = rankIdx + 1;
      const id = row.id as string;
      if (!chunkMap.has(id)) {
        chunkMap.set(id, {
          id,
          documentId: row.document_id as string,
          content: row.content as string,
          contextContent: resolveContextContent(row.content as string, row.metadata),
          pageNumber: row.page_number as number,
          chunkIndex: row.chunk_index as number,
          filename: row.filename as string,
          rrfScore: 0,
          vectorRank: rank,
          textRank: null,
          sourceQueries: [],
        });
      }
      const item = chunkMap.get(id)!;
      item.rrfScore += 1.0 / (rrfConstant + rank);
      if (item.vectorRank === null || rank < item.vectorRank) item.vectorRank = rank;
      if (!item.sourceQueries.includes(expandedQuery)) item.sourceQueries.push(expandedQuery);
    });

    textResults.forEach((row: Record<string, unknown>, rankIdx: number) => {
      const rank = rankIdx + 1;
      const id = row.id as string;
      if (!chunkMap.has(id)) {
        chunkMap.set(id, {
          id,
          documentId: row.document_id as string,
          content: row.content as string,
          contextContent: resolveContextContent(row.content as string, row.metadata),
          pageNumber: row.page_number as number,
          chunkIndex: row.chunk_index as number,
          filename: row.filename as string,
          rrfScore: 0,
          vectorRank: null,
          textRank: rank,
          sourceQueries: [],
        });
      }
      const item = chunkMap.get(id)!;
      item.rrfScore += 1.0 / (rrfConstant + rank);
      if (item.textRank === null || rank < item.textRank) item.textRank = rank;
      if (!item.sourceQueries.includes(expandedQuery)) item.sourceQueries.push(expandedQuery);
    });
  });

  const sortedChunks = Array.from(chunkMap.values()).sort((a, b) => b.rrfScore - a.rrfScore);
  let topChunks = sortedChunks.slice(0, topK);

  if (topChunks.length === 0) {
    const fallbackChunks = await sql`
      SELECT dc.id, dc.document_id, dc.content, dc.page_number, dc.chunk_index, dc.metadata, d.filename
      FROM document_chunks dc
      JOIN documents d ON dc.document_id = d.id
      WHERE (d.user_id = ${userId} OR d.user_id IS NULL)
        AND (${scope}::uuid[] IS NULL OR d.id = ANY(${scope}::uuid[]))
      ORDER BY d.uploaded_at DESC, dc.chunk_index ASC
      LIMIT 8
    `;

    if (fallbackChunks.length > 0) {
      topChunks = fallbackChunks.map((c: Record<string, unknown>) => ({
        id: c.id as string,
        documentId: c.document_id as string,
        content: c.content as string,
        contextContent: resolveContextContent(c.content as string, c.metadata),
        pageNumber: c.page_number as number,
        chunkIndex: c.chunk_index as number,
        filename: c.filename as string,
        rrfScore: 0.1,
        vectorRank: null,
        textRank: null,
        sourceQueries: [query],
      }));
    }
  }

  const formatChunk = (c: PromptChunk): RetrievedChunk => ({
    id: c.id,
    documentId: c.documentId,
    content: c.content,
    pageNumber: c.pageNumber,
    filename: c.filename,
    chunkIndex: c.chunkIndex,
    rrfScore: Number(c.rrfScore.toFixed(5)),
    vectorRank: c.vectorRank,
    textRank: c.textRank,
    sourceQueries: c.sourceQueries,
  });

  const displayChunks = (sortedChunks.length > 0 ? sortedChunks.slice(0, 15) : topChunks).map(formatChunk);

  return {
    originalQuery: query,
    expandedQueries,
    embeddingTimeMs: embeddingTime,
    dbRetrievalTimeMs: dbTime,
    totalChunksFound: Math.max(sortedChunks.length, topChunks.length),
    retrievedChunks: displayChunks,
    topChunks,
    totalLatencyMs: Date.now() - startTime,
  };
}
