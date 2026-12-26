import fs from 'fs';
import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import { canReadDocument } from '@/lib/documents/document-access';
import { listDocumentImageIndices, resolveDocumentImagePath } from '@/lib/documents/document-assets';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/**
 * GET: Serves an extracted document image.
 * Route: /api/documents/image?id=UUID&page=1&index=0
 */
export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const page = parseInt(searchParams.get('page') || '1', 10);
    const indexParam = searchParams.get('index');
    const listMode = searchParams.get('list') === '1' || indexParam === null;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Document ID is required' }, { status: 400 });
    }

    if (!(await canReadDocument(user.id, id))) {
      return NextResponse.json({ success: false, error: 'Document not found' }, { status: 404 });
    }

    if (listMode) {
      const indices = listDocumentImageIndices(id, page);
      return NextResponse.json({
        success: true,
        page,
        images: indices.map((index) => ({
          index,
          url: `/api/documents/image?id=${id}&page=${page}&index=${index}`,
        })),
      });
    }

    const index = parseInt(indexParam || '0', 10);
    const filePath = resolveDocumentImagePath(id, page, index);
    if (!filePath || !fs.existsSync(filePath)) {
      return new Response('Image not found', { status: 404 });
    }

    const ext = filePath.split('.').pop()?.toLowerCase();
    const contentType =
      ext === 'jpg' || ext === 'jpeg'
        ? 'image/jpeg'
        : ext === 'gif'
          ? 'image/gif'
          : ext === 'webp'
            ? 'image/webp'
            : 'image/png';

    const buffer = fs.readFileSync(filePath);
    return new Response(buffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load image';
    return new Response(message, { status: 500 });
  }
}
