import { sql } from './db';
import type { ChatMessage, ChatSession } from '@/types/rag';

interface DbRow {
  id: string;
  title: string;
  messages: ChatMessage[];
  selected_doc_ids: string[];
  created_at: string;
  updated_at: string;
}

function rowToSession(row: DbRow): ChatSession {
  return {
    id: row.id,
    title: row.title,
    messages: Array.isArray(row.messages) ? row.messages : [],
    selectedDocIds: Array.isArray(row.selected_doc_ids) ? row.selected_doc_ids : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listChatSessions(userId: string): Promise<ChatSession[]> {
  const rows = await sql`
    SELECT id, title, messages, selected_doc_ids, created_at, updated_at
    FROM chat_sessions
    WHERE user_id = ${userId}
    ORDER BY updated_at DESC
    LIMIT 100
  `;
  return (rows as DbRow[]).map(rowToSession);
}

export async function upsertChatSession(
  userId: string,
  session: ChatSession
): Promise<ChatSession | null> {
  const rows = await sql`
    INSERT INTO chat_sessions (id, user_id, title, messages, selected_doc_ids, updated_at)
    VALUES (
      ${session.id}::uuid,
      ${userId},
      ${session.title},
      ${JSON.stringify(session.messages)}::jsonb,
      ${JSON.stringify(session.selectedDocIds)}::jsonb,
      NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      messages = EXCLUDED.messages,
      selected_doc_ids = EXCLUDED.selected_doc_ids,
      updated_at = NOW()
    WHERE chat_sessions.user_id = ${userId}
    RETURNING id, title, messages, selected_doc_ids, created_at, updated_at
  `;
  // No row comes back when the id belongs to someone else.
  return rows[0] ? rowToSession(rows[0] as DbRow) : null;
}

export async function deleteChatSession(userId: string, id: string): Promise<void> {
  await sql`DELETE FROM chat_sessions WHERE id::text = ${id} AND user_id = ${userId}`;
}
