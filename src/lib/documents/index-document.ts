import crypto from 'crypto';
import { sql } from '@/lib/db/db';
import { saveDocumentImages } from './document-assets';
import { generateDocumentCatalog, type DocumentCatalog } from './document-catalog';
import { saveDocumentFile } from './document-file-store';
import { getEmbeddingsBatch } from '@/lib/ai/gemini';
import { formatUserFacingError, isQuotaExceededError } from '@/lib/ai/gemini-errors';
import { parseAndChunkFile } from './parser';

/** An indexing failure whose message is safe to show to the user. */
export class IndexingError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function getSectionKey(metadata: Record<string, unknown> | undefined, chunkIndex: number): string {
  if (metadata?.sectionKey && typeof metadata.sectionKey === 'string') {
    return metadata.sectionKey;
  }
  return `legacy-${chunkIndex}`;
}

function getContentHash(metadata: Record<string, unknown> | undefined, content: string): string {
  if (metadata?.contentHash && typeof metadata.contentHash === 'string') {
    return metadata.contentHash;
  }
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);
}

async function insertChunkBatch(
  docId: string,
  chunks: { chunkIndex: number; pageNumber: number; content: string; metadata?: object }[],
  embeddings: (number[] | null)[]
) {
  const insertBatchSize = 50;
  for (let i = 0; i < chunks.length; i += insertBatchSize) {
    const chunkBatch = chunks.slice(i, i + insertBatchSize);

    let query = `
      INSERT INTO document_chunks (document_id, chunk_index, page_number, content, embedding, tsv, metadata)
      VALUES 
    `;

    const params: unknown[] = [];
    const valueStrings: string[] = [];

    for (let j = 0; j < chunkBatch.length; j++) {
      const offset = params.length;
      const chunkGlobalIndex = i + j;
      const embeddingVal = embeddings[chunkGlobalIndex]
        ? JSON.stringify(embeddings[chunkGlobalIndex])
        : null;

      const metadataVal = chunkBatch[j].metadata
        ? JSON.stringify(chunkBatch[j].metadata)
        : null;

      if (embeddingVal) {
        valueStrings.push(`(
          $${offset + 1}, 
          $${offset + 2}, 
          $${offset + 3}, 
          $${offset + 4}, 
          $${offset + 5}::vector, 
          to_tsvector('english', $${offset + 4}),
          $${offset + 6}::jsonb
        )`);

        params.push(
          docId,
          chunkBatch[j].chunkIndex,
          chunkBatch[j].pageNumber,
          chunkBatch[j].content,
          embeddingVal,
          metadataVal
        );
      } else {
        valueStrings.push(`(
          $${offset + 1}, 
          $${offset + 2}, 
          $${offset + 3}, 
          $${offset + 4}, 
          NULL, 
          to_tsvector('english', $${offset + 4}),
          $${offset + 5}::jsonb
        )`);

        params.push(
          docId,
          chunkBatch[j].chunkIndex,
          chunkBatch[j].pageNumber,
          chunkBatch[j].content,
          metadataVal
        );
      }
    }

    query += valueStrings.join(', ');
    await (sql as any).query(query, params);
  }
}

/**
 * Parses, embeds and stores a file in the user's library. Uploading a new version
 * of the same filename only re-embeds the sections that changed.
 */
export async function indexDocument(
  userId: string,
  filename: string,
  buffer: Buffer,
  presetCatalog?: DocumentCatalog
) {
  const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');

  const existingDocs = await sql`
    SELECT id, file_hash FROM documents 
    WHERE filename = ${filename} AND user_id = ${userId}
    LIMIT 1
  `;
  const isReupload = existingDocs.length > 0;
  const existingDocId = isReupload ? existingDocs[0].id : null;

  if (isReupload && existingDocs[0].file_hash === fileHash) {
    return {
              documentId: existingDocId,
      filename,
      chunksIndexed: 0,
      incremental: true,
      unchanged: true,
      pendingEmbeddings: 0,
      message: 'File unchanged — skipped re-indexing',
    };
  }

  const { chunks, tablesExtracted, imagesCaptioned, extractedImages } =
    await parseAndChunkFile(buffer, filename);

  if (chunks.length === 0) {
    throw new IndexingError('We could not find any text in this file.', 422);
  }

  const catalog =
    presetCatalog ?? (await generateDocumentCatalog(filename, chunks.map((c) => c.content)));

  let idsToDelete: string[] = [];
  let chunksToEmbed = chunks;
  let unchangedCount = 0;

  if (isReupload && existingDocId) {
    const existingChunks = await sql`
      SELECT id, content, metadata, chunk_index FROM document_chunks WHERE document_id = ${existingDocId}
    `;

    const unchangedKeys = new Set<string>();
    const existingBySection = new Map<string, { id: string; contentHash: string }>();

    for (const row of existingChunks) {
      const meta = (row.metadata as Record<string, unknown>) || {};
      const sectionKey = getSectionKey(meta, row.chunk_index ?? 0);
      const contentHash = getContentHash(meta, row.content || '');
      existingBySection.set(sectionKey, { id: row.id, contentHash });
    }

    for (const chunk of chunks) {
      const meta = (chunk.metadata as Record<string, unknown>) || {};
      const sectionKey = getSectionKey(meta, chunk.chunkIndex);
      const contentHash = getContentHash(meta, chunk.content);
      const existing = existingBySection.get(sectionKey);
      if (existing && existing.contentHash === contentHash) {
        unchangedKeys.add(sectionKey);
      }
    }

    unchangedCount = unchangedKeys.size;
    chunksToEmbed = chunks.filter((c) => {
      const meta = (c.metadata as Record<string, unknown>) || {};
      const sectionKey = getSectionKey(meta, c.chunkIndex);
      return !unchangedKeys.has(sectionKey);
    });

    idsToDelete = existingChunks
      .filter((row) => {
        const meta = (row.metadata as Record<string, unknown>) || {};
        const sectionKey = getSectionKey(meta, row.chunk_index ?? 0);
        return !unchangedKeys.has(sectionKey);
      })
      .map((row) => row.id as string);
  }

  // Gemini limits embeddings per minute. Chunks past the limit are stored without one:
  // keyword search finds them at once, and /api/documents/embed fills in the rest.
  const embeddings: (number[] | null)[] = [];
  try {
    const batchSize = 50;
    for (let i = 0; i < chunksToEmbed.length; i += batchSize) {
      const texts = chunksToEmbed.slice(i, i + batchSize).map((c) => c.content);
      embeddings.push(...(await getEmbeddingsBatch(texts)));
    }
  } catch (embErr) {
    if (!isQuotaExceededError(embErr)) {
      console.error('Failed to generate embeddings during upload:', embErr);
      throw new IndexingError(formatUserFacingError(embErr), 502);
    }
  }
  const pendingEmbeddings = chunksToEmbed.length - embeddings.length;

  let docId: string;
  if (existingDocId) {
    docId = existingDocId;

    if (idsToDelete.length > 0) {
      await (sql as any).query(
        `DELETE FROM document_chunks WHERE id = ANY($1::uuid[])`,
        [idsToDelete]
      );
    }

    await sql`
      UPDATE documents
      SET file_size = ${buffer.length},
          chunk_count = ${chunks.length},
          file_hash = ${fileHash},
          summary = ${catalog.summary},
          tags = ${JSON.stringify(catalog.tags)}::jsonb,
          questions = ${JSON.stringify(catalog.questions)}::jsonb,
          uploaded_at = NOW()
      WHERE id = ${docId}
    `;
  } else {
    const docResult = await sql`
      INSERT INTO documents (user_id, filename, file_size, chunk_count, file_hash, summary, tags, questions)
      VALUES (
        ${userId},
        ${filename},
        ${buffer.length},
        ${chunks.length},
        ${fileHash},
        ${catalog.summary},
        ${JSON.stringify(catalog.tags)}::jsonb,
        ${JSON.stringify(catalog.questions)}::jsonb
      )
      RETURNING id
    `;
    docId = docResult[0].id;
  }

  try {
    await saveDocumentFile(docId, buffer, filename);
    if (extractedImages.length > 0) {
      saveDocumentImages(docId, extractedImages);
    }
  } catch (fileErr) {
    console.error('Failed to persist original document file:', fileErr);
    throw new IndexingError('The original file could not be saved. Please try again.', 500);
  }

  if (chunksToEmbed.length > 0) {
    await insertChunkBatch(docId, chunksToEmbed, embeddings);
  }

  return {
          documentId: docId,
    filename,
    chunksIndexed: chunksToEmbed.length,
    totalChunks: chunks.length,
    tablesExtracted,
    imagesCaptioned,
    summary: catalog.summary,
    tags: catalog.tags,
    incremental: isReupload,
    unchangedChunks: unchangedCount,
    deletedChunks: idsToDelete.length,
    pendingEmbeddings,
  };
}
