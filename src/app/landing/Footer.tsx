import Link from 'next/link';
import { APP_NAME } from '@/lib/brand';
import { REPO_URL } from './links';

const LINKS = [
  { label: 'Documents', href: '/dashboard/documents' },
  { label: 'Chat', href: '/dashboard/chat' },
  { label: 'Analytics', href: '/dashboard/analytics' },
  { label: 'Sign in', href: '/auth/sign-in' },
];

export default function Footer() {
  return (
    <footer className="border-t border-border px-5 py-10">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-10 gap-y-5 text-sm text-muted-foreground">
        <p>
          {APP_NAME}, built by{' '}
          <a
            href="https://github.com/lavudyaraja"
            className="font-medium text-foreground underline-offset-4 hover:underline"
          >
            lavudyaraja
          </a>{' '}
          with Next.js, Neon and Gemini.
        </p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-3">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="transition-colors hover:text-foreground">
              {link.label}
            </Link>
          ))}
          <a href={REPO_URL} className="transition-colors hover:text-foreground">
            GitHub
          </a>
        </nav>
      </div>
    </footer>
  );
}
