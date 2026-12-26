import { NextResponse } from 'next/server';
import { authErrorResponse, signIn } from '@/lib/auth/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    return NextResponse.json({ success: true, user: await signIn(body ?? {}) });
  } catch (err) {
    return authErrorResponse(err);
  }
}
