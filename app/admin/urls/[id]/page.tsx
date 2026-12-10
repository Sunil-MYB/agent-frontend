'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import AdminFrame, { Banner, fieldClass } from '@/components/AdminFrame';
import SupportPicker from '@/components/SupportPicker';
import {
  ProductUrl, SupportPerson, assignSupport, onboardedProduct, removeSupport, setProductStatus,
  supportPersons, updateOnboardedProduct,
} from '@/lib/api';

function loginLabel(value: string) {
  if (value === 'EMAIL_PASSWORD') return 'Email and password';
  if (value === 'USERNAME_PASSWORD') return 'Username and password';
  if (value === 'SSO') return 'SSO';
  return 'No login';
}

export default function UrlDetailPage() {
  const params = useParams<{ id: string }>();
  const [product, setProduct] = useState<ProductUrl | null>(null);
  const [people, setPeople] = useState<SupportPerson[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [form, setForm] = useState({
    name: '', url: '', description: '', thumbnail_url: '', category: '', status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
    login_type: 'NONE', login_email: '', login_password: '',
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    const [row, active] = await Promise.all([
      onboardedProduct(params.id),
      supportPersons('', 'ACTIVE'),
    ]);
    setProduct(row);
    setPeople(active);
    setForm({
      name: row.name, url: row.url, description: row.description,
      thumbnail_url: row.thumbnail_url || '', category: row.category || '', status: row.status,
      login_type: row.login_type || 'NONE', login_email: row.login_email || '', login_password: '',
    });
  }

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('saved') === '1') setNotice('URL onboarded.');
    load()
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load this URL'))
      .finally(() => setLoading(false));
  }, [params.id]);

  const activeAssigned = product?.support_persons.filter(person => person.assignment_status === 'ACTIVE') || [];
  const removed = product?.support_persons.filter(person => person.assignment_status !== 'ACTIVE') || [];
  const available = people.filter(person => !activeAssigned.some(assigned => assigned.id === person.id));

  async function onEdit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const saved = await updateOnboardedProduct(params.id, {
        name: form.name,
        url: form.url,
        description: form.description,
        thumbnail_url: form.thumbnail_url,
        category: form.category,
        status: form.status,
        login_type: form.login_type,
        login_email: form.login_email,
        ...(form.login_password ? { demo_password: form.login_password } : {}),
      });
      setProduct(saved);
      setForm({
        name: saved.name, url: saved.url, description: saved.description,
        thumbnail_url: saved.thumbnail_url || '', category: saved.category || '', status: saved.status,
        login_type: saved.login_type || 'NONE', login_email: saved.login_email || '', login_password: '',
      });
      setNotice('URL details saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the URL');
    }
  }

  async function onStatus() {
    if (!product) return;
    setError('');
    setNotice('');
    try {
      const next = product.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      setProduct(await setProductStatus(product.id, next));
      setNotice(next === 'ACTIVE' ? 'URL activated.' : 'URL deactivated. Support assignments were kept.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change status');
    }
  }

  async function onAssign(e: FormEvent) {
    e.preventDefault();
    if (!product || selected.length === 0) return;
    setError('');
    setNotice('');
    try {
      setProduct(await assignSupport(product.id, selected));
      setSelected([]);
      setNotice('Support persons assigned.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not assign support');
    }
  }

  async function onRemove(person: SupportPerson) {
    if (!product) return;
    if (!window.confirm(`Remove ${person.full_name} from this URL? Their account stays, and their other URL assignments stay.`)) return;
    setError('');
    setNotice('');
    try {
      setProduct(await removeSupport(product.id, person.id));
      setNotice(`${person.full_name} was removed from this URL only.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the assignment');
    }
  }

  return (
    <AdminFrame title={product?.name || 'URL'}>
      {loading && <p className="text-sm text-zinc-500">Loading URL…</p>}
      <div className="space-y-8">
        <Banner kind="ok" text={notice} />
        <Banner kind="err" text={error} />
        {product && (
          <>
            <section className="space-y-2 rounded-xl border border-zinc-800 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-medium">Details</h2>
                <button onClick={onStatus} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm">
                  {product.status === 'ACTIVE' ? 'Deactivate URL' : 'Activate URL'}
                </button>
              </div>
              <p><span className="text-zinc-500">URL · </span><a className="text-violet-300 break-all" href={product.url} target="_blank" rel="noreferrer">{product.url}</a></p>
              <p><span className="text-zinc-500">Status · </span>{product.status === 'ACTIVE' ? 'Active' : 'Inactive'}</p>
              <p><span className="text-zinc-500">Description · </span>{product.description || 'No description'}</p>
              <p><span className="text-zinc-500">Category · </span>{product.category || 'Uncategorized'}</p>
              <p><span className="text-zinc-500">Thumbnail · </span>{product.thumbnail_url ? <a className="text-violet-300 break-all" href={product.thumbnail_url} target="_blank" rel="noreferrer">{product.thumbnail_url}</a> : 'Fallback gradient'}</p>
              <p><span className="text-zinc-500">Assigned now · </span>{product.assigned_support_count}</p>
              <p><span className="text-zinc-500">Login type · </span>{loginLabel(product.login_type)}</p>
              <p><span className="text-zinc-500">Email · </span>{product.login_email || 'Not set'}</p>
              <p><span className="text-zinc-500">Password · </span>{product.has_credentials ? 'Saved' : 'Not set'}</p>
            </section>

            <section id="edit" className="space-y-3">
              <h2 className="text-lg font-medium">Edit</h2>
              <form onSubmit={onEdit} className="grid max-w-2xl gap-3">
                <input required className={fieldClass} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                <input required type="url" className={fieldClass} value={form.url} onChange={e => setForm({ ...form, url: e.target.value })} />
                <textarea className={fieldClass} rows={3} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <input className={fieldClass} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="Category (optional)" />
                  <input type="url" className={fieldClass} value={form.thumbnail_url} onChange={e => setForm({ ...form, thumbnail_url: e.target.value })} placeholder="Thumbnail URL (optional)" />
                </div>
                <select className={fieldClass} value={form.status} onChange={e => setForm({ ...form, status: e.target.value as 'ACTIVE' | 'INACTIVE' })}>
                  <option value="ACTIVE">Active</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
                <select className={fieldClass} value={form.login_type} onChange={e => setForm({ ...form, login_type: e.target.value })}>
                  <option value="NONE">No login</option>
                  <option value="EMAIL_PASSWORD">Email and password</option>
                  <option value="USERNAME_PASSWORD">Username and password</option>
                  <option value="SSO">SSO</option>
                </select>
                <input className={fieldClass} type={form.login_type === 'USERNAME_PASSWORD' ? 'text' : 'email'} value={form.login_email} placeholder="Email" onChange={e => setForm({ ...form, login_email: e.target.value })} />
                <input className={fieldClass} type="password" value={form.login_password} placeholder={product.has_credentials ? 'Password saved. Type a new one to replace it' : 'Password'} onChange={e => setForm({ ...form, login_password: e.target.value })} />
                <button className="w-fit rounded-lg bg-violet-600 px-4 py-2">Save changes</button>
              </form>
            </section>

            <section id="support" className="space-y-4">
              <h2 className="text-lg font-medium">Manage support</h2>
              {activeAssigned.length === 0 && <p className="text-sm text-zinc-500">No support person is assigned to this URL.</p>}
              <ul className="space-y-2">
                {activeAssigned.map(person => (
                  <li key={person.assignment_id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-800 px-3 py-2">
                    <span>{person.full_name} · {person.department || 'No department'} · {person.email} · {person.account_status === 'ACTIVE' ? 'Active' : 'Inactive'}</span>
                    <button onClick={() => onRemove(person)} className="text-sm text-red-300">Remove</button>
                  </li>
                ))}
              </ul>
              {removed.length > 0 && (
                <div className="space-y-1 text-sm text-zinc-500">
                  <p>Previously assigned</p>
                  {removed.map(person => <p key={person.assignment_id}>{person.full_name} · removed</p>)}
                </div>
              )}
              <form onSubmit={onAssign} className="max-w-2xl space-y-3">
                <h3 className="font-medium">Add support persons</h3>
                {available.length === 0 && <p className="text-sm text-zinc-500">No other active support persons are available. <Link href="/admin/support/new" className="text-violet-300">Onboard one</Link>.</p>}
                <SupportPicker people={available} selected={selected} onChange={setSelected} />
                <button disabled={selected.length === 0} className="rounded-lg bg-violet-600 px-4 py-2 disabled:opacity-60">Add selected</button>
              </form>
            </section>
          </>
        )}
      </div>
    </AdminFrame>
  );
}
