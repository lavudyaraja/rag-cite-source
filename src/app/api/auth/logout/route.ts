import { NextResponse } from 'next/server';
import { authErrorResponse, endSession } from '@/lib/auth/auth';

export async function POST() {
  try {
    await endSession();
    return NextResponse.json({ success: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
