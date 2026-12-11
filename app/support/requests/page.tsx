'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { Banner, cardClass } from '@/components/AdminFrame';
import { Phone } from '@/components/icons';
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

  const pill = (status: string) =>
    status === 'PINGED'
      ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
      : status === 'ACCEPTED'
        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
        : 'border-white/10 bg-white/[.05] text-zinc-400';

  return (
    <SupportFrame title="Requests">
      <div className="space-y-4">
        <Banner kind="ok" text={notice} />
        <Banner kind="err" text={error} />
        <p className="flex items-center gap-2 text-sm text-zinc-500">
          <Phone className="h-4 w-4 text-violet-300" />
          Incoming calls ring automatically in full-screen while the workspace is open.
        </p>
        {rows.length === 0 && (
          <div className={`${cardClass} px-6 py-12 text-center text-sm text-zinc-500`}>No requests yet.</div>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          {rows.map(row => (
            <article
              key={row.id}
              className={`${cardClass} space-y-3 p-5 ${row.status === 'PINGED' ? 'border-amber-500/30 shadow-lg shadow-amber-900/10' : ''}`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 text-sm font-semibold text-white">
                    {(row.prospect_name || 'C').slice(0, 1).toUpperCase()}
                  </div>
                  <p className="truncate font-medium text-zinc-100">{row.prospect_name || 'Customer'}</p>
                </div>
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${pill(row.status)}`}>
                  {row.status === 'PINGED' && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" />}
                  {row.status}
                </span>
              </div>
              <p className="rounded-xl border border-white/[.06] bg-white/[.02] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-200">
                {row.prospect_question || row.trigger_reason}
              </p>
              {row.expires_at && row.status === 'PINGED' && (
                <p className="text-xs text-amber-300/80">Respond before {new Date(row.expires_at).toLocaleTimeString()}</p>
              )}
              {row.status === 'PINGED' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => answer(row.id, 'accept')}
                    className="inline-flex flex-1 items-center justify-center rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-900/30 transition hover:bg-emerald-500"
                  >
                    Accept Call
                  </button>
                  <button
                    onClick={() => answer(row.id, 'decline')}
                    className="inline-flex flex-1 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm font-semibold text-red-200 transition hover:bg-red-500/20"
                  >
                    Decline
                  </button>
                </div>
              )}
              {row.status === 'ACCEPTED' && !row.left_at && !['ENDED', 'COMPLETED', 'FAILED'].includes(row.meeting_status || '') && (
                <Link
                  className="inline-flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110"
                  href={`/support/call/${row.room_name}?name=${encodeURIComponent(name)}`}
                >
                  Open active meeting
                </Link>
              )}
              {row.status === 'ACCEPTED' && (row.left_at || ['ENDED', 'COMPLETED', 'FAILED'].includes(row.meeting_status || '')) && (
                <p className="rounded-lg bg-white/[.03] px-3 py-2 text-center text-xs text-zinc-500">
                  {['ENDED', 'COMPLETED', 'FAILED'].includes(row.meeting_status || '') ? 'Meeting ended' : 'Joined and left call'}
                </p>
              )}
            </article>
          ))}
        </div>
      </div>
    </SupportFrame>
  );
}
