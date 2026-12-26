'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bookmark,
  ChartNoAxesColumn,
  ChevronDown,
  FileText,
  FolderOpen,
  GitCompareArrows,
  GraduationCap,
  History,
  House,
  Menu,
  MessageSquareText,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Quote,
  ScrollText,
  TableProperties,
  Wrench,
  X,
} from 'lucide-react';
import BrandMark from './brand-mark';
import UserProfile from './user-profile';
import type { User } from '@/lib/auth/auth';

const GROUPS = [
  {
    label: 'Workspace',
    items: [
      { name: 'Home', href: '/dashboard', icon: House },
      { name: 'AI chat', href: '/dashboard/chat', icon: MessageSquareText },
      { name: 'My documents', href: '/dashboard/documents', icon: FileText },
      { name: 'Collections', href: '/dashboard/collections', icon: FolderOpen },
      { name: 'History', href: '/dashboard/history', icon: History },
      { name: 'Bookmarks', href: '/dashboard/bookmarks', icon: Bookmark },
    ],
  },
  {
    label: 'AI tools',
    items: [
      { name: 'Summarizer', href: '/dashboard/tools/summary', icon: ScrollText },
      { name: 'Compare documents', href: '/dashboard/tools/compare', icon: GitCompareArrows },
      { name: 'Study mode', href: '/dashboard/tools/study', icon: GraduationCap },
      { name: 'Mind maps', href: '/dashboard/tools/mindmap', icon: Network },
      { name: 'Data extraction', href: '/dashboard/tools/extract', icon: TableProperties },
    ],
  },
  {
    label: 'Insights',
    items: [
      { name: 'Analytics', href: '/dashboard/analytics', icon: ChartNoAxesColumn },
      { name: 'Citation explorer', href: '/dashboard/citations', icon: Quote },
    ],
  },
];

const DEVELOPER = [
  { name: 'System overview', href: '/dashboard/analytics/system' },
  { name: 'Pipeline trace', href: '/dashboard/analytics/pipeline' },
  { name: 'Latency', href: '/dashboard/analytics/latency' },
  { name: 'Rank fusion', href: '/dashboard/analytics/rrf' },
  { name: 'Answer scoring', href: '/dashboard/analytics/ragas' },
  { name: 'Tokens and cost', href: '/dashboard/analytics/tokens' },
  { name: 'Retrieval dry run', href: '/dashboard/analytics/dry-run' },
];

export default function DashboardShell({ user, children }: { user: User; children: React.ReactNode }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  // Wide screens only: shrinks the sidebar to its icons.
  const [collapsed, setCollapsed] = useState(false);
  const whenOpen = collapsed ? 'lg:hidden' : '';
  const inDeveloper = DEVELOPER.some((item) => item.href === pathname);
  const [developerOpen, setDeveloperOpen] = useState(inDeveloper);

  const linkClass = (href: string) =>
    `flex min-h-10 shrink-0 items-center gap-3 whitespace-nowrap rounded-lg px-3 lg:min-h-9 lg:gap-2.5 lg:px-2.5 text-sm font-medium transition-colors ${
      pathname === href
        ? 'bg-highlight text-foreground'
        : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
    }`;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background lg:flex-row">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4 lg:hidden">
        <BrandMark href="/dashboard" />
        <button
          type="button"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
          className="-mr-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg"
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      <aside
        className={`${
          menuOpen ? 'flex' : 'hidden'
        } fixed inset-x-0 bottom-0 top-14 z-40 flex-col bg-background lg:static lg:z-auto lg:flex lg:shrink-0 lg:transition-[width] lg:duration-200 ${collapsed ? 'lg:w-15' : 'lg:w-52'} lg:border-r lg:border-border`}
      >
        <div className={`hidden h-14 shrink-0 items-center lg:flex ${collapsed ? 'justify-center' : 'justify-between pl-3.5 pr-2'}`}>
          {!collapsed && <BrandMark href="/dashboard" />}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>
        <nav
          aria-label="Workspace"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a')) setMenuOpen(false);
          }}
          className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden p-3 lg:p-2.5"
        >
          {GROUPS.map((group) => (
            <div key={group.label} className="mb-3">
              <p className={`px-3 pb-1.5 pt-1 text-xs font-semibold text-muted-foreground ${whenOpen}`}>{group.label}</p>
              {group.items.map(({ name, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  title={collapsed ? name : undefined}
                  className={linkClass(href)}
                  aria-current={pathname === href ? 'page' : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden />
                  <span className={collapsed ? 'lg:sr-only' : ''}>{name}</span>
                </Link>
              ))}
            </div>
          ))}
          <button
            type="button"
            aria-expanded={developerOpen}
            title={collapsed ? 'Developer tools' : undefined}
            onClick={() => {
              // The tools have no icons of their own, so make room for their names.
              setDeveloperOpen((v) => collapsed || !v);
              setCollapsed(false);
            }}
            className="flex min-h-10 shrink-0 cursor-pointer items-center justify-between rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
          >
            <span className="flex items-center gap-3">
              <Wrench className="h-4 w-4 shrink-0" aria-hidden />
              <span className={collapsed ? 'lg:sr-only' : ''}>Developer tools</span>
            </span>
            <ChevronDown className={`h-4 w-4 transition-transform ${developerOpen ? 'rotate-180' : ''} ${whenOpen}`} aria-hidden />
          </button>
          {developerOpen &&
            !collapsed &&
            DEVELOPER.map(({ name, href }) => (
              <Link key={href} href={href} className={`${linkClass(href)} pl-10`} aria-current={pathname === href ? 'page' : undefined}>
                {name}
              </Link>
            ))}
        </nav>
        <div className={`shrink-0 border-t border-border ${whenOpen}`}>
          <UserProfile user={user} />
        </div>
      </aside>

      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{children}</main>
    </div>
  );
}
