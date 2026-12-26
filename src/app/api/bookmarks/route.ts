import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import { sql } from '@/lib/db/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const bookmarks = await sql`
    SELECT id, session_id, question, answer, sources, created_at FROM bookmarks
    WHERE user_id = ${user.id}
    ORDER BY created_at DESC
  `;
  return NextResponse.json({ success: true, bookmarks });
}

/** POST { sessionId, question, answer, sources }: saves an answer, once. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { sessionId, question, answer, sources } = await request.json().catch(() => ({}));
  if (typeof question !== 'string' || typeof answer !== 'string' || !answer.trim()) {
    return NextResponse.json({ success: false, error: 'Nothing to bookmark.' }, { status: 400 });
  }
  const [bookmark] = await sql`
    INSERT INTO bookmarks (user_id, session_id, question, answer, sources)
    VALUES (${user.id}, ${String(sessionId ?? '')}, ${question}, ${answer}, ${JSON.stringify(sources ?? [])}::jsonb)
    ON CONFLICT (user_id, md5(question || answer)) DO UPDATE SET session_id = EXCLUDED.session_id
    RETURNING id
  `;
  return NextResponse.json({ success: true, id: bookmark.id });
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const id = new URL(request.url).searchParams.get('id');
  await sql`DELETE FROM bookmarks WHERE id::text = ${id} AND user_id = ${user.id}`;
  return NextResponse.json({ success: true });
}
