import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { sql } from '@/lib/db/db';
import { ensureSchema } from '@/lib/db/db-schema';
import { SESSION_COOKIE } from './session-cookie';

const DAY_MS = 24 * 60 * 60 * 1000;
const USER_SESSION_DAYS = 30;
export const GUEST_DAYS = 7;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface User {
  id: string;
  name: string;
  /** Null for guests, who have no email until they create an account. */
  email: string | null;
  isGuest: boolean;
}

type Row = Record<string, unknown>;

/** An error whose message is safe to show to the person signing in. */
export class AuthError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

function toUser(row: Row): User {
  const isGuest = Boolean(row.is_guest);
  return {
    id: row.id as string,
    name: row.name as string,
    email: isGuest ? null : (row.email as string),
    isGuest,
  };
}

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

/* ── Validation ─────────────────────────────────────────────────── */

function cleanName(value: unknown): string {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name || name.length > 80) throw new AuthError('Enter a name of up to 80 characters.');
  return name;
}

function cleanEmail(value: unknown): string {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (!EMAIL_PATTERN.test(email) || email.length > 254) {
    throw new AuthError('Enter a valid email address.');
  }
  return email;
}

function cleanNewPassword(value: unknown): string {
  const password = typeof value === 'string' ? value : '';
  if (password.length < 8) throw new AuthError('Use at least 8 characters for your password.');
  // bcrypt ignores everything after 72 bytes
  if (Buffer.byteLength(password) > 72) throw new AuthError('That password is too long. Use up to 72 characters.');
  return password;
}

/* ── Rate limits ────────────────────────────────────────────────── */

async function attemptKey(action: string, subject = ''): Promise<string> {
  const forwarded = (await headers()).get('x-forwarded-for');
  const ip = forwarded?.split(',')[0].trim() || 'local';
  return hashToken(`${action}:${ip}:${subject}`);
}

async function checkLimit(key: string, max: number, minutes: number): Promise<void> {
  const [{ count }] = await sql`
    SELECT COUNT(*)::int AS count FROM auth_attempts
    WHERE key = ${key} AND created_at > NOW() - make_interval(mins => ${minutes})
  `;
  if (count >= max) throw new AuthError(`Too many attempts. Try again in ${minutes} minutes.`, 429);
}

const recordAttempt = (key: string) => sql`INSERT INTO auth_attempts (key) VALUES (${key})`;

/* ── Sessions ───────────────────────────────────────────────────── */

async function startSession(user: User): Promise<void> {
  await endSession(); // never leave the previous session usable
  const token = crypto.randomBytes(32).toString('base64url');
  const days = user.isGuest ? GUEST_DAYS : USER_SESSION_DAYS;
  const expires = new Date(Date.now() + days * DAY_MS);
  await sql`
    INSERT INTO sessions (token_hash, user_id, expires_at)
    VALUES (${hashToken(token)}, ${user.id}, ${expires.toISOString()})
  `;
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    expires,
  });
}

/** Signs out this browser. */
export async function endSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return;
  await sql`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
  jar.delete(SESSION_COOKIE);
}

/** The signed-in user, or null. Checked against the database once per request. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  await ensureSchema();
  const rows = await sql`
    SELECT u.id, u.name, u.email, u.is_guest
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > NOW()
  `;
  return rows[0] ? toUser(rows[0]) : null;
});

export function unauthorized(): NextResponse {
  return NextResponse.json(
    { success: false, error: 'Your session has ended. Please sign in again.' },
    { status: 401 }
  );
}

/** Turns any auth failure into a response without leaking internal errors. */
export function authErrorResponse(err: unknown): NextResponse {
  if (err instanceof AuthError) {
    return NextResponse.json({ success: false, error: err.message }, { status: err.status });
  }
  console.error('Auth error:', err);
  return NextResponse.json(
    { success: false, error: 'Something went wrong on our side. Please try again.' },
    { status: 500 }
  );
}

/* ── Account actions ────────────────────────────────────────────── */

/** Creates an account. A guest who signs up keeps their documents and chats. */
export async function signUp(input: Row): Promise<User> {
  const name = cleanName(input.name);
  const email = cleanEmail(input.email);
  const password = cleanNewPassword(input.password);
  await ensureSchema();

  const key = await attemptKey('sign-up');
  await checkLimit(key, 10, 60);
  await recordAttempt(key);

  const passwordHash = await bcrypt.hash(password, 12);
  const current = await getCurrentUser();

  let rows: Row[];
  try {
    rows = current?.isGuest
      ? await sql`
          UPDATE users SET name = ${name}, email = ${email}, password_hash = ${passwordHash}, is_guest = FALSE
          WHERE id = ${current.id} AND is_guest
          RETURNING id, name, email, is_guest
        `
      : await sql`
          INSERT INTO users (name, email, password_hash)
          VALUES (${name}, ${email}, ${passwordHash})
          RETURNING id, name, email, is_guest
        `;
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      throw new AuthError('An account with this email already exists. Sign in instead.', 409);
    }
    throw err;
  }

  const user = toUser(rows[0]);
  await startSession(user);
  return user;
}

export async function signIn(input: Row): Promise<User> {
  const email = cleanEmail(input.email);
  const password = typeof input.password === 'string' ? input.password : '';
  if (!password) throw new AuthError('Enter your password.');
  await ensureSchema();

  const key = await attemptKey('sign-in', email);
  await checkLimit(key, 10, 15);

  const [row] = await sql`
    SELECT id, name, email, is_guest, password_hash FROM users
    WHERE email = ${email} AND NOT is_guest
  `;
  // Hash even when there is no account, so timing does not reveal who has one.
  const valid = row
    ? await bcrypt.compare(password, row.password_hash)
    : (await bcrypt.hash(password, 12), false);
  if (!valid) {
    await recordAttempt(key);
    throw new AuthError('That email and password do not match.', 401);
  }

  await sql`DELETE FROM auth_attempts WHERE key = ${key}`;
  const user = toUser(row);
  await startSession(user);
  return user;
}

/** Starts a private temporary workspace. */
export async function signInAsGuest(): Promise<User> {
  await ensureSchema();
  const current = await getCurrentUser();
  if (current) return current;

  // Generous, because a college or office can share one address.
  const key = await attemptKey('guest');
  await checkLimit(key, 30, 60);
  await recordAttempt(key);

  // Expired guests take their documents, chats and logs with them.
  await sql.transaction([
    sql`DELETE FROM users WHERE is_guest AND created_at < NOW() - make_interval(days => ${GUEST_DAYS})`,
    sql`DELETE FROM sessions WHERE expires_at < NOW()`,
    sql`DELETE FROM auth_attempts WHERE created_at < NOW() - INTERVAL '1 day'`,
  ]);

  const rows = await sql`
    INSERT INTO users (name, email, password_hash, is_guest)
    VALUES ('Guest', ${`guest-${crypto.randomUUID()}@guest.invalid`}, '', TRUE)
    RETURNING id, name, email, is_guest
  `;
  const user = toUser(rows[0]);
  await startSession(user);
  return user;
}

export async function updateName(user: User, name: unknown): Promise<void> {
  if (user.isGuest) throw new AuthError('Create an account first.', 403);
  await sql`UPDATE users SET name = ${cleanName(name)} WHERE id = ${user.id}`;
}

/** Changes the password and signs out every other device. */
export async function changePassword(user: User, current: unknown, next: unknown): Promise<void> {
  if (user.isGuest) throw new AuthError('Create an account first.', 403);
  const password = cleanNewPassword(next);

  const key = await attemptKey('change-password', user.id);
  await checkLimit(key, 10, 15);

  const [row] = await sql`SELECT password_hash FROM users WHERE id = ${user.id}`;
  if (typeof current !== 'string' || !(await bcrypt.compare(current, row.password_hash))) {
    await recordAttempt(key);
    throw new AuthError('Your current password is not correct.', 403);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await sql.transaction([
    sql`UPDATE users SET password_hash = ${passwordHash} WHERE id = ${user.id}`,
    sql`DELETE FROM sessions WHERE user_id = ${user.id}`,
  ]);
  await startSession(user);
}
