'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { clearAuth, currentAccount, saveAuth, supportLogin } from '@/lib/api';
import { AuthShell, EmailField, PasswordField } from '@/components/AuthShell';
import { Calendar, Phone, UserPlus } from '@/components/icons';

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
    <AuthShell
      badge="Support portal"
      headline="Join live demos"
      accent="right when you're needed."
      intro="When a prospect asks for a human, MetaMate rings you and hands over the call with full context."
      points={[
        { icon: Phone, title: 'Live call requests', text: 'Accept a handoff and join the same call in one click.' },
        { icon: UserPlus, title: 'Full context', text: 'See who the prospect is and what they asked before you join.' },
        { icon: Calendar, title: 'Your meetings', text: 'Transcripts and history of every demo you joined.' },
      ]}
      title="Support sign in"
      subtitle="For people assigned to a product. This is not the admin login."
      error={error}
      busy={busy}
      submitLabel="Sign in"
      onSubmit={onSubmit}
      links={[
        { href: '/', label: 'Back to the demo' },
        { href: '/admin/login', label: 'Admin login' },
        { href: '/team', label: 'Teammate login' },
      ]}
    >
      <EmailField label="Work email" value={email} onChange={setEmail} autoFocus />
      <PasswordField value={password} onChange={setPassword} />
    </AuthShell>
  );
}
