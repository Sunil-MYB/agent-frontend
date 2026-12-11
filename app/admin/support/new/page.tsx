'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import AdminFrame, { Banner, cardClass, fieldClass, labelClass } from '@/components/AdminFrame';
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
      <form onSubmit={onSubmit} className={`${cardClass} max-w-4xl space-y-5 p-6`}>
        <p className="rounded-xl border border-violet-500/20 bg-violet-500/[.07] px-4 py-2.5 text-sm text-zinc-300">
          This creates a support-person account. It does not grant admin access. The password is stored as a hash.
        </p>

        <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
          <label className="block">
            <span className={labelClass}>Full name</span>
            <input required className={fieldClass} value={form.full_name} onChange={e => set('full_name', e.target.value)} />
          </label>
          <label className="block">
            <span className={labelClass}>Email address</span>
            <input required type="email" className={fieldClass} value={form.email} onChange={e => set('email', e.target.value)} />
          </label>
          <label className="block">
            <span className={labelClass}>Initial password</span>
            <input required minLength={8} type="password" className={fieldClass} value={form.password} onChange={e => set('password', e.target.value)} />
          </label>
          <label className="block">
            <span className={labelClass}>Department</span>
            <select className={fieldClass} value={form.department} onChange={e => set('department', e.target.value)}>
              {DEPARTMENTS.map(department => <option key={department}>{department}</option>)}
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>Designation <span className="text-zinc-500">(optional)</span></span>
            <input className={fieldClass} value={form.designation} onChange={e => set('designation', e.target.value)} />
          </label>
          <label className="block">
            <span className={labelClass}>Contact number <span className="text-zinc-500">(optional)</span></span>
            <input className={fieldClass} value={form.contact_number} onChange={e => set('contact_number', e.target.value)} />
          </label>
          <label className="block">
            <span className={labelClass}>Status</span>
            <select className={fieldClass} value={form.status} onChange={e => set('status', e.target.value as 'ACTIVE' | 'INACTIVE')}>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </label>
        </div>

        <Banner kind="err" text={error} />

        <div className="flex justify-end gap-3 border-t border-white/[.06] pt-5">
          <Link
            href="/admin/support"
            className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/[.06]"
          >
            Cancel
          </Link>
          <button
            disabled={busy}
            className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110 disabled:opacity-60"
          >
            {busy ? 'Saving…' : 'Save support person'}
          </button>
        </div>
      </form>
    </AdminFrame>
  );
}
