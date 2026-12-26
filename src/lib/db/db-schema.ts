import { sql } from './db';

let schemaReady: Promise<void> | null = null;

/**
 * Creates or upgrades every table the app needs. Safe to call on each request:
 * it runs once per server instance and skips all DDL when the schema is current.
 *
 * Ownership rule: rows with a user_id belong to that user. Documents without one
 * are read-only samples that every signed-in user can search.
 */
export function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = migrate().catch((err) => {
      schemaReady = null; // let the next request retry
      throw err;
    });
  }
  return schemaReady;
}

async function migrate(): Promise<void> {
  const [state] = await sql`
    SELECT to_regclass('public.collections_user_idx') IS NOT NULL
       AND to_regclass('public.query_logs_user_idx') IS NOT NULL AS current
  `;
  if (state.current) return;

  await sql.transaction([
    sql`CREATE EXTENSION IF NOT EXISTS vector`,

    sql`CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      plan TEXT NOT NULL DEFAULT 'free',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    sql`ALTER TABLE users ADD COLUMN IF NOT EXISTS is_guest BOOLEAN NOT NULL DEFAULT FALSE`,

    sql`CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    sql`CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id)`,

    sql`CREATE TABLE IF NOT EXISTS documents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      filename TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      chunk_count INTEGER NOT NULL DEFAULT 0,
      uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    sql`ALTER TABLE documents
      ADD COLUMN IF NOT EXISTS summary TEXT,
      ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS questions JSONB DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS file_hash TEXT,
      ADD COLUMN IF NOT EXISTS file_data_base64 TEXT,
      ADD COLUMN IF NOT EXISTS file_extension TEXT,
      ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE`,
    sql`CREATE INDEX IF NOT EXISTS documents_user_idx ON documents (user_id)`,

    sql`CREATE TABLE IF NOT EXISTS document_chunks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      chunk_index INTEGER NOT NULL,
      page_number INTEGER,
      content TEXT NOT NULL,
      embedding vector(768),
      tsv TSVECTOR,
      metadata JSONB
    )`,
    sql`CREATE INDEX IF NOT EXISTS document_chunks_document_idx ON document_chunks (document_id)`,
    sql`CREATE INDEX IF NOT EXISTS document_chunks_tsv_idx ON document_chunks USING gin (tsv)`,

    sql`CREATE TABLE IF NOT EXISTS chat_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title TEXT NOT NULL DEFAULT 'New conversation',
      messages JSONB NOT NULL DEFAULT '[]'::jsonb,
      selected_doc_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    sql`ALTER TABLE chat_sessions ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE`,
    sql`CREATE INDEX IF NOT EXISTS chat_sessions_user_idx ON chat_sessions (user_id, updated_at DESC)`,

    sql`CREATE TABLE IF NOT EXISTS bookmarks (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      session_id TEXT NOT NULL,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      sources JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    sql`CREATE UNIQUE INDEX IF NOT EXISTS bookmarks_once_idx ON bookmarks (user_id, md5(question || answer))`,

    sql`CREATE TABLE IF NOT EXISTS collections (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      document_ids JSONB NOT NULL DEFAULT '[]'::jsonb
    )`,
    sql`CREATE INDEX IF NOT EXISTS collections_user_idx ON collections (user_id)`,

    sql`CREATE TABLE IF NOT EXISTS auth_attempts (
      key TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    sql`CREATE INDEX IF NOT EXISTS auth_attempts_key_idx ON auth_attempts (key, created_at)`,

    sql`CREATE TABLE IF NOT EXISTS query_logs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      query TEXT NOT NULL,
      latency_ms INTEGER NOT NULL,
      embedding_time_ms INTEGER NOT NULL,
      db_time_ms INTEGER NOT NULL,
      total_chunks INTEGER NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`,
    sql`ALTER TABLE query_logs ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE`,
    sql`CREATE INDEX IF NOT EXISTS query_logs_user_idx ON query_logs (user_id, created_at DESC)`,
  ]);
}
