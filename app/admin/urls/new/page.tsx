'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import AdminFrame, { Banner, cardClass, fieldClass, labelClass } from '@/components/AdminFrame';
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

  const needsLogin = form.login_type === 'EMAIL_PASSWORD' || form.login_type === 'USERNAME_PASSWORD';

  return (
    <AdminFrame title="URL onboarding">
      <form onSubmit={onSubmit} className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div className={`${cardClass} space-y-3.5 p-5`}>
          <section className="space-y-3">
            <h2 className="border-b border-white/[.06] pb-2.5 text-base font-semibold text-white">Product details</h2>
            <div className="space-y-3">
              <label className="block">
                <span className={labelClass}>Product / application name</span>
                <input required className={fieldClass} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="MetaMate Demo" />
              </label>
              <label className="block">
                <span className={labelClass}>Product URL</span>
                <input required type="url" className={fieldClass} value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} placeholder="https://example.com" />
              </label>
            </div>
            <label className="block">
              <span className={labelClass}>Description</span>
              <textarea className={`${fieldClass} resize-none`} rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Product demonstration application" />
            </label>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
              <label className="block">
                <span className={labelClass}>Category <span className="text-zinc-500">(optional)</span></span>
                <input className={fieldClass} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="e.g. Business Management" />
              </label>
              <label className="block">
                <span className={labelClass}>Thumbnail URL <span className="text-zinc-500">(optional)</span></span>
                <input type="url" className={fieldClass} value={form.thumbnail_url} onChange={e => setForm({ ...form, thumbnail_url: e.target.value })} placeholder="https://example.com/thumbnail.png" />
              </label>
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border border-white/[.08] bg-white/[.02] p-4">
            <h2 className="text-base font-semibold text-white">Status &amp; login</h2>
            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
              <label className="block">
                <span className={labelClass}>Status</span>
                <select className={fieldClass} value={form.status} onChange={e => setForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })}>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>Login type</span>
                <select className={fieldClass} value={form.login_type} onChange={e => setForm({ ...form, login_type: e.target.value })}>
                  <option value="NONE">No login</option>
                  <option value="EMAIL_PASSWORD">Email and password</option>
                  <option value="USERNAME_PASSWORD">Username and password</option>
                  <option value="SSO">SSO</option>
                </select>
              </label>
              <label className="block">
                <span className={labelClass}>{form.login_type === 'USERNAME_PASSWORD' ? 'Username' : 'Email'}</span>
                <input
                  required={needsLogin}
                  type={form.login_type === 'USERNAME_PASSWORD' ? 'text' : 'email'}
                  className={fieldClass}
                  value={form.login_email}
                  onChange={e => setForm({ ...form, login_email: e.target.value })}
                  placeholder={form.login_type === 'USERNAME_PASSWORD' ? 'demo-user' : 'demo@example.com'}
                />
              </label>
              <label className="block">
                <span className={labelClass}>Password</span>
                <input
                  required={needsLogin}
                  type="password"
                  className={fieldClass}
                  value={form.login_password}
                  onChange={e => setForm({ ...form, login_password: e.target.value })}
                />
              </label>
            </div>
            <p className="text-xs text-zinc-500">The password is stored for the live demo and is not shown again.</p>
          </section>
        </div>

        <div className={`${cardClass} space-y-4 p-5 xl:sticky xl:top-6`}>
          <section className="space-y-3">
            <div>
              <h2 className="text-base font-semibold text-white">Assign support persons</h2>
              <p className="mt-0.5 text-sm text-zinc-500">Only active support persons are listed. Select none, one, or several.</p>
              {people.length === 0 && (
                <p className="text-sm text-zinc-500">No active support persons yet. You can save the URL and assign people later.</p>
              )}
            </div>
            <SupportPicker people={people} selected={selected} onChange={setSelected} />
          </section>

          <Banner kind="err" text={error} />

          <div className="flex justify-end gap-3 border-t border-white/[.06] pt-4">
            <Link
              href="/admin/urls"
              className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/[.06]"
            >
              Cancel
            </Link>
            <button
              disabled={busy}
              className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110 disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Save URL'}
            </button>
          </div>
        </div>
      </form>
    </AdminFrame>
  );
}
