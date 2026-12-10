'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import AdminFrame, { Banner, fieldClass } from '@/components/AdminFrame';
import { DEPARTMENTS, SupportPerson, setSupportStatus, supportPersons } from '@/lib/api';

export default function SupportListPage() {
  const [rows, setRows] = useState<SupportPerson[]>([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  async function load(term = search) {
    setRows(await supportPersons(term));
  }

  useEffect(() => {
    load('')
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load support persons'))
      .finally(() => setLoading(false));
  }, []);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await load(search);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
    }
  }

  async function toggle(person: SupportPerson) {
    setError('');
    setNotice('');
    try {
      const next = person.account_status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      await setSupportStatus(person.id, next);
      setNotice(next === 'ACTIVE' ? `${person.full_name} is active again.` : `${person.full_name} was deactivated. Existing URL assignments were kept.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change status');
    }
  }

  return (
    <AdminFrame title="Support persons">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <form onSubmit={onSearch} className="flex gap-2">
            <input className={fieldClass} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or email" />
            <button className="rounded-lg border border-zinc-700 px-4">Search</button>
          </form>
          <Link href="/admin/support/new" className="rounded-lg bg-violet-600 px-4 py-2 text-sm">Onboard support person</Link>
        </div>
        <p className="text-xs text-zinc-500">Departments: {DEPARTMENTS.join(', ')}</p>
        <Banner kind="ok" text={notice} />
        <Banner kind="err" text={error} />
        {loading && <p className="text-sm text-zinc-500">Loading support persons…</p>}
        {!loading && rows.length === 0 && <p className="text-sm text-zinc-500">No support persons yet.</p>}
        {!loading && rows.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-zinc-800">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-zinc-900 text-zinc-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Name</th>
                  <th className="px-3 py-2 font-medium">Email</th>
                  <th className="px-3 py-2 font-medium">Department</th>
                  <th className="px-3 py-2 font-medium">Designation</th>
                  <th className="px-3 py-2 font-medium">Contact</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(person => (
                  <tr key={person.id} className="border-t border-zinc-800">
                    <td className="px-3 py-3">{person.full_name}</td>
                    <td className="px-3 py-3">{person.email}</td>
                    <td className="px-3 py-3">{person.department || '—'}</td>
                    <td className="px-3 py-3">{person.designation || '—'}</td>
                    <td className="px-3 py-3">{person.contact_number || '—'}</td>
                    <td className="px-3 py-3">{person.account_status === 'ACTIVE' ? 'Active' : 'Inactive'}</td>
                    <td className="px-3 py-3">
                      <button onClick={() => toggle(person)} className="text-violet-300">
                        {person.account_status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminFrame>
  );
}
