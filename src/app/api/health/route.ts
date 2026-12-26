import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import { sql } from '@/lib/db/db';

export const dynamic = 'force-dynamic';

/** GET: measured database latency and how much of the user's library is embedded. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();

  const start = Date.now();
  try {
    await sql`SELECT 1`;
    const databaseMs = Date.now() - start;
    const [chunks] = await sql`
      SELECT COUNT(*)::int AS total, COUNT(dc.embedding)::int AS embedded
      FROM document_chunks dc JOIN documents d ON d.id = dc.document_id
      WHERE d.user_id = ${user.id} OR d.user_id IS NULL
    `;
    return NextResponse.json({
      success: true,
      databaseMs,
      chunks,
      geminiKey: Boolean(process.env.GEMINI_API_KEY),
      nvidiaKey: Boolean(process.env.NVIDIA_API_KEY),
    });
  } catch (err) {
    console.error('Health check failed:', err);
    return NextResponse.json({ success: false, error: 'The database did not respond.' }, { status: 503 });
  }
}
