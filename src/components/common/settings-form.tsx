'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { authRequest } from '@/lib/auth/auth-client';

export function SettingsForm({
  title,
  action,
  saved,
  resetOnSave = false,
  children,
}: {
  title: string;
  action: string;
  saved: string;
  resetOnSave?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setPending(true);
    setResult(null);
    const problem = await authRequest('account', Object.fromEntries(new FormData(form)));
    setResult({ ok: !problem, text: problem ?? saved });
    setPending(false);
    if (problem) return;
    if (resetOnSave) form.reset();
    router.refresh();
  };

  return (
    <form method="post" onSubmit={submit} className="flex max-w-lg flex-col gap-5">
      <h3 className="text-lg font-semibold">{title}</h3>
      {children}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="h-11 cursor-pointer rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          {pending ? 'Saving…' : action}
        </button>
        {result && (
          <p role="status" className={`text-sm ${result.ok ? 'text-success' : 'text-destructive'}`}>
            {result.text}
          </p>
        )}
      </div>
    </form>
  );
}
