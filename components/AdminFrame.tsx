'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ComponentType, ReactNode, useEffect, useState } from 'react';
import { Account, clearAuth, currentAccount } from '@/lib/api';
import { Calendar, FileText, Grid, Headset, LinkIcon, LinkPlus, LogOut, Logo, UserPlus } from '@/components/icons';

/** Signed-in user kept across tab switches so the frame does not reload on every page. */
const cachedUser: Record<FrameScope, Account | null> = { admin: null, team: null };

/** 'admin' is the admin portal; 'team' is the read-only teammate (developer) area. */
export type FrameScope = 'admin' | 'team';

const SCOPES: Record<FrameScope, { role: Account['role']; home: string; login: string; brand: string }> = {
  admin: { role: 'ADMIN', home: '/admin', login: '/admin/login', brand: 'MetaMate admin' },
  team: { role: 'TEAMMATE', home: '/team', login: '/team', brand: 'MetaMate team' },
};

function navActive(path: string, href: string) {
  if (href === '/admin') return path === '/admin';
  if (href === '/admin/urls') return path.startsWith('/admin/urls') && path !== '/admin/urls/new';
  if (href === '/admin/support') return path.startsWith('/admin/support') && path !== '/admin/support/new';
  if (href === '/admin/reports') return path.startsWith('/admin/reports');
  if (href === '/admin/scheduling') return path.startsWith('/admin/scheduling');
  if (href === '/team/reports') return path.startsWith('/team/reports');
  return path === href;
}

const LINKS: [string, string, ComponentType<{ className?: string }>][] = [
  ['/admin', 'Dashboard', Grid],
  ['/admin/urls', 'URL Management', LinkIcon],
  ['/admin/urls/new', 'Onboard URL', LinkPlus],
  ['/admin/support', 'Support persons', Headset],
  ['/admin/support/new', 'Onboard support', UserPlus],
  ['/admin/reports', 'Meeting Reports', FileText],
  ['/admin/scheduling', 'Scheduling', Calendar],
];

const TEAM_LINKS: [string, string, ComponentType<{ className?: string }>][] = [
  ['/team', 'Console', Grid],
  ['/team/reports', 'Meeting Reports', FileText],
];

export const fieldClass =
  'w-full rounded-xl border border-white/10 bg-white/[.04] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none transition [color-scheme:dark] focus:border-violet-500/70 focus:bg-white/[.06] focus:ring-4 focus:ring-violet-500/15';

export const labelClass = 'mb-1.5 block text-[13px] font-medium text-zinc-300';

export const cardClass = 'rounded-2xl border border-white/[.08] bg-white/[.03] backdrop-blur';

export function Banner({ kind, text }: { kind: 'ok' | 'err'; text: string }) {
  if (!text) return null;
  return (
    <p
      role={kind === 'err' ? 'alert' : 'status'}
      className={`rounded-xl border px-3.5 py-2.5 text-sm ${
        kind === 'ok'
          ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
          : 'border-red-500/25 bg-red-500/10 text-red-300'
      }`}
    >
      {text}
    </p>
  );
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0]?.toUpperCase())
      .join('') || 'A'
  );
}

export default function AdminFrame({
  title,
  action,
  children,
  scope = 'admin',
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  scope?: FrameScope;
}) {
  const router = useRouter();
  const path = usePathname();
  const conf = SCOPES[scope];
  const links = scope === 'team' ? TEAM_LINKS : LINKS;
  const [user, setUser] = useState<Account | null>(cachedUser[scope]);

  useEffect(() => {
    currentAccount()
      .then(account => {
        if (account.role !== conf.role) throw new Error('wrong role');
        cachedUser[scope] = account;
        setUser(account);
      })
      .catch(() => {
        cachedUser[scope] = null;
        clearAuth();
        router.replace(conf.login);
      });
  }, [router, conf, scope]);

  if (!user) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#07070d] text-sm text-zinc-400">
        <span className="flex items-center gap-3">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-violet-400/30 border-t-violet-300" />
          Checking access…
        </span>
      </main>
    );
  }

  return (
    <div className="relative flex min-h-screen bg-[#07070d] text-zinc-100">
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(rgba(255,255,255,.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.02)_1px,transparent_1px)] bg-[size:48px_48px]" />
      <div className="pointer-events-none fixed -bottom-48 right-0 h-[520px] w-[620px] rounded-full bg-violet-700/15 blur-[140px]" />

      <aside className="sticky top-0 z-10 flex h-screen w-60 shrink-0 flex-col border-r border-white/[.06] bg-[#0b0b13]/90 backdrop-blur-xl">
        <Link href={conf.home} className="flex items-center gap-3 px-5 py-5">
          <Logo className="h-9 w-9 text-sm" />
          <span className="text-[11px] font-semibold uppercase tracking-[.18em] text-zinc-400">{conf.brand}</span>
        </Link>
        <nav className="flex-1 space-y-1 px-3">
          {links.map(([href, label, Icon]) => {
            const active = navActive(path, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 font-medium text-white shadow-lg shadow-violet-900/40'
                    : 'text-zinc-400 hover:bg-white/[.05] hover:text-zinc-100'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="m-3 flex items-center gap-3 rounded-xl border border-white/[.06] bg-white/[.03] p-3">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-xs font-semibold text-white">
            {initials(user.full_name)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-zinc-100">{user.full_name}</p>
            <button
              onClick={() => {
                cachedUser[scope] = null;
                clearAuth();
                router.push(conf.login);
              }}
              className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[.04] px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log out
            </button>
          </div>
        </div>
      </aside>

      <main className="relative min-w-0 flex-1 overflow-x-clip px-8 pb-5 pt-6">
        <div className="mx-auto max-w-6xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-white">{title}</h1>
            {action}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
