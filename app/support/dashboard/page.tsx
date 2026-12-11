'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { Account, SupportDashboard, setSupportAvailability, supportDashboard } from '@/lib/api';
import { Banner, cardClass } from '@/components/AdminFrame';
import { ArrowRight, Calendar, CheckCircle, Monitor, Phone } from '@/components/icons';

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
    const onRefresh = () => { load().catch(() => undefined); };
    window.addEventListener('mm-support-refresh', onRefresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('mm-support-refresh', onRefresh);
    };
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
    { label: 'Assigned products', value: data?.total_assigned_products ?? '…', href: '/support/products', icon: Monitor, tone: 'bg-indigo-500/15 text-indigo-300' },
    { label: "Today's meetings", value: data?.todays_meetings ?? '…', href: '/support/meetings', icon: Calendar, tone: 'bg-sky-500/15 text-sky-300' },
    { label: 'Pending requests', value: data?.pending_requests ?? '…', href: '/support/requests', icon: Phone, tone: 'bg-amber-500/15 text-amber-300' },
    { label: 'Completed sessions', value: data?.completed_sessions ?? '…', href: '/support/meetings', icon: CheckCircle, tone: 'bg-emerald-500/15 text-emerald-300' },
  ];

  const statusDot: Record<string, string> = {
    AVAILABLE: 'bg-emerald-400',
    BUSY: 'bg-amber-400',
    AWAY: 'bg-sky-400',
    OFFLINE: 'bg-zinc-500',
  };

  return (
    <SupportFrame title="Dashboard">
      <div className="space-y-5">
        <Banner kind="err" text={error} />

        {(data?.pending_requests || 0) > 0 && (
          <Link
            href="/support/requests"
            className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-4 font-medium text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110"
          >
            <span className="flex items-center gap-3">
              <span className="relative flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white/70" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-white" />
              </span>
              {data?.pending_requests} customer request{data?.pending_requests === 1 ? '' : 's'} waiting
            </span>
            <ArrowRight className="h-5 w-5" />
          </Link>
        )}

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ label, value, href, icon: Icon, tone }) => (
            <Link
              key={label}
              href={href}
              className={`${cardClass} p-5 transition hover:-translate-y-0.5 hover:border-violet-500/30 hover:bg-white/[.05]`}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm text-zinc-400">{label}</p>
                <span className={`grid h-9 w-9 place-items-center rounded-xl ${tone}`}>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
              </div>
              <p className="mt-3 text-3xl font-semibold text-white">{value}</p>
            </Link>
          ))}
        </section>

        <section className={`${cardClass} p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white">Availability</h2>
            {data && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs ${
                  data.in_active_call
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                    : data.effective_availability === 'AVAILABLE'
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                }`}
              >
                Effective: {data.in_active_call ? 'BUSY (In active call)' : data.effective_availability || data.profile.availability_status}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-zinc-500">
            Only Available people without an active call receive a new handoff.
            {data?.calendar_blocking_live_calls
              ? ' Calendar busy blocks are also configured to pause live calls.'
              : ' Calendar busy blocks apply only to follow-up scheduling.'}
          </p>
          <div className="mt-4 inline-flex flex-wrap gap-1 rounded-xl border border-white/[.08] bg-black/20 p-1">
            {STATUSES.map(status => {
              const on = data?.profile.availability_status === status;
              return (
                <button
                  key={status}
                  onClick={() => change(status)}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
                    on
                      ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/40'
                      : 'text-zinc-400 hover:bg-white/[.05] hover:text-zinc-100'
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${statusDot[status]}`} />
                  {status}
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </SupportFrame>
  );
}
