'use client';

import { useEffect, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { AssignedProduct, supportProducts } from '@/lib/api';
import { Banner, cardClass } from '@/components/AdminFrame';
import { Monitor } from '@/components/icons';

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
      <div className="space-y-4">
        <Banner kind="err" text={error} />
        {loading && <p className="text-sm text-zinc-500">Loading products…</p>}
        {!loading && rows.length === 0 && (
          <div className={`${cardClass} px-6 py-12 text-center text-sm text-zinc-500`}>No product is assigned to you yet.</div>
        )}
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map(row => (
            <article key={row.assignment_id} className={`${cardClass} flex flex-col gap-3 p-5 transition hover:border-violet-500/30`}>
              <div className="flex items-start justify-between gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Monitor className="h-5 w-5" />
                </span>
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
              </div>
              <h2 className="text-base font-semibold text-white">{row.name}</h2>
              <a className="break-all text-sm text-violet-300 hover:text-violet-200" href={row.url} target="_blank" rel="noreferrer">{row.url}</a>
              <p className="text-sm leading-relaxed text-zinc-400">{row.description || 'No description'}</p>
            </article>
          ))}
        </div>
      </div>
    </SupportFrame>
  );
}
