'use client';

import { useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { openSample } from '@/lib/client/open-sample';

/** Sends the visitor's own question to the real app, about the same sample PDF. */
export default function AskYourOwn() {
  const [question, setQuestion] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    const problem = await openSample(question.trim());
    if (!problem) return;
    setError(problem);
    setPending(false);
  };

  return (
    <form onSubmit={submit} className="mt-auto">
      <label htmlFor="ask-your-own" className="text-sm font-semibold text-muted-foreground">
        Or ask your own question about these notes
      </label>
      <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-input bg-background p-1.5 focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15">
        <input
          id="ask-your-own"
          required
          maxLength={300}
          disabled={pending}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={pending ? 'Opening the app…' : 'Why do leaves look green?'}
          className="h-10 min-w-0 flex-1 bg-transparent px-2.5 text-base outline-none placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          disabled={pending || !question.trim()}
          aria-label="Ask in the app"
          className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity disabled:cursor-default disabled:opacity-35"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}
