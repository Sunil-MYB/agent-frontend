'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import AdminFrame, { Banner, cardClass } from '@/components/AdminFrame';
import { Plus, Search } from '@/components/icons';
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

  const btn = 'rounded-lg border border-white/10 bg-white/[.04] px-2.5 py-1 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[.08]';

  return (
    <AdminFrame
      title="URL Management"
      action={
        <Link
          href="/admin/urls/new"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110"
        >
          <Plus className="h-4 w-4" />
          Onboard URL
        </Link>
      }
    >
      <div className="space-y-4">
        <label className="relative block w-full max-w-sm">
          <span className="sr-only">Search product or URL</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search product or URL"
            className="w-full rounded-xl border border-white/10 bg-white/[.04] py-2.5 pl-10 pr-3.5 text-sm text-zinc-100 placeholder:text-zinc-600 outline-none transition focus:border-violet-500/70 focus:ring-4 focus:ring-violet-500/15"
          />
        </label>
        <Banner kind="err" text={error} />
        <div className={`${cardClass} overflow-x-auto`}>
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="border-b border-white/[.06] text-xs text-zinc-500">
              <tr>
                <th className="px-5 py-3 font-medium">Product name</th>
                <th className="px-5 py-3 font-medium">Product URL</th>
                <th className="px-5 py-3 font-medium">Description</th>
                <th className="px-5 py-3 text-center font-medium">Assigned support</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-zinc-500">Loading URLs…</td>
                </tr>
              )}
              {!loading && visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-zinc-500">No onboarded URLs yet.</td>
                </tr>
              )}
              {!loading &&
                visible.map(row => (
                  <tr key={row.id} className="border-b border-white/[.04] transition last:border-0 hover:bg-white/[.03]">
                    <td className="px-5 py-3.5 font-semibold text-zinc-100">{row.name}</td>
                    <td className="max-w-[260px] truncate px-5 py-3.5 text-zinc-400">{row.url}</td>
                    <td className="max-w-[220px] truncate px-5 py-3.5 text-zinc-500">{row.description || '—'}</td>
                    <td className="px-5 py-3.5 text-center">
                      <span className="inline-grid h-6 min-w-6 place-items-center rounded-full bg-white/[.06] px-2 text-xs font-semibold text-zinc-200">
                        {row.assigned_support_count}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      {row.status === 'ACTIVE' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[.05] px-2 py-0.5 text-[11px] font-semibold text-zinc-400">
                          <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <span className="inline-flex gap-1.5">
                        <Link className={btn} href={`/admin/urls/${row.id}`}>View</Link>
                        <Link className={btn} href={`/admin/urls/${row.id}#edit`}>Edit</Link>
                        <Link
                          className="rounded-lg border border-violet-500/30 bg-violet-500/15 px-2.5 py-1 text-xs font-medium text-violet-200 transition hover:bg-violet-500/25"
                          href={`/admin/urls/${row.id}#support`}
                        >
                          Manage support
                        </Link>
                      </span>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminFrame>
  );
}
