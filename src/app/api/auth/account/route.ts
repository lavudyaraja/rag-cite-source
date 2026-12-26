import { NextResponse } from 'next/server';
import { authErrorResponse, changePassword, getCurrentUser, unauthorized, updateName } from '@/lib/auth/auth';

/** PATCH { name } or { currentPassword, newPassword } */
export async function PATCH(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return unauthorized();
    const body = (await request.json().catch(() => null)) ?? {};
    if ('newPassword' in body) await changePassword(user, body.currentPassword, body.newPassword);
    else await updateName(user, body.name);
    return NextResponse.json({ success: true });
  } catch (err) {
    return authErrorResponse(err);
  }
}
