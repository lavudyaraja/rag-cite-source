import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import { IndexingError, indexDocument } from '@/lib/documents/index-document';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file provided' },
        { status: 400 }
      );
    }

    const allowedExtensions = ['.pdf', '.docx', '.txt', '.md', '.csv', '.json'];
    const filenameLower = file.name.toLowerCase();
    const isAllowed = allowedExtensions.some((ext) => filenameLower.endsWith(ext));

    if (!isAllowed) {
      return NextResponse.json(
        { success: false, error: 'Supported formats: PDF, DOCX, TXT, MD, CSV, JSON' },
        { status: 400 }
      );
    }

    const maxFileSize = process.env.VERCEL
      ? 4 * 1024 * 1024
      : 20 * 1024 * 1024;
    if (file.size > maxFileSize) {
      return NextResponse.json(
        {
          success: false,
          error: process.env.VERCEL
            ? 'File exceeds the 4 MB limit on Vercel. Compress the PDF or upgrade your plan.'
            : 'File size exceeds the 20 MB limit',
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await indexDocument(user.id, file.name, buffer);
    return NextResponse.json({ success: true, ...result });
  } catch (error: unknown) {
    if (error instanceof IndexingError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    const message = error instanceof Error ? error.message : 'Failed to parse and upload document';
    console.error('Error in upload handler:', error);
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
