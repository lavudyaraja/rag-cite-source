import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import { loadDocumentText } from '@/lib/documents/document-text';
import { formatUserFacingError } from '@/lib/ai/gemini-errors';
import { toLanguage } from '@/lib/ai/languages';
import { runTool } from '@/lib/ai/tools';
import type { ToolId } from '@/types/tools';

export const maxDuration = 60;

const TOOLS: ToolId[] = ['summary', 'flashcards', 'quiz', 'notes', 'mindmap', 'extract', 'compare'];
const fail = (error: string, status: number) => NextResponse.json({ success: false, error }, { status });

/** POST { tool, documentIds, language?, fields? } */
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();

    const body = (await request.json().catch(() => null)) ?? {};
    const tool = TOOLS.find((t) => t === body.tool);
    if (!tool) return fail('Unknown tool.', 400);

    const wanted = tool === 'compare' ? 2 : 1;
    const ids = new Set<string>(Array.isArray(body.documentIds) ? body.documentIds.map(String) : []);
    if (ids.size !== wanted) return fail(wanted === 2 ? 'Choose two different documents.' : 'Choose a document.', 400);

    const fields: string[] = Array.isArray(body.fields)
      ? body.fields.map((f: unknown) => String(f).trim().slice(0, 80)).filter(Boolean).slice(0, 15)
      : [];
    if (tool === 'extract' && fields.length === 0) return fail('Add at least one field to extract.', 400);

    const docs = await Promise.all([...ids].map((id) => loadDocumentText(user.id, id, 80_000 / wanted)));
    if (docs.some((d) => d === null)) return fail('Document not found.', 404);
    const readable = docs.filter((d) => d !== null);

    const result = await runTool(tool, readable, toLanguage(body.language), fields);
    return NextResponse.json({ success: true, result, partial: readable.some((d) => d.partial) });
  } catch (err) {
    console.error('Tool failed:', err);
    return fail(formatUserFacingError(err), 502);
  }
}
