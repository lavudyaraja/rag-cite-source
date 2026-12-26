import { NextResponse } from 'next/server';
import { authErrorResponse, signUp } from '@/lib/auth/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    return NextResponse.json({ success: true, user: await signUp(body ?? {}) });
  } catch (err) {
    return authErrorResponse(err);
  }
}
