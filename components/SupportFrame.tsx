'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import SupportCallProvider, { useSupportCall } from './SupportCallProvider';
import { VolumeOff, VolumeOn } from './icons';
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
      setUser(current => (current ? { ...current, availability_status: status } : current));
    };
    const onRefresh = () => {
      load();
    };
    window.addEventListener('mm-support-availability', onChange);
    window.addEventListener('mm-support-refresh', onRefresh);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener('mm-support-availability', onChange);
      window.removeEventListener('mm-support-refresh', onRefresh);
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

  return (
    <Suspense fallback={<main className="min-h-screen grid place-items-center text-zinc-400">Loading workspace…</main>}>
      <SupportCallProvider>
        <SupportShell
          title={title}
          path={path}
          user={user}
          installEvent={installEvent}
          onInstalled={() => setInstallEvent(null)}
          onLogout={() => {
            clearAuth();
            router.push('/support/login');
          }}
        >
          {children}
        </SupportShell>
      </SupportCallProvider>
    </Suspense>
  );
}

function SupportShell({
  title,
  path,
  user,
  installEvent,
  onInstalled,
  onLogout,
  children,
}: {
  title: string;
  path: string;
  user: Account & { initials?: string };
  installEvent: Event | null;
  onInstalled: () => void;
  onLogout: () => void;
  children: ReactNode;
}) {
  const { connected, ringtoneEnabled, toggleRingtoneSetting, pushState, enablePushAndAudio, banner, dismissBanner } =
    useSupportCall();
  const initials = user.full_name
    .split(' ')
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase();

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
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                connected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-400'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
              {connected ? 'Calls live' : 'Connecting…'}
            </span>

            <button
              type="button"
              onClick={toggleRingtoneSetting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-900"
              title="Toggle incoming call ringtone"
            >
              {ringtoneEnabled ? <VolumeOn className="h-3.5 w-3.5 text-emerald-300" /> : <VolumeOff className="h-3.5 w-3.5 text-zinc-500" />}
              {ringtoneEnabled ? 'Ringtone on' : 'Ringtone off'}
            </button>

            {pushState === 'default' && (
              <button
                type="button"
                onClick={enablePushAndAudio}
                className="rounded-lg bg-violet-600/20 border border-violet-500/40 px-2.5 py-1 text-xs text-violet-200 hover:bg-violet-600/30"
              >
                Enable alerts &amp; sound
              </button>
            )}

            <div className="h-9 w-9 rounded-full bg-zinc-800 grid place-items-center text-sm">{initials}</div>
            <div className="text-sm">
              <p>{user.full_name}</p>
              <p className="text-zinc-500">
                {user.department || 'Support'} ·{' '}
                {user.in_active_call
                  ? 'BUSY (In call)'
                  : user.effective_availability && user.effective_availability !== user.availability_status
                    ? `${user.effective_availability} (${user.availability_status})`
                    : user.availability_status}
              </p>
            </div>
            {installEvent && (
              <button
                onClick={() => {
                  const prompt = installEvent as Event & { prompt: () => Promise<void> };
                  prompt.prompt().catch(() => undefined);
                  onInstalled();
                }}
                className="text-sm text-violet-300"
              >
                Install app
              </button>
            )}
            <button onClick={onLogout} className="text-sm text-zinc-500">
              Log out
            </button>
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
      <main className="max-w-5xl mx-auto px-4 py-6">
        {banner && (
          <div
            className={`mb-4 flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm ${
              banner.kind === 'warn'
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
            }`}
          >
            <span>{banner.text}</span>
            <button type="button" onClick={dismissBanner} className="text-xs opacity-70 hover:opacity-100">
              Dismiss
            </button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
