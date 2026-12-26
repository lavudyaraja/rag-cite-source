import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import { canReadDocument } from '@/lib/documents/document-access';
import { sql } from '@/lib/db/db';

export const dynamic = 'force-dynamic';

/**
 * GET: Retrieves the text chunks of a document to display in the Document Viewer.
 * Route: /api/documents/content?id=UUID
 */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Document ID is required' },
        { status: 400 }
      );
    }

    if (!(await canReadDocument(user.id, id))) {
      return NextResponse.json({ success: false, error: 'Document not found' }, { status: 404 });
    }

    // Fetch chunks sorted by their index to reconstruct the document
    const rows = await sql`
      SELECT chunk_index, page_number, content, metadata
      FROM document_chunks
      WHERE document_id = ${id}
      ORDER BY chunk_index ASC
    `;

    const chunks = rows.map((row) => {
      let metadata = row.metadata;
      if (typeof metadata === 'string') {
        try {
          metadata = JSON.parse(metadata);
        } catch {
          metadata = null;
        }
      }
      return { ...row, metadata };
    });

    return NextResponse.json({ success: true, chunks });
  } catch (error: any) {
    console.error('Error fetching document content:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch document content' },
      { status: 500 }
    );
  }
}
