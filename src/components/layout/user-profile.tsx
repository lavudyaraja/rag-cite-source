'use client';

import { useState } from 'react';
import Link from 'next/link';
import { LogOut, Settings } from 'lucide-react';
import { authRequest, enterApp } from '@/lib/auth/auth-client';
import type { User } from '@/lib/auth/auth';

export default function UserProfile({ user }: { user: User }) {
  const [error, setError] = useState<string | null>(null);

  const signOut = async () => {
    if (user.isGuest && !confirm('Sign out? You will not be able to open this guest workspace again.')) return;
    const problem = await authRequest('logout');
    if (problem) setError(problem);
    else enterApp('/auth/sign-in');
  };

  const iconButton =
    'flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground';

  return (
    <div className="p-2.5">
      <div className="flex items-center gap-1">
        <Link href="/dashboard/profile" title="My profile" className="min-w-0 flex-1 rounded-lg px-2 py-1 transition-colors hover:bg-secondary">
          <span className="block truncate text-sm font-semibold">{user.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{user.email ?? 'Kept for 7 days'}</span>
        </Link>
        <Link href="/dashboard/settings" aria-label="Settings" title="Settings" className={iconButton}>
          <Settings className="h-4 w-4" />
        </Link>
        <button type="button" onClick={signOut} aria-label="Sign out" title="Sign out" className={iconButton}>
          <LogOut className="h-4 w-4" />
        </button>
      </div>
      {user.isGuest && (
        <Link
          href="/auth/sign-up"
          className="mt-3 flex h-10 items-center justify-center rounded-lg border border-input text-sm font-semibold transition-colors hover:bg-secondary"
        >
          Create an account
        </Link>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
