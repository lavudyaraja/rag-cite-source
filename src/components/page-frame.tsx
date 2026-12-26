import Link from 'next/link';

export const primaryButton =
  'inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-default disabled:opacity-50';
export const plainButton =
  'inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-input bg-background px-4 text-sm font-semibold transition-colors hover:bg-secondary disabled:cursor-default disabled:opacity-50';
export const fieldClass =
  'h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus:border-primary focus:ring-3 focus:ring-primary/15 sm:text-sm';

export default function PageFrame({
  title,
  description,
  actions,
  error,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  error?: string | null;
  children: React.ReactNode;
}) {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-5xl px-5 py-8 lg:py-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-[-0.03em]">{title}</h2>
            {description && <p className="mt-2 max-w-xl text-muted-foreground">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
        {error && (
          <p role="alert" className="mt-6 rounded-lg bg-destructive/8 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}

/** Says what will appear here and how to make it appear. */
export function EmptyState({ text, href, action }: { text: string; href?: string; action?: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-input px-6 py-14 text-center">
      <p className="mx-auto max-w-md text-muted-foreground">{text}</p>
      {href && (
        <Link href={href} className={`${primaryButton} mt-5`}>
          {action}
        </Link>
      )}
    </div>
  );
}
