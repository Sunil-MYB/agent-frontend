'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import AdminFrame, { Banner, fieldClass } from '@/components/AdminFrame';
import { DEPARTMENTS, createSupportPerson } from '@/lib/api';

export default function OnboardSupportPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    full_name: '', email: '', password: '', department: 'Sales', designation: '', contact_number: '', status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm(current => ({ ...current, [key]: value }));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await createSupportPerson(form);
      router.push('/admin/support');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the support person');
      setBusy(false);
    }
  }

  return (
    <AdminFrame title="Support person onboarding">
      <form onSubmit={onSubmit} className="max-w-xl space-y-4">
        <p className="text-sm text-zinc-500">This creates a support-person account. It does not grant admin access. The password is stored as a hash.</p>
        <label className="block text-sm text-zinc-400">Full name
          <input required className={`${fieldClass} mt-1`} value={form.full_name} onChange={e => set('full_name', e.target.value)} />
        </label>
        <label className="block text-sm text-zinc-400">Email address
          <input required type="email" className={`${fieldClass} mt-1`} value={form.email} onChange={e => set('email', e.target.value)} />
        </label>
        <label className="block text-sm text-zinc-400">Initial password
          <input required minLength={8} type="password" className={`${fieldClass} mt-1`} value={form.password} onChange={e => set('password', e.target.value)} />
        </label>
        <label className="block text-sm text-zinc-400">Department
          <select className={`${fieldClass} mt-1`} value={form.department} onChange={e => set('department', e.target.value)}>
            {DEPARTMENTS.map(department => <option key={department}>{department}</option>)}
          </select>
        </label>
        <label className="block text-sm text-zinc-400">Designation (optional)
          <input className={`${fieldClass} mt-1`} value={form.designation} onChange={e => set('designation', e.target.value)} />
        </label>
        <label className="block text-sm text-zinc-400">Contact number (optional)
          <input className={`${fieldClass} mt-1`} value={form.contact_number} onChange={e => set('contact_number', e.target.value)} />
        </label>
        <label className="block text-sm text-zinc-400">Status
          <select className={`${fieldClass} mt-1`} value={form.status} onChange={e => set('status', e.target.value as 'ACTIVE' | 'INACTIVE')}>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </label>
        <Banner kind="err" text={error} />
        <button disabled={busy} className="rounded-lg bg-violet-600 px-4 py-2 disabled:opacity-60">{busy ? 'Saving…' : 'Save support person'}</button>
      </form>
    </AdminFrame>
  );
}
