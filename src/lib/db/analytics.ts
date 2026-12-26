import { sql } from './db';
import { ensureSchema } from './db-schema';

interface LogMetricsParams {
  userId: string;
  query: string;
  latencyMs: number;
  embeddingTimeMs: number;
  dbTimeMs: number;
  totalChunks: number;
}

/**
 * Logs search query timing and performance metrics to Neon DB.
 */
export async function logQueryMetrics({
  userId,
  query,
  latencyMs,
  embeddingTimeMs,
  dbTimeMs,
  totalChunks,
}: LogMetricsParams) {
  try {
    await ensureSchema();
    
    // Trim query to avoid storing massive prompts/errors if any
    const truncatedQuery = query.length > 500 ? query.substring(0, 500) + '...' : query;

    await sql`
      INSERT INTO query_logs (user_id, query, latency_ms, embedding_time_ms, db_time_ms, total_chunks)
      VALUES (${userId}, ${truncatedQuery}, ${latencyMs}, ${embeddingTimeMs}, ${dbTimeMs}, ${totalChunks})
    `;
  } catch (err) {
    console.error('Error logging query metrics to database:', err);
  }
}
