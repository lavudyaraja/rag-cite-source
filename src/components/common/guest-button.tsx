'use client';

import { useState } from 'react';
import { authRequest, enterApp } from '@/lib/auth/auth-client';
import { openSample } from '@/lib/client/open-sample';

interface GuestButtonProps {
  className: string;
  children: React.ReactNode;
  next?: string;
  /** Adds the sample PDF and opens a chat about it. */
  sample?: boolean;
}

/** Opens the app without sign-up. Someone already signed in keeps their own account. */
export default function GuestButton({
  className,
  children,
  next = '/dashboard/documents',
  sample = false,
}: GuestButtonProps) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setPending(true);
    setError(null);
    const problem = sample ? await openSample() : await authRequest('guest');
    if (!problem) {
      if (!sample) enterApp(next);
      return;
    }
    setError(problem);
    setPending(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={start}
        disabled={pending}
        className={`cursor-pointer disabled:cursor-wait disabled:opacity-60 ${className}`}
      >
        {pending ? (sample ? 'Indexing the sample…' : 'Opening…') : children}
      </button>
      {error && (
        <p role="alert" className="w-full text-sm text-destructive">
          {error}
        </p>
      )}
    </>
  );
}
