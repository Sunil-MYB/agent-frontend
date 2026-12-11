'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { Banner, cardClass } from '@/components/AdminFrame';
import { SupportMeeting, supportMeetings } from '@/lib/api';

export default function SupportMeetingsPage() {
  const [rows, setRows] = useState<SupportMeeting[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    supportMeetings().then(setRows).catch(err => setError(err instanceof Error ? err.message : 'Could not load meetings'));
  }, []);

  return (
    <SupportFrame title="Meetings">
      <div className="space-y-4">
        <Banner kind="err" text={error} />
        {rows.length === 0 && (
          <div className={`${cardClass} px-6 py-12 text-center text-sm text-zinc-500`}>
            No meetings yet. Accept a request to join a customer call.
          </div>
        )}
        {rows.length > 0 && (
          <div className={`${cardClass} overflow-hidden`}>
            {rows.map(row => (
              <article
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.05] px-5 py-4 transition last:border-0 hover:bg-white/[.03]"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-sm font-semibold text-white">
                    {(row.customer_name || '?').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-medium text-zinc-100">
                      {row.customer_name} <span className="text-zinc-500">·</span> <span className="text-zinc-300">{row.product_name}</span>
                    </p>
                    <p className="text-xs text-zinc-500">{row.started_at ? new Date(row.started_at).toLocaleString() : ''}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full border border-white/10 bg-white/[.05] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-300">
                    {row.status}
                  </span>
                  <Link
                    className="rounded-lg border border-violet-500/30 bg-violet-500/15 px-3 py-1.5 text-xs font-medium text-violet-200 transition hover:bg-violet-500/25"
                    href={`/support/meetings/${row.id}/transcript`}
                  >
                    Transcript
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </SupportFrame>
  );
}
