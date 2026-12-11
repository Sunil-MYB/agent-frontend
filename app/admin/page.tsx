'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import AdminFrame, { Banner, fieldClass } from '@/components/AdminFrame';
import {
  Account, Dashboard, adminAnalytics, adminDashboard, adminSessions, adminTeam, createTeammate,
} from '@/lib/api';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Dashboard | null>(null);
  const [team, setTeam] = useState<Account[]>([]);
  const [sessions, setSessions] = useState<{ id: string; prospect_name: string; product: string; status: string; mode: string }[]>([]);
  const [analytics, setAnalytics] = useState<{ id: string; prospect_name: string; lead_score: number; summary: string }[]>([]);
  const [mate, setMate] = useState({ full_name: '', email: '', password: '', specialty: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function refresh() {
    const [dash, mates, calls, reports] = await Promise.all([
      adminDashboard(), adminTeam(), adminSessions(), adminAnalytics(),
    ]);
    setStats(dash);
    setTeam(mates);
    setSessions(calls);
    setAnalytics(reports);
  }

  useEffect(() => {
    refresh().catch(err => setError(err instanceof Error ? err.message : 'Could not load the dashboard'));
  }, []);

  async function onMate(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await createTeammate(mate);
      setMate({ full_name: '', email: '', password: '', specialty: '' });
      setNotice('Teammate account created.');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the teammate');
    }
  }

  const cards: [string, string | number, string][] = [
    ['Onboarded URLs', stats?.total_urls ?? '…', '/admin/urls'],
    ['Active URLs', stats?.active_urls ?? '…', '/admin/urls'],
    ['Active support persons', stats?.active_support_persons ?? '…', '/admin/support'],
    ['URL assignments', stats?.active_assignments ?? '…', '/admin/urls'],
  ];

  return (
    <AdminFrame title="Dashboard">
      <div className="space-y-10">
        <Banner kind="err" text={error} />
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map(([label, value, href]) => (
            <Link key={label} href={href} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <p className="text-sm text-zinc-400">{label}</p>
              <p className="mt-2 text-3xl font-semibold">{value}</p>
            </Link>
          ))}
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          <Link href="/admin/urls/new" className="rounded-xl bg-violet-600 px-5 py-4 font-medium">Onboard a product URL</Link>
          <Link href="/admin/support/new" className="rounded-xl border border-violet-500 px-5 py-4 font-medium">Onboard a support person</Link>
          <Link href="/admin/reports" className="rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-4 font-medium">View meeting reports</Link>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-medium">Recent admin activity</h2>
          <ul className="space-y-1 text-sm text-zinc-300">
            {(stats?.recent_audit || []).map(item => (
              <li key={item.id}>{item.actor_name || 'Admin'} · {item.action.replaceAll('_', ' ')}</li>
            ))}
            {stats && stats.recent_audit.length === 0 && <li className="text-zinc-500">No admin actions recorded yet.</li>}
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-lg font-medium">Demo teammates</h2>
          <p className="text-sm text-zinc-500">These accounts accept live handoffs. They are not product support assignments.</p>
          <ul className="space-y-1 text-sm text-zinc-300">
            {team.map(person => <li key={person.id}>{person.full_name} · {person.email} · {person.availability_status}</li>)}
            {team.length === 0 && <li className="text-zinc-500">No teammates yet.</li>}
          </ul>
          <form onSubmit={onMate} className="grid gap-2 sm:grid-cols-2">
            <input required placeholder="Full name" className={fieldClass} value={mate.full_name} onChange={e => setMate({ ...mate, full_name: e.target.value })} />
            <input required type="email" placeholder="Email" className={fieldClass} value={mate.email} onChange={e => setMate({ ...mate, email: e.target.value })} />
            <input required type="password" placeholder="Password (8+)" className={fieldClass} value={mate.password} onChange={e => setMate({ ...mate, password: e.target.value })} />
            <input placeholder="Specialty, comma separated" className={fieldClass} value={mate.specialty} onChange={e => setMate({ ...mate, specialty: e.target.value })} />
            <button className="rounded-lg bg-violet-600 py-2">Add teammate</button>
          </form>
          <Banner kind="ok" text={notice} />
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-medium">Demo sessions</h2>
          <ul className="space-y-1 text-sm text-zinc-300">
            {sessions.map(session => <li key={session.id}>{session.prospect_name} · {session.product} · {session.status} · {session.mode}</li>)}
            {sessions.length === 0 && <li className="text-zinc-500">No calls stored yet.</li>}
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-medium">Analytics</h2>
          <ul className="space-y-2 text-sm text-zinc-300">
            {analytics.map(row => <li key={row.id}>{row.prospect_name}: score {row.lead_score}. {row.summary}</li>)}
            {analytics.length === 0 && <li className="text-zinc-500">A report is written when a call ends.</li>}
          </ul>
        </section>
      </div>
    </AdminFrame>
  );
}
