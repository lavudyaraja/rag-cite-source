import fs from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import { IndexingError, indexDocument } from '@/lib/documents/index-document';
import { SAMPLE } from '@/lib/documents/sample-document';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** POST: adds the sample PDF to the user's own library, through the normal upload pipeline. */
export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();
    const buffer = await fs.readFile(path.join(process.cwd(), 'public', 'samples', SAMPLE.filename));
    const { documentId } = await indexDocument(user.id, SAMPLE.filename, buffer, SAMPLE.catalog);
    return NextResponse.json({ success: true, documentId });
  } catch (err) {
    console.error('Sample document failed:', err);
    const [message, status] =
      err instanceof IndexingError
        ? [err.message, err.status]
        : ['The sample could not be opened. Please try again.', 500];
    return NextResponse.json({ success: false, error: message }, { status });
  }
}
