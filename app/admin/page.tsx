'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import AdminFrame, { Banner, cardClass, fieldClass, labelClass } from '@/components/AdminFrame';
import { ArrowRight, CheckCircle, FileText, Globe, Headset, LinkIcon, UserPlus } from '@/components/icons';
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

  const cards = [
    { label: 'Onboarded URLs', value: stats?.total_urls ?? '…', href: '/admin/urls', icon: Globe, tone: 'bg-indigo-500/15 text-indigo-300' },
    { label: 'Active URLs', value: stats?.active_urls ?? '…', href: '/admin/urls', icon: CheckCircle, tone: 'bg-emerald-500/15 text-emerald-300' },
    { label: 'Active support persons', value: stats?.active_support_persons ?? '…', href: '/admin/support', icon: Headset, tone: 'bg-violet-500/15 text-violet-300' },
    { label: 'URL assignments', value: stats?.active_assignments ?? '…', href: '/admin/urls', icon: LinkIcon, tone: 'bg-sky-500/15 text-sky-300' },
  ];

  const statusTone = (value: string) => {
    const v = value.toUpperCase();
    if (v === 'AVAILABLE' || v === 'ACTIVE' || v === 'LIVE') return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300';
    if (v === 'BUSY' || v === 'HUMAN' || v === 'WAITING') return 'border-amber-500/30 bg-amber-500/10 text-amber-300';
    if (v.includes('AI')) return 'border-violet-500/30 bg-violet-500/10 text-violet-200';
    return 'border-white/10 bg-white/[.05] text-zinc-400';
  };

  const pill = (value: string) => (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusTone(value)}`}>
      {value.toUpperCase() === 'AVAILABLE' && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />}
      {value.replaceAll('_', ' ')}
    </span>
  );

  return (
    <AdminFrame title="Dashboard">
      <div className="space-y-5">
        <Banner kind="err" text={error} />

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map(({ label, value, href, icon: Icon, tone }) => (
            <Link
              key={label}
              href={href}
              className={`${cardClass} group p-5 transition hover:-translate-y-0.5 hover:border-violet-500/30 hover:bg-white/[.05]`}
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

        <section className="grid gap-3 sm:grid-cols-3">
          <Link
            href="/admin/urls/new"
            className="flex items-center justify-between rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110"
          >
            Onboard a product URL
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/admin/support/new"
            className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[.03] px-5 py-3.5 text-sm font-medium text-zinc-100 transition hover:border-violet-500/40 hover:bg-white/[.06]"
          >
            Onboard a support person
            <UserPlus className="h-4 w-4 text-zinc-400" />
          </Link>
          <Link
            href="/admin/reports"
            className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[.03] px-5 py-3.5 text-sm font-medium text-zinc-100 transition hover:border-violet-500/40 hover:bg-white/[.06]"
          >
            View meeting reports
            <FileText className="h-4 w-4 text-zinc-400" />
          </Link>
        </section>

        <section className={`${cardClass} p-5`}>
          <h2 className="text-base font-semibold text-white">Recent admin activity</h2>
          <ul className="mt-3 space-y-2.5 border-l border-white/[.08] pl-4 text-sm">
            {(stats?.recent_audit || []).map(item => (
              <li key={item.id} className="relative text-zinc-300">
                <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-violet-400 bg-[#07070d]" />
                <span className="font-medium text-zinc-100">{item.actor_name || 'Admin'}</span> · {item.action.replaceAll('_', ' ')}
              </li>
            ))}
            {stats && stats.recent_audit.length === 0 && (
              <li className="relative text-zinc-500">
                <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-violet-400 bg-[#07070d]" />
                No admin actions recorded yet.
              </li>
            )}
          </ul>
        </section>

        <section className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <div className={`${cardClass} overflow-hidden`}>
            <div className="px-5 pt-5">
              <h2 className="text-base font-semibold text-white">Demo teammates</h2>
              <p className="mt-0.5 text-xs text-zinc-500">These accounts accept live handoffs. They are not product support assignments.</p>
            </div>
            <table className="mt-4 w-full text-left text-sm">
              <thead className="border-y border-white/[.06] text-xs text-zinc-500">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Name</th>
                  <th className="px-5 py-2.5 font-medium">Email</th>
                  <th className="px-5 py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {team.map(person => (
                  <tr key={person.id} className="border-b border-white/[.04] transition last:border-0 hover:bg-white/[.03]">
                    <td className="px-5 py-3 font-medium text-zinc-100">{person.full_name}</td>
                    <td className="px-5 py-3 text-zinc-400">{person.email}</td>
                    <td className="px-5 py-3 text-right">{pill(person.availability_status)}</td>
                  </tr>
                ))}
                {team.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-5 py-6 text-center text-zinc-500">No teammates yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <form onSubmit={onMate} className={`${cardClass} space-y-3.5 p-5`}>
            <h2 className="text-base font-semibold text-white">Add teammate</h2>
            <label className="block">
              <span className={labelClass}>Full name</span>
              <input required placeholder="Full name" className={fieldClass} value={mate.full_name} onChange={e => setMate({ ...mate, full_name: e.target.value })} />
            </label>
            <label className="block">
              <span className={labelClass}>Email</span>
              <input required type="email" placeholder="Email" className={fieldClass} value={mate.email} onChange={e => setMate({ ...mate, email: e.target.value })} />
            </label>
            <label className="block">
              <span className={labelClass}>Password (8+)</span>
              <input required type="password" placeholder="Password (8+)" className={fieldClass} value={mate.password} onChange={e => setMate({ ...mate, password: e.target.value })} />
            </label>
            <label className="block">
              <span className={labelClass}>Specialty, comma separated</span>
              <input placeholder="Specialty, comma separated" className={fieldClass} value={mate.specialty} onChange={e => setMate({ ...mate, specialty: e.target.value })} />
            </label>
            <button className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110">
              Add teammate
            </button>
            <Banner kind="ok" text={notice} />
          </form>
        </section>

        <section className="grid gap-5 lg:grid-cols-2">
          <div className={`${cardClass} overflow-hidden`}>
            <h2 className="px-5 pt-5 text-base font-semibold text-white">Demo sessions</h2>
            <table className="mt-4 w-full text-left text-sm">
              <thead className="border-y border-white/[.06] text-xs text-zinc-500">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Guest</th>
                  <th className="px-5 py-2.5 font-medium">Product</th>
                  <th className="px-5 py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map(session => (
                  <tr key={session.id} className="border-b border-white/[.04] transition last:border-0 hover:bg-white/[.03]">
                    <td className="px-5 py-3 font-medium text-zinc-100">{session.prospect_name}</td>
                    <td className="px-5 py-3 text-zinc-400">{session.product}</td>
                    <td className="px-5 py-3 text-right">
                      <span className="inline-flex gap-1.5">{pill(session.status)}{pill(session.mode)}</span>
                    </td>
                  </tr>
                ))}
                {sessions.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-5 py-6 text-center text-zinc-500">No calls stored yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className={`${cardClass} p-5`}>
            <h2 className="text-base font-semibold text-white">Analytics</h2>
            <ul className="mt-3 max-h-72 space-y-3 overflow-y-auto pr-1 text-sm">
              {analytics.map(row => (
                <li key={row.id} className="rounded-xl border border-white/[.06] bg-white/[.02] p-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-zinc-100">{row.prospect_name}</span>
                    <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                      score {row.lead_score}
                    </span>
                  </div>
                  <p className="mt-1.5 leading-relaxed text-zinc-400">{row.summary}</p>
                </li>
              ))}
              {analytics.length === 0 && <li className="text-zinc-500">A report is written when a call ends.</li>}
            </ul>
          </div>
        </section>
      </div>
    </AdminFrame>
  );
}
