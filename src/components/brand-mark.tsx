import Link from 'next/link';
import { APP_NAME } from '@/lib/brand';

/** A page with one cited line. */
export function BrandIcon({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={`shrink-0 ${className}`}>
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path d="M10 10h12M10 22h7" stroke="white" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      <path d="M10 16h8" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="22.5" cy="16" r="2" fill="white" />
    </svg>
  );
}

export default function BrandMark({ href = '/landing' }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5">
      <BrandIcon />
      <span className="text-base font-bold tracking-tight text-foreground">{APP_NAME}</span>
    </Link>
  );
}
