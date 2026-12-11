'use client';

import { useEffect, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { Account, supportProfile } from '@/lib/api';
import { Banner, cardClass } from '@/components/AdminFrame';

export default function SupportProfilePage() {
  const [user, setUser] = useState<(Account & { initials?: string }) | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    supportProfile().then(setUser).catch(err => setError(err instanceof Error ? err.message : 'Could not load profile'));
  }, []);

  const initials = (user?.full_name || '')
    .split(' ')
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase();

  const rows: [string, string][] = user
    ? [
        ['Department', user.department || 'Not set'],
        ['Designation', user.designation || 'Not set'],
        ['Phone', user.contact_number || 'Not set'],
        ['Availability', user.availability_status],
      ]
    : [];

  return (
    <SupportFrame title="Profile">
      <div className="space-y-4">
        <Banner kind="err" text={error} />
        {user && (
          <section className={`${cardClass} max-w-2xl overflow-hidden`}>
            <div className="flex items-center gap-4 border-b border-white/[.06] bg-gradient-to-r from-violet-600/15 to-transparent px-6 py-5">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-lg font-semibold text-white shadow-lg shadow-violet-900/40">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold text-white">{user.full_name}</p>
                <p className="truncate text-sm text-zinc-400">{user.email}</p>
              </div>
            </div>
            <dl className="grid gap-px bg-white/[.04] sm:grid-cols-2">
              {rows.map(([label, value]) => (
                <div key={label} className="bg-[#0b0b13] px-6 py-4">
                  <dt className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">{label}</dt>
                  <dd className="mt-1 text-sm text-zinc-100">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </SupportFrame>
  );
}
