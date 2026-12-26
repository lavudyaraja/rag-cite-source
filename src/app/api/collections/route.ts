import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import { sql } from '@/lib/db/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  // Deleted documents drop out here, because they no longer exist to join to.
  const collections = await sql`
    SELECT c.id, c.name, COALESCE(
      (SELECT jsonb_agg(d.id) FROM documents d
       WHERE c.document_ids ? d.id::text AND (d.user_id = ${user.id} OR d.user_id IS NULL)), '[]'::jsonb
    ) AS document_ids
    FROM collections c WHERE c.user_id = ${user.id} ORDER BY c.name
  `;
  return NextResponse.json({ success: true, collections });
}

/** POST { id?, name, documentIds }: creates a collection, or replaces one. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
  if (!name) return NextResponse.json({ success: false, error: 'Give the collection a name.' }, { status: 400 });
  const ids = JSON.stringify(Array.isArray(body.documentIds) ? body.documentIds.map(String).slice(0, 500) : []);

  const rows = body.id
    ? await sql`
        UPDATE collections SET name = ${name}, document_ids = ${ids}::jsonb
        WHERE id::text = ${String(body.id)} AND user_id = ${user.id} RETURNING id
      `
    : await sql`
        INSERT INTO collections (user_id, name, document_ids)
        VALUES (${user.id}, ${name}, ${ids}::jsonb) RETURNING id
      `;
  if (rows.length === 0) return NextResponse.json({ success: false, error: 'Collection not found.' }, { status: 404 });
  return NextResponse.json({ success: true, id: rows[0].id });
}

/** Removes the collection. Its documents stay in the library. */
export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const id = new URL(request.url).searchParams.get('id');
  await sql`DELETE FROM collections WHERE id::text = ${id} AND user_id = ${user.id}`;
  return NextResponse.json({ success: true });
}
