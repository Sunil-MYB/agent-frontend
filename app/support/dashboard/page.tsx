'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { Account, SupportDashboard, setSupportAvailability, supportDashboard } from '@/lib/api';
import { Banner } from '@/components/AdminFrame';

const STATUSES = ['AVAILABLE', 'BUSY', 'AWAY', 'OFFLINE'] as const;

export default function SupportDashboardPage() {
  const [data, setData] = useState<SupportDashboard | null>(null);
  const [error, setError] = useState('');

  async function load() {
    setData(await supportDashboard());
  }

  useEffect(() => {
    load().catch(err => setError(err instanceof Error ? err.message : 'Could not load the dashboard'));
    const timer = setInterval(() => { load().catch(() => undefined); }, 5000);
    return () => clearInterval(timer);
  }, []);

  async function change(status: Account['availability_status']) {
    setError('');
    try {
      await setSupportAvailability(status);
      window.dispatchEvent(new CustomEvent('mm-support-availability', { detail: status }));
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update availability');
    }
  }

  const cards = [
    ['Assigned products', data?.total_assigned_products ?? '…', '/support/products'],
    ["Today's meetings", data?.todays_meetings ?? '…', '/support/meetings'],
    ['Pending requests', data?.pending_requests ?? '…', '/support/requests'],
    ['Completed sessions', data?.completed_sessions ?? '…', '/support/meetings'],
  ] as const;

  return (
    <SupportFrame title="Dashboard">
      <div className="space-y-6">
        <Banner kind="err" text={error} />
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map(([label, value, href]) => (
            <Link key={label} href={href} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <p className="text-sm text-zinc-400">{label}</p>
              <p className="mt-2 text-3xl font-semibold">{value}</p>
            </Link>
          ))}
        </section>
        <section className="space-y-3">
          <h2 className="font-medium">Availability</h2>
          <p className="text-sm text-zinc-500">Only Available people receive a new handoff. Away, Busy, and Offline do not.</p>
          <div className="flex flex-wrap gap-2">
            {STATUSES.map(status => (
              <button key={status} onClick={() => change(status)}
                className={`rounded-lg px-3 py-2 text-sm border ${data?.profile.availability_status === status ? 'bg-violet-600 border-violet-600' : 'border-zinc-700'}`}>
                {status}
              </button>
            ))}
          </div>
        </section>
        {(data?.pending_requests || 0) > 0 && (
          <Link href="/support/requests" className="block rounded-xl bg-violet-600 px-4 py-3">
            {data?.pending_requests} customer request{data?.pending_requests === 1 ? '' : 's'} waiting
          </Link>
        )}
      </div>
    </SupportFrame>
  );
}
