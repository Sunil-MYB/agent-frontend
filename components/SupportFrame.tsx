'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import SupportCallProvider, { useSupportCall } from './SupportCallProvider';
import { Calendar, Grid, LogOut, Logo, Monitor, Phone, UserIcon, VolumeOff, VolumeOn } from './icons';
import { Account, clearAuth, currentAccount } from '@/lib/api';

const LINKS = [
  ['/support/dashboard', 'Dashboard', Grid],
  ['/support/products', 'Products', Monitor],
  ['/support/requests', 'Requests', Phone],
  ['/support/meetings', 'Meetings', Calendar],
  ['/support/profile', 'Profile', UserIcon],
] as const;

/** Signed-in support person kept across tab switches so the frame does not reload on every page. */
let cachedSupport: (Account & { initials?: string }) | null = null;

export default function SupportFrame({ title, children }: { title: string; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [user, setUser] = useState<(Account & { initials?: string }) | null>(cachedSupport);
  const [installEvent, setInstallEvent] = useState<Event | null>(null);

  const signedIn = useRef(Boolean(cachedSupport));

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const account = await currentAccount();
        if (!alive) return;
        if (account.role !== 'SUPPORT_PERSON') throw new Error('not support');
        signedIn.current = true;
        cachedSupport = account;
        setUser(account);
      } catch {
        if (!alive || signedIn.current) return;
        cachedSupport = null;
        clearAuth();
        router.replace('/support/login');
      }
    }
    load();
    const timer = setInterval(load, 5000);
    const onChange = (event: Event) => {
      const status = (event as CustomEvent<Account['availability_status']>).detail;
      setUser(current => {
        const next = current ? { ...current, availability_status: status } : current;
        cachedSupport = next;
        return next;
      });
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
            cachedSupport = null;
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

  const active = (href: string) => path === href || (href !== '/support/dashboard' && path.startsWith(href));

  return (
    <div className="relative flex min-h-screen bg-[#07070d] text-zinc-100">
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(rgba(255,255,255,.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.02)_1px,transparent_1px)] bg-[size:48px_48px]" />
      <div className="pointer-events-none fixed -bottom-48 right-0 h-[520px] w-[620px] rounded-full bg-violet-700/15 blur-[140px]" />

      <aside className="sticky top-0 z-10 flex h-screen w-60 shrink-0 flex-col border-r border-white/[.06] bg-[#0b0b13]/90 backdrop-blur-xl">
        <Link href="/support/dashboard" className="flex items-center gap-3 px-5 py-5">
          <Logo className="h-9 w-9 text-sm" />
          <span className="text-[11px] font-semibold uppercase tracking-[.18em] text-zinc-400">MetaMate support</span>
        </Link>
        <nav className="space-y-1 px-3">
          {LINKS.map(([href, label, Icon]) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? 'page' : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${
                active(href)
                  ? 'bg-gradient-to-r from-violet-600 to-indigo-600 font-medium text-white shadow-lg shadow-violet-900/40'
                  : 'text-zinc-400 hover:bg-white/[.05] hover:text-zinc-100'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" />
              {label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto space-y-2 px-3 pb-3">
          <div className="space-y-2 rounded-xl border border-white/[.06] bg-white/[.02] p-2.5">
            <span
              className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium ${
                connected ? 'bg-emerald-500/10 text-emerald-300' : 'bg-white/[.04] text-zinc-400'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${connected ? 'animate-pulse bg-emerald-400' : 'bg-zinc-500'}`} />
              {connected ? 'Calls live' : 'Connecting…'}
            </span>
            <button
              type="button"
              onClick={toggleRingtoneSetting}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-zinc-300 transition hover:bg-white/[.05]"
              title="Toggle incoming call ringtone"
            >
              {ringtoneEnabled ? <VolumeOn className="h-4 w-4 text-emerald-300" /> : <VolumeOff className="h-4 w-4 text-zinc-500" />}
              {ringtoneEnabled ? 'Ringtone on' : 'Ringtone off'}
            </button>
            {pushState === 'default' && (
              <button
                type="button"
                onClick={enablePushAndAudio}
                className="w-full rounded-lg border border-violet-500/40 bg-violet-600/20 px-2 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-600/30"
              >
                Enable alerts &amp; sound
              </button>
            )}
            {installEvent && (
              <button
                onClick={() => {
                  const prompt = installEvent as Event & { prompt: () => Promise<void> };
                  prompt.prompt().catch(() => undefined);
                  onInstalled();
                }}
                className="w-full rounded-lg border border-white/10 px-2 py-1.5 text-xs text-zinc-300 transition hover:bg-white/[.05]"
              >
                Install app
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-white/[.06] bg-white/[.03] p-3">
            <div className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-xs font-semibold text-white">
              {initials}
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#0b0b13] ${
                  user.availability_status === 'AVAILABLE'
                    ? 'bg-emerald-400'
                    : user.availability_status === 'BUSY'
                      ? 'bg-amber-400'
                      : 'bg-zinc-500'
                }`}
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-zinc-100">{user.full_name}</p>
              <p className="truncate text-[11px] text-zinc-500">
                {user.department || 'Support'} ·{' '}
                {user.in_active_call
                  ? 'BUSY (In call)'
                  : user.effective_availability && user.effective_availability !== user.availability_status
                    ? `${user.effective_availability} (${user.availability_status})`
                    : user.availability_status}
              </p>
              <button onClick={onLogout} className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[.04] px-2.5 py-1 text-xs font-medium text-zinc-300 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300">
                <LogOut className="h-3.5 w-3.5" />
                Log out
              </button>
            </div>
          </div>
        </div>
      </aside>

      <main className="relative min-w-0 flex-1 overflow-x-clip px-8 pb-5 pt-6">
        <div className="mx-auto max-w-6xl">
          <h1 className="mb-5 text-2xl font-semibold tracking-tight text-white">{title}</h1>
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
        </div>
      </main>
    </div>
  );
}
