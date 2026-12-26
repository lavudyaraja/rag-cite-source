'use client';

import { useState } from 'react';
import Link from 'next/link';
import FormField from '@/components/common/form-field';
import GuestButton from '@/components/common/guest-button';
import { authRequest, enterApp } from '@/lib/auth/auth-client';

export default function AuthForm({ mode, next }: { mode: 'sign-in' | 'sign-up'; next: string }) {
  const signUp = mode === 'sign-up';
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const query = `?next=${encodeURIComponent(next)}`;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const problem = await authRequest(signUp ? 'register' : 'login', values);
    if (!problem) return enterApp(next);
    setError(problem);
    setPending(false);
  };

  return (
    <>
      <form method="post" onSubmit={submit} className="flex flex-col gap-5">
        {signUp && <FormField label="Name" name="name" autoComplete="name" maxLength={80} required />}
        <FormField label="Email" name="email" type="email" autoComplete="email" required />
        <FormField
          label="Password"
          name="password"
          type="password"
          autoComplete={signUp ? 'new-password' : 'current-password'}
          minLength={signUp ? 8 : undefined}
          hint={signUp ? 'At least 8 characters.' : undefined}
          required
        />
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/8 px-3.5 py-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="h-12 cursor-pointer rounded-lg bg-primary font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60"
        >
          {signUp ? (pending ? 'Creating account…' : 'Create account') : pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        {signUp ? 'Already have an account?' : 'New here?'}{' '}
        <Link
          href={(signUp ? '/auth/sign-in' : '/auth/sign-up') + query}
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          {signUp ? 'Sign in' : 'Create an account'}
        </Link>
      </p>

      <div className="mt-8 border-t border-border pt-6">
        <GuestButton
          next={next}
          className="h-12 w-full rounded-lg border border-input font-semibold transition-colors hover:bg-secondary"
        >
          Continue as guest
        </GuestButton>
        <p className="mt-3 text-sm text-muted-foreground">
          You get a private workspace. It is deleted after 7 days unless you create an account.
        </p>
      </div>
    </>
  );
}
