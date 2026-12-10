'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Account, clearAuth, currentAccount } from '@/lib/api';

const LINKS = [
  ['/support/dashboard', 'Dashboard'],
  ['/support/products', 'Products'],
  ['/support/requests', 'Requests'],
  ['/support/meetings', 'Meetings'],
  ['/support/profile', 'Profile'],
];

export default function SupportFrame({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [user, setUser] = useState<(Account & { initials?: string }) | null>(null);
  const [installEvent, setInstallEvent] = useState<Event | null>(null);

  const signedIn = useRef(false);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const account = await currentAccount();
        if (!alive) return;
        if (account.role !== 'SUPPORT_PERSON') throw new Error('not support');
        signedIn.current = true;
        setUser(account);
      } catch {
        if (!alive || signedIn.current) return;
        clearAuth();
        router.replace('/support/login');
      }
    }
    load();
    const timer = setInterval(load, 5000);
    const onChange = (event: Event) => {
      const status = (event as CustomEvent<Account['availability_status']>).detail;
      setUser(current => current ? { ...current, availability_status: status } : current);
    };
    window.addEventListener('mm-support-availability', onChange);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('mm-support-availability', onChange);
    };
  }, [router]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => undefined);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!user) {
    return <main className="min-h-screen grid place-items-center text-zinc-400">Checking access…</main>;
  }

  const initials = user.full_name.split(' ').slice(0, 2).map(part => part[0]).join('').toUpperCase();

  return (
    <div className="min-h-screen">
      <header className="border-b border-zinc-800">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-violet-600 grid place-items-center font-bold">M</div>
            <div>
              <p className="text-xs uppercase tracking-widest text-violet-300">MetaMate support</p>
              <h1 className="text-lg font-semibold leading-tight">{title}</h1>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-full bg-zinc-800 grid place-items-center text-sm">{initials}</div>
            <div className="text-sm">
              <p>{user.full_name}</p>
              <p className="text-zinc-500">{user.department || 'Support'} · {user.availability_status}</p>
            </div>
            {installEvent && (
              <button
                onClick={() => {
                  const prompt = installEvent as Event & { prompt: () => Promise<void> };
                  prompt.prompt().catch(() => undefined);
                  setInstallEvent(null);
                }}
                className="text-sm text-violet-300"
              >
                Install app
              </button>
            )}
            <button onClick={() => { clearAuth(); router.push('/support/login'); }} className="text-sm text-zinc-500">Log out</button>
          </div>
        </div>
        <nav className="max-w-5xl mx-auto px-4 pb-3 flex flex-wrap gap-2 text-sm">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className={`rounded-lg px-3 py-1.5 ${path === href ? 'bg-violet-600' : 'bg-zinc-900 text-zinc-300'}`}>
              {label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="max-w-5xl mx-auto px-4 py-6">{children}</main>
    </div>
  );
}
