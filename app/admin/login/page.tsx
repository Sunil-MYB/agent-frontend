'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { adminLogin, clearAuth, currentAccount, saveAuth } from '@/lib/api';
import { AuthShell, EmailField, PasswordField } from '@/components/AuthShell';
import { Monitor, Shield, Users } from '@/components/icons';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('admin@metamate.local');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem('mm-auth')) return;
    currentAccount()
      .then(account => {
        if (account.role === 'ADMIN') router.replace('/admin');
        else clearAuth();
      })
      .catch(() => clearAuth());
  }, [router]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await adminLogin(email, password);
      if (res.user.role !== 'ADMIN') throw new Error('Only an administrator can sign in here');
      saveAuth(res.token);
      router.push('/admin');
    } catch (err) {
      clearAuth();
      setError(err instanceof Error ? err.message : 'Login failed');
      setBusy(false);
    }
  }

  return (
    <AuthShell
      badge="Admin portal"
      headline="Run every demo"
      accent="from one place."
      intro="Onboard products, manage your support team and see how every live demo went."
      points={[
        { icon: Monitor, title: 'Products & URLs', text: 'Onboard a product once. MetaMate learns and demos it live.' },
        { icon: Users, title: 'Support team', text: 'Assign the right people to each product for live handoffs.' },
        { icon: Shield, title: 'Reports & feedback', text: 'Transcripts, AI summaries and prospect ratings for every call.' },
      ]}
      title="Admin sign in"
      subtitle="Only administrator accounts can open the admin portal."
      error={error}
      busy={busy}
      submitLabel="Sign in to admin"
      onSubmit={onSubmit}
      links={[
        { href: '/', label: 'Back to the demo' },
        { href: '/support/login', label: 'Support login' },
        { href: '/team', label: 'Teammate login' },
      ]}
    >
      <EmailField label="Admin email" value={email} onChange={setEmail} placeholder="admin@company.com" />
      <PasswordField value={password} onChange={setPassword} autoFocus />
    </AuthShell>
  );
}
