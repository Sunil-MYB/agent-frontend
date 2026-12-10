'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import AdminFrame, { Banner } from '@/components/AdminFrame';
import { ProductUrl, onboardedProducts } from '@/lib/api';

export default function UrlManagementPage() {
  const [rows, setRows] = useState<ProductUrl[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    onboardedProducts()
      .then(setRows)
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load URLs'))
      .finally(() => setLoading(false));
  }, []);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter(row => !needle || `${row.name} ${row.url} ${row.description}`.toLowerCase().includes(needle));
  }, [rows, query]);

  return (
    <AdminFrame title="URL Management">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search product or URL"
            className="w-full max-w-sm rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2"
          />
          <Link href="/admin/urls/new" className="rounded-lg bg-violet-600 px-4 py-2 text-sm">Onboard URL</Link>
        </div>
        <Banner kind="err" text={error} />
        {loading && <p className="text-sm text-zinc-500">Loading URLs…</p>}
        {!loading && visible.length === 0 && <p className="text-sm text-zinc-500">No onboarded URLs yet.</p>}
        {!loading && visible.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-zinc-800">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-zinc-900 text-zinc-400">
                <tr>
                  <th className="px-3 py-2 font-medium">Product name</th>
                  <th className="px-3 py-2 font-medium">Product URL</th>
                  <th className="px-3 py-2 font-medium">Description</th>
                  <th className="px-3 py-2 font-medium">Assigned support</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(row => (
                  <tr key={row.id} className="border-t border-zinc-800">
                    <td className="px-3 py-3">{row.name}</td>
                    <td className="px-3 py-3 max-w-[220px] truncate">{row.url}</td>
                    <td className="px-3 py-3 max-w-[220px] truncate text-zinc-400">{row.description || '—'}</td>
                    <td className="px-3 py-3">{row.assigned_support_count}</td>
                    <td className="px-3 py-3">{row.status === 'ACTIVE' ? 'Active' : 'Inactive'}</td>
                    <td className="px-3 py-3 space-x-3 whitespace-nowrap">
                      <Link className="text-violet-300" href={`/admin/urls/${row.id}`}>View</Link>
                      <Link className="text-violet-300" href={`/admin/urls/${row.id}#edit`}>Edit</Link>
                      <Link className="text-violet-300" href={`/admin/urls/${row.id}#support`}>Manage support</Link>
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
