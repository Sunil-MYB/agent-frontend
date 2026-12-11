'use client';

import { AuthShell, EmailField, PasswordField } from '@/components/AuthShell';
import { FileText, Handback, LogOut, Logo, Phone, UserPlus, Users } from '@/components/icons';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import {
  Account, clearAuth, currentAccount, loginAccount, myEscalations, respondEscalation, saveAuth, setAvailability,
} from '@/lib/api';

type Ping = {
  id: string;
  room_name: string;
  prospect_name: string;
  trigger_reason: string;
  prospect_question: string;
  status: string;
};

export default function TeamPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [user, setUser] = useState<Account | null>(null);
  const [pings, setPings] = useState<Ping[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setPings(await myEscalations());
  }

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await loginAccount(email, password);
      if (res.user.role !== 'TEAMMATE') throw new Error('Use a teammate account on this page');
      saveAuth(res.token);
      setUser(res.user);
      setPings(await myEscalations());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(status: Account['availability_status']) {
    const next = await setAvailability(status);
    setUser(next);
  }

  async function answer(id: string, decision: 'ACCEPTED' | 'DECLINED') {
    await respondEscalation(id, decision);
    await load();
  }

  useEffect(() => {
    if (!localStorage.getItem('mm-auth')) return;
    currentAccount()
      .then(async account => {
        if (account.role !== 'TEAMMATE') throw new Error('not teammate');
        setUser(account);
        setPings(await myEscalations());
      })
      .catch(() => clearAuth());
  }, []);

  useEffect(() => {
    if (!user) return;
    const timer = setInterval(() => { load().catch(() => undefined); }, 8000);
    return () => clearInterval(timer);
  }, [user]);

  if (!user) {
    return (
      <AuthShell
        badge="Teammate"
        headline="Be the human"
        accent="behind the AI demo."
        intro="Set yourself available. When a prospect needs a person, you get the handoff and join the call."
        points={[
          { icon: Users, title: 'Set your status', text: 'Available, Busy or Offline. Only available people get handoffs.' },
          { icon: UserPlus, title: 'Accept handoffs', text: 'Accept or decline a live request, then join with one click.' },
          { icon: Handback, title: 'Hand back anytime', text: 'Give the floor back to MetaMate when you are done.' },
        ]}
        title="Teammate sign in"
        subtitle="Use the teammate account your admin created for you."
        error={error}
        busy={busy}
        submitLabel="Sign in"
        onSubmit={onLogin}
        links={[
          { href: '/', label: 'Back to the demo' },
          { href: '/admin/login', label: 'Admin login' },
          { href: '/support/login', label: 'Support login' },
        ]}
      >
        <EmailField label="Work email" value={email} onChange={setEmail} autoFocus />
        <PasswordField value={password} onChange={setPassword} />
      </AuthShell>
    );
  }

  const initials = user.full_name
    .split(' ')
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase();
  const dot: Record<string, string> = { AVAILABLE: 'bg-emerald-400', BUSY: 'bg-amber-400', OFFLINE: 'bg-zinc-500' };
  const card = 'rounded-2xl border border-white/[.08] bg-white/[.03] backdrop-blur';

  return (
    <main className="relative min-h-screen bg-[#07070d] text-zinc-100">
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(rgba(255,255,255,.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.02)_1px,transparent_1px)] bg-[size:48px_48px]" />
      <div className="pointer-events-none fixed -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-violet-600/15 blur-[130px]" />

      <header className="relative border-b border-white/[.06] bg-[#0b0b13]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-center gap-3">
            <Logo className="h-9 w-9 text-sm" />
            <span className="text-[11px] font-semibold uppercase tracking-[.18em] text-zinc-400">MetaMate teammate</span>
          </div>
          <div className="flex items-center gap-2">
          <Link
            href="/team/reports"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3.5 py-2 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110"
          >
            <FileText className="h-4 w-4" />
            Meeting Reports
          </Link>
          <button
            onClick={() => { clearAuth(); setUser(null); }}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3.5 py-2 text-sm font-medium text-zinc-300 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
          </div>
        </div>
      </header>

      <div className="relative mx-auto max-w-4xl space-y-5 px-6 py-6">
        {error && (
          <p role="alert" className="rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">{error}</p>
        )}

        <section className={`${card} flex flex-wrap items-center justify-between gap-5 p-5`}>
          <div className="flex min-w-0 items-center gap-4">
            <div className="relative grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-lg font-semibold text-white shadow-lg shadow-violet-900/40">
              {initials}
              <span className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full border-2 border-[#0d0d18] ${dot[user.availability_status] || 'bg-zinc-500'}`} />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-semibold text-white">{user.full_name}</h1>
              <p className="text-sm text-zinc-400">{user.specialty}</p>
            </div>
          </div>
          <div className="inline-flex gap-1 rounded-xl border border-white/[.08] bg-black/20 p-1">
            {(['AVAILABLE', 'BUSY', 'OFFLINE'] as const).map(status => {
              const on = user.availability_status === status;
              return (
                <button
                  key={status}
                  onClick={() => changeStatus(status)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                    on
                      ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/40'
                      : 'text-zinc-400 hover:bg-white/[.05] hover:text-zinc-100'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${dot[status]}`} />
                  {status}
                </button>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Phone className="h-4 w-4 text-violet-300" />
            Handoffs
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {pings.map(ping => (
              <article
                key={ping.id}
                className={`${card} space-y-3 p-5 ${ping.status === 'PINGED' ? 'border-amber-500/30' : ''}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-sm font-semibold text-white">
                      {(ping.prospect_name || '?').slice(0, 1).toUpperCase()}
                    </div>
                    <p className="truncate font-medium text-zinc-100">{ping.prospect_name}</p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      ping.status === 'PINGED'
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                        : ping.status === 'ACCEPTED'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-white/10 bg-white/[.05] text-zinc-400'
                    }`}
                  >
                    {ping.status === 'PINGED' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />}
                    {ping.status}
                  </span>
                </div>
                <p className="rounded-xl border border-white/[.06] bg-white/[.02] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-200">
                  {ping.trigger_reason}
                </p>
                {ping.status === 'PINGED' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => answer(ping.id, 'ACCEPTED')}
                      className="inline-flex flex-1 items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110"
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => answer(ping.id, 'DECLINED')}
                      className="inline-flex flex-1 items-center justify-center rounded-xl border border-white/10 bg-white/[.04] px-3 py-2.5 text-sm font-semibold text-zinc-200 transition hover:bg-white/[.08]"
                    >
                      Decline
                    </button>
                  </div>
                )}
                {ping.status === 'ACCEPTED' && (
                  <Link
                    href={`/call/${ping.room_name}?role=teammate&name=${encodeURIComponent(user.full_name)}`}
                    className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-900/30 transition hover:bg-emerald-500"
                  >
                    Join the call
                  </Link>
                )}
              </article>
            ))}
          </div>
          {pings.length === 0 && (
            <div className={`${card} px-6 py-12 text-center text-sm text-zinc-500`}>No handoffs yet. Stay AVAILABLE during a demo.</div>
          )}
        </section>
      </div>
    </main>
  );
}
