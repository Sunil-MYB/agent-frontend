'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { Banner } from '@/components/AdminFrame';
import { HandoffRequest, acceptHandoff, currentAccount, declineHandoff, supportRequests } from '@/lib/api';

export default function SupportRequestsPage() {
  const router = useRouter();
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
    const onRefresh = () => { load().catch(() => undefined); };
    window.addEventListener('mm-support-refresh', onRefresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('mm-support-refresh', onRefresh);
    };
  }, []);

  async function answer(id: string, decision: 'accept' | 'decline') {
    setError('');
    setNotice('');
    try {
      if (decision === 'accept') {
        const res = await acceptHandoff(id);
        sessionStorage.setItem(
          `mm-support-call-${res.room_name}`,
          JSON.stringify({ room: res.room_name, token: res.token, url: res.livekit_url, product_name: res.invitation?.product_name || '' }),
        );
        router.push(`/support/call/${res.room_name}`);
        return;
      } else {
        await declineHandoff(id);
        setNotice('Declined. The next available person can be invited.');
      }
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
        <p className="text-sm text-zinc-500">Incoming calls ring automatically in full-screen while the workspace is open.</p>
        {rows.length === 0 && <p className="text-sm text-zinc-500">No requests yet.</p>}
        {rows.map(row => (
          <article key={row.id} className="rounded-xl border border-zinc-800 p-4 space-y-2">
            <p className="text-sm text-zinc-400">{row.status} · {row.prospect_name || 'Customer'}</p>
            <p>{row.prospect_question || row.trigger_reason}</p>
            {row.expires_at && row.status === 'PINGED' && <p className="text-xs text-zinc-500">Respond before {new Date(row.expires_at).toLocaleTimeString()}</p>}
            {row.status === 'PINGED' && (
              <div className="flex gap-2">
                <button onClick={() => answer(row.id, 'accept')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white">Accept Call</button>
                <button onClick={() => answer(row.id, 'decline')} className="rounded-lg bg-red-600/80 px-3 py-1.5 text-sm font-medium text-white">Decline</button>
              </div>
            )}
            {row.status === 'ACCEPTED' && !row.left_at && !['ENDED', 'COMPLETED', 'FAILED'].includes(row.meeting_status || '') && (
              <Link className="inline-block rounded-lg bg-violet-600 px-3 py-1.5 text-sm" href={`/support/call/${row.room_name}?name=${encodeURIComponent(name)}`}>
                Open active meeting
              </Link>
            )}
            {row.status === 'ACCEPTED' && (row.left_at || ['ENDED', 'COMPLETED', 'FAILED'].includes(row.meeting_status || '')) && (
              <p className="text-xs text-zinc-500">
                {['ENDED', 'COMPLETED', 'FAILED'].includes(row.meeting_status || '') ? 'Meeting ended' : 'Joined and left call'}
              </p>
            )}
          </article>
        ))}
      </div>
    </SupportFrame>
  );
}
