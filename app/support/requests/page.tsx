'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { Banner } from '@/components/AdminFrame';
import { HandoffRequest, acceptHandoff, currentAccount, declineHandoff, supportRequests } from '@/lib/api';

export default function SupportRequestsPage() {
  const [rows, setRows] = useState<HandoffRequest[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setRows(await supportRequests());
  }

  useEffect(() => {
    currentAccount().then(account => setName(account.full_name)).catch(() => undefined);
    load().catch(err => setError(err instanceof Error ? err.message : 'Could not load requests'));
    const timer = setInterval(() => { load().catch(() => undefined); }, 5000);
    return () => clearInterval(timer);
  }, []);

  async function answer(id: string, decision: 'accept' | 'decline') {
    setError('');
    setNotice('');
    try {
      if (decision === 'accept') await acceptHandoff(id);
      else await declineHandoff(id);
      setNotice(decision === 'accept' ? 'You accepted. Join the customer’s existing call.' : 'Declined. The next available person can be invited.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the request');
    }
  }

  return (
    <SupportFrame title="Requests">
      <div className="space-y-3">
        <Banner kind="ok" text={notice} />
        <Banner kind="err" text={error} />
        <p className="text-sm text-zinc-500">This list refreshes every few seconds while the workspace is open.</p>
        {rows.length === 0 && <p className="text-sm text-zinc-500">No requests yet.</p>}
        {rows.map(row => (
          <article key={row.id} className="rounded-xl border border-zinc-800 p-4 space-y-2">
            <p className="text-sm text-zinc-400">{row.status} · {row.prospect_name || 'Customer'}</p>
            <p>{row.prospect_question || row.trigger_reason}</p>
            {row.expires_at && row.status === 'PINGED' && <p className="text-xs text-zinc-500">Respond before {new Date(row.expires_at).toLocaleTimeString()}</p>}
            {row.status === 'PINGED' && (
              <div className="flex gap-2">
                <button onClick={() => answer(row.id, 'accept')} className="rounded-lg bg-violet-600 px-3 py-1.5 text-sm">Accept</button>
                <button onClick={() => answer(row.id, 'decline')} className="rounded-lg border border-zinc-700 px-3 py-1.5 text-sm">Decline</button>
              </div>
            )}
            {row.status === 'ACCEPTED' && (
              <Link className="inline-block rounded-lg bg-violet-600 px-3 py-1.5 text-sm" href={`/call/${row.room_name}?role=teammate&name=${encodeURIComponent(name)}`}>
                Join the customer call
              </Link>
            )}
          </article>
        ))}
      </div>
    </SupportFrame>
  );
}
