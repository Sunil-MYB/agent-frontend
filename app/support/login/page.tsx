'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { clearAuth, currentAccount, saveAuth, supportLogin } from '@/lib/api';
import { Banner, fieldClass } from '@/components/AdminFrame';

export default function SupportLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem('mm-auth')) return;
    currentAccount()
      .then(account => {
        if (account.role === 'SUPPORT_PERSON') router.replace('/support/dashboard');
        else clearAuth();
      })
      .catch(() => clearAuth());
  }, [router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await supportLogin(email, password);
      if (res.user.role !== 'SUPPORT_PERSON') throw new Error('Only a support person can sign in here');
      saveAuth(res.token);
      router.push('/support/dashboard');
    } catch (err) {
      clearAuth();
      setError(err instanceof Error ? err.message : 'Login failed');
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen grid place-items-center px-6">
      <form onSubmit={onSubmit} className="w-full max-w-sm space-y-3">
        <p className="text-xs uppercase tracking-widest text-violet-300">MetaMate</p>
        <h1 className="text-2xl font-semibold">Support login</h1>
        <p className="text-sm text-zinc-400">For people assigned to a product. This is not an admin login.</p>
        <input className={fieldClass} type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" />
        <input className={fieldClass} type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" />
        <Banner kind="err" text={error} />
        <button disabled={busy} className="w-full rounded-lg bg-violet-600 py-2 disabled:opacity-60">{busy ? 'Signing in…' : 'Log in'}</button>
        <Link href="/" className="block text-sm text-zinc-500">Back to the demo</Link>
      </form>
    </main>
  );
}
