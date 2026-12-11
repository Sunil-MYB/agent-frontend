'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useState } from 'react';
import { Account, clearAuth, currentAccount } from '@/lib/api';

function navActive(path: string, href: string) {
  if (href === '/admin') return path === '/admin';
  if (href === '/admin/urls') return path.startsWith('/admin/urls') && path !== '/admin/urls/new';
  if (href === '/admin/support') return path.startsWith('/admin/support') && path !== '/admin/support/new';
  if (href === '/admin/reports') return path.startsWith('/admin/reports');
  return path === href;
}

const LINKS = [
  ['/admin', 'Dashboard'],
  ['/admin/urls', 'URL Management'],
  ['/admin/urls/new', 'Onboard URL'],
  ['/admin/support', 'Support persons'],
  ['/admin/support/new', 'Onboard support'],
  ['/admin/reports', 'Meeting Reports'],
];

export const fieldClass = 'w-full rounded-lg bg-zinc-900 border border-zinc-700 px-3 py-2 outline-none focus:border-violet-500';

export function Banner({ kind, text }: { kind: 'ok' | 'err'; text: string }) {
  if (!text) return null;
  return <p className={`text-sm ${kind === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>{text}</p>;
}

export default function AdminFrame({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [user, setUser] = useState<Account | null>(null);

  useEffect(() => {
    currentAccount()
      .then(account => {
        if (account.role !== 'ADMIN') throw new Error('not admin');
        setUser(account);
      })
      .catch(() => {
        clearAuth();
        router.replace('/admin/login');
      });
  }, [router]);

  if (!user) {
    return <main className="min-h-screen grid place-items-center text-zinc-400">Checking access…</main>;
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-zinc-800">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-violet-300">MetaMate admin</p>
            <h1 className="text-xl font-semibold">{title}</h1>
          </div>
          <div className="text-right">
            <p className="text-sm text-zinc-300">{user.full_name}</p>
            <button onClick={() => { clearAuth(); router.push('/admin/login'); }} className="text-sm text-zinc-500">Log out</button>
          </div>
        </div>
        <nav className="max-w-6xl mx-auto px-6 pb-3 flex flex-wrap gap-2 text-sm">
          {LINKS.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              className={`rounded-lg px-3 py-1.5 ${navActive(path, href) ? 'bg-violet-600 text-white' : 'bg-zinc-900 text-zinc-300'}`}
            >
              {label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="max-w-6xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
