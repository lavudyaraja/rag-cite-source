import { NextResponse } from 'next/server';
import { sql } from '@/lib/db/db';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import { deleteDocumentFiles } from '@/lib/documents/document-file-store';

export const dynamic = 'force-dynamic';

/**
 * GET: Lists all indexed documents.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();
    const docs = await sql`
      SELECT id, filename, file_size, chunk_count, uploaded_at, summary, tags, questions,
             (user_id IS NULL) AS is_sample,
             (SELECT COUNT(*)::int FROM document_chunks dc
              WHERE dc.document_id = documents.id AND dc.embedding IS NULL) AS pending_embeddings
      FROM documents 
      WHERE user_id = ${user.id} OR user_id IS NULL
      ORDER BY uploaded_at DESC
    `;
    
    return NextResponse.json({ success: true, documents: docs });
  } catch (error: any) {
    console.error('Error fetching documents:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch documents' },
      { status: 500 }
    );
  }
}

/**
 * DELETE: Deletes a document by ID.
 * Triggered as /api/documents?id=UUID
 */
export async function DELETE(request: Request) {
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

    // Delete the document. Foreign key cascade in database will automatically delete related chunks.
    const result = await sql`
      DELETE FROM documents 
      WHERE id::text = ${id} AND user_id = ${user.id}
      RETURNING id
    `;

    if (result.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Document not found' },
        { status: 404 }
      );
    }

    deleteDocumentFiles(id);

    return NextResponse.json({ success: true, message: 'Document deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting document:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete document' },
      { status: 500 }
    );
  }
}
