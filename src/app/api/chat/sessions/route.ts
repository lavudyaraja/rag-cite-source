import { NextResponse } from 'next/server';
import { getCurrentUser, unauthorized } from '@/lib/auth/auth';
import {
  listChatSessions,
  upsertChatSession,
  deleteChatSession,
} from '@/lib/db/chat-sessions-db';
import type { ChatSession } from '@/types/rag';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();
    const sessions = await listChatSessions(user.id);
    return NextResponse.json({ success: true, sessions });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load sessions';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();
    const session = (await request.json()) as ChatSession;
    if (!session?.id) {
      return NextResponse.json({ success: false, error: 'Session id is required' }, { status: 400 });
    }
    const saved = await upsertChatSession(user.id, session);
    if (!saved) {
      return NextResponse.json({ success: false, error: 'Chat not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, session: saved });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save session';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'id is required' }, { status: 400 });
    }
    await deleteChatSession(user.id, id);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete session';
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
