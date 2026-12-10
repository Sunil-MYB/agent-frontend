'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { Banner } from '@/components/AdminFrame';
import { SupportMeeting, supportMeetings } from '@/lib/api';

export default function SupportMeetingsPage() {
  const [rows, setRows] = useState<SupportMeeting[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    supportMeetings().then(setRows).catch(err => setError(err instanceof Error ? err.message : 'Could not load meetings'));
  }, []);

  return (
    <SupportFrame title="Meetings">
      <Banner kind="err" text={error} />
      {rows.length === 0 && <p className="mt-3 text-sm text-zinc-500">No meetings yet. Accept a request to join a customer call.</p>}
      <div className="mt-4 space-y-3">
        {rows.map(row => (
          <article key={row.id} className="rounded-xl border border-zinc-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium">{row.customer_name} · {row.product_name}</p>
              <p className="text-sm text-zinc-400">{row.status}{row.started_at ? ` · ${new Date(row.started_at).toLocaleString()}` : ''}</p>
            </div>
            <Link className="text-sm text-violet-300" href={`/support/meetings/${row.id}/transcript`}>Transcript</Link>
          </article>
        ))}
      </div>
    </SupportFrame>
  );
}
