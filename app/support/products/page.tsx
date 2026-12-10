'use client';

import { useEffect, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { AssignedProduct, supportProducts } from '@/lib/api';
import { Banner } from '@/components/AdminFrame';

export default function SupportProductsPage() {
  const [rows, setRows] = useState<AssignedProduct[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supportProducts()
      .then(setRows)
      .catch(err => setError(err instanceof Error ? err.message : 'Could not load products'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <SupportFrame title="Assigned products">
      <Banner kind="err" text={error} />
      {loading && <p className="text-sm text-zinc-500">Loading products…</p>}
      {!loading && rows.length === 0 && <p className="text-sm text-zinc-500">No product is assigned to you yet.</p>}
      <div className="mt-4 space-y-3">
        {rows.map(row => (
          <article key={row.assignment_id} className="rounded-xl border border-zinc-800 p-4 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-medium">{row.name}</h2>
              <span className="text-xs text-zinc-400">{row.status === 'ACTIVE' ? 'Active' : 'Inactive'}</span>
            </div>
            <a className="block text-sm text-violet-300 break-all" href={row.url} target="_blank" rel="noreferrer">{row.url}</a>
            <p className="text-sm text-zinc-400">{row.description || 'No description'}</p>
          </article>
        ))}
      </div>
    </SupportFrame>
  );
}
