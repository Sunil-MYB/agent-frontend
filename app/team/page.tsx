'use client';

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

  async function load() {
    setPings(await myEscalations());
  }

  async function onLogin(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await loginAccount(email, password);
      if (res.user.role !== 'TEAMMATE') throw new Error('Use a teammate account on this page');
      saveAuth(res.token);
      setUser(res.user);
      setPings(await myEscalations());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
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
      <main className="min-h-screen grid place-items-center px-6">
        <form onSubmit={onLogin} className="w-full max-w-sm space-y-3">
          <h1 className="text-2xl font-semibold">Teammate</h1>
          <p className="text-sm text-zinc-400">Set yourself available, then accept a live handoff.</p>
          <input className="w-full rounded-lg bg-zinc-900 border border-zinc-700 px-3 py-2" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" />
          <input className="w-full rounded-lg bg-zinc-900 border border-zinc-700 px-3 py-2" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button className="w-full rounded-lg bg-violet-600 py-2">Log in</button>
          <Link href="/admin/login" className="block w-full rounded-lg border border-zinc-700 py-2 text-center text-sm">Admin Login</Link>
          <Link href="/" className="block text-sm text-zinc-500">Back to the demo</Link>
        </form>
      </main>
    );
  }

  return (
    <main className="max-w-xl mx-auto px-6 py-10 space-y-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">{user.full_name}</h1>
          <p className="text-sm text-zinc-400">{user.specialty}</p>
        </div>
        <button onClick={() => { clearAuth(); setUser(null); }} className="text-sm text-zinc-400">Log out</button>
      </header>
      <div className="flex gap-2">
        {(['AVAILABLE', 'BUSY', 'OFFLINE'] as const).map(status => (
          <button key={status} onClick={() => changeStatus(status)}
            className={`rounded-lg px-3 py-2 text-sm border ${user.availability_status === status ? 'bg-violet-600 border-violet-600' : 'border-zinc-700'}`}>
            {status}
          </button>
        ))}
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-medium">Handoffs</h2>
        {pings.map(ping => (
          <article key={ping.id} className="rounded-xl border border-zinc-800 p-4 space-y-2">
            <p className="text-sm text-zinc-400">{ping.status} · {ping.prospect_name}</p>
            <p>{ping.trigger_reason}</p>
            {ping.status === 'PINGED' && (
              <div className="flex gap-2">
                <button onClick={() => answer(ping.id, 'ACCEPTED')} className="rounded-lg bg-violet-600 px-3 py-1 text-sm">Accept</button>
                <button onClick={() => answer(ping.id, 'DECLINED')} className="rounded-lg border border-zinc-700 px-3 py-1 text-sm">Decline</button>
              </div>
            )}
            {ping.status === 'ACCEPTED' && (
              <Link href={`/call/${ping.room_name}?role=teammate&name=${encodeURIComponent(user.full_name)}`} className="text-sm text-violet-300">
                Join the call
              </Link>
            )}
          </article>
        ))}
        {pings.length === 0 && <p className="text-sm text-zinc-500">No handoffs yet. Stay AVAILABLE during a demo.</p>}
      </section>
    </main>
  );
}
