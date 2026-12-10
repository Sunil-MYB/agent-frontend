'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import AdminFrame, { Banner, fieldClass } from '@/components/AdminFrame';
import SupportPicker from '@/components/SupportPicker';
import { SupportPerson, onboardProduct, supportPersons } from '@/lib/api';

export default function OnboardUrlPage() {
  const router = useRouter();
  const [people, setPeople] = useState<SupportPerson[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [form, setForm] = useState({
    name: '', url: '', description: '', thumbnail_url: '', category: '', status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
    login_type: 'NONE', login_email: '', login_password: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supportPersons('', 'ACTIVE').then(setPeople).catch(err => setError(err instanceof Error ? err.message : 'Could not load support persons'));
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const saved = await onboardProduct({
        name: form.name,
        url: form.url,
        description: form.description,
        thumbnail_url: form.thumbnail_url,
        category: form.category,
        status: form.status,
        login_type: form.login_type,
        login_email: form.login_email,
        demo_password: form.login_password,
        support_person_ids: selected,
      });
      router.push(`/admin/urls/${saved.id}?saved=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the URL');
      setBusy(false);
    }
  }

  return (
    <AdminFrame title="URL onboarding">
      <form onSubmit={onSubmit} className="max-w-2xl space-y-4">
        <label className="block text-sm text-zinc-400">Product / application name
          <input required className={`${fieldClass} mt-1`} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="MetaMate Demo" />
        </label>
        <label className="block text-sm text-zinc-400">Product URL
          <input required type="url" className={`${fieldClass} mt-1`} value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://example.com" />
        </label>
        <label className="block text-sm text-zinc-400">Description
          <textarea className={`${fieldClass} mt-1`} rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Product demonstration application" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-zinc-400">Category <span className="text-zinc-600">(optional)</span>
            <input className={`${fieldClass} mt-1`} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="e.g. Business Management" />
          </label>
          <label className="block text-sm text-zinc-400">Thumbnail URL <span className="text-zinc-600">(optional)</span>
            <input type="url" className={`${fieldClass} mt-1`} value={form.thumbnail_url} onChange={e => setForm({ ...form, thumbnail_url: e.target.value })} placeholder="https://example.com/thumbnail.png" />
          </label>
        </div>
        <label className="block text-sm text-zinc-400">Status
          <select className={`${fieldClass} mt-1`} value={form.status} onChange={e => setForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })}>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </label>
        <div className="space-y-3 rounded-xl border border-zinc-800 p-4">
          <h2 className="font-medium">Login</h2>
          <label className="block text-sm text-zinc-400">Login type
            <select className={`${fieldClass} mt-1`} value={form.login_type} onChange={e => setForm({ ...form, login_type: e.target.value })}>
              <option value="NONE">No login</option>
              <option value="EMAIL_PASSWORD">Email and password</option>
              <option value="USERNAME_PASSWORD">Username and password</option>
              <option value="SSO">SSO</option>
            </select>
          </label>
          <label className="block text-sm text-zinc-400">{form.login_type === 'USERNAME_PASSWORD' ? 'Username' : 'Email'}
            <input
              required={form.login_type === 'EMAIL_PASSWORD' || form.login_type === 'USERNAME_PASSWORD'}
              type={form.login_type === 'USERNAME_PASSWORD' ? 'text' : 'email'}
              className={`${fieldClass} mt-1`}
              value={form.login_email}
              onChange={e => setForm({ ...form, login_email: e.target.value })}
              placeholder={form.login_type === 'USERNAME_PASSWORD' ? 'demo-user' : 'demo@example.com'}
            />
          </label>
          <label className="block text-sm text-zinc-400">Password
            <input
              required={form.login_type === 'EMAIL_PASSWORD' || form.login_type === 'USERNAME_PASSWORD'}
              type="password"
              className={`${fieldClass} mt-1`}
              value={form.login_password}
              onChange={e => setForm({ ...form, login_password: e.target.value })}
            />
          </label>
          <p className="text-xs text-zinc-500">The password is stored for the live demo and is not shown again.</p>
        </div>
        <div className="space-y-2">
          <h2 className="font-medium">Assign support persons</h2>
          <p className="text-sm text-zinc-500">Only active support persons are listed. Select none, one, or several.</p>
          {people.length === 0 && <p className="text-sm text-zinc-500">No active support persons yet. You can save the URL and assign people later.</p>}
          <SupportPicker people={people} selected={selected} onChange={setSelected} />
        </div>
        <Banner kind="err" text={error} />
        <button disabled={busy} className="rounded-lg bg-violet-600 px-4 py-2 disabled:opacity-60">{busy ? 'Saving…' : 'Save URL'}</button>
      </form>
    </AdminFrame>
  );
}
