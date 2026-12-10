'use client';

import { useEffect, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { Account, supportProfile } from '@/lib/api';
import { Banner } from '@/components/AdminFrame';

export default function SupportProfilePage() {
  const [user, setUser] = useState<(Account & { initials?: string }) | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    supportProfile().then(setUser).catch(err => setError(err instanceof Error ? err.message : 'Could not load profile'));
  }, []);

  return (
    <SupportFrame title="Profile">
      <Banner kind="err" text={error} />
      {user && (
        <section className="max-w-lg rounded-xl border border-zinc-800 p-4 space-y-2 text-sm">
          <p className="text-lg font-medium">{user.full_name}</p>
          <p className="text-zinc-400">{user.email}</p>
          <p>Department · {user.department || 'Not set'}</p>
          <p>Designation · {user.designation || 'Not set'}</p>
          <p>Phone · {user.contact_number || 'Not set'}</p>
          <p>Availability · {user.availability_status}</p>
        </section>
      )}
    </SupportFrame>
  );
}
