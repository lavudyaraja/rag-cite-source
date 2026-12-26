import { NextResponse } from 'next/server';
import { authErrorResponse, signInAsGuest } from '@/lib/auth/auth';

export async function POST() {
  try {
    return NextResponse.json({ success: true, user: await signInAsGuest() });
  } catch (err) {
    return authErrorResponse(err);
  }
}
