'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  cancelSpecialistInvitation,
  eligibleSpecialists,
  type EligibleSpecialist,
  type EligibleSpecialistsResponse,
  inviteSpecialist,
} from '@/lib/api';
import { UserPlus } from './icons';

const AVAILABILITY_OPTIONS = ['ALL', 'AVAILABLE', 'BUSY', 'AWAY', 'OFFLINE'] as const;

function availabilityStyle(status: string): string {
  switch (status) {
    case 'AVAILABLE':
      return 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200';
    case 'BUSY':
      return 'border-red-400/30 bg-red-500/15 text-red-200';
    case 'AWAY':
      return 'border-amber-400/30 bg-amber-500/15 text-amber-200';
    default:
      return 'border-zinc-600/40 bg-zinc-700/30 text-zinc-300';
  }
}

export default function InviteSpecialistModal({
  meetingId,
  open,
  onClose,
  onInvited,
}: {
  meetingId: string;
  open: boolean;
  onClose: () => void;
  onInvited?: (targetName: string) => void;
}) {
  const [data, setData] = useState<EligibleSpecialistsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<(typeof AVAILABILITY_OPTIONS)[number]>('ALL');
  const [reason, setReason] = useState('');
  const [invitingId, setInvitingId] = useState('');
  const [cancellingId, setCancellingId] = useState('');

  const load = useCallback(async () => {
    if (!meetingId) return;
    setLoading(true);
    setError('');
    try {
      const res = await eligibleSpecialists(meetingId);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load eligible specialists.');
    } finally {
      setLoading(false);
    }
  }, [meetingId]);

  useEffect(() => {
    if (!open) return;
    setActionMsg('');
    load();
    const onSpecialistEvent = () => {
      load();
    };
    window.addEventListener('mm-specialist-event', onSpecialistEvent);
    const timer = setInterval(() => {
      eligibleSpecialists(meetingId).then(setData).catch(() => undefined);
    }, 5000);
    return () => {
      window.removeEventListener('mm-specialist-event', onSpecialistEvent);
      clearInterval(timer);
    };
  }, [load, meetingId, open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.specialists || []).filter((sp: EligibleSpecialist) => {
      if (department && sp.department !== department) return false;
      if (availabilityFilter !== 'ALL' && sp.effective_availability !== availabilityFilter) return false;
      if (!q) return true;
      return `${sp.full_name} ${sp.department} ${sp.designation} ${sp.expertise}`.toLowerCase().includes(q);
    });
  }, [availabilityFilter, data?.specialists, department, search]);

  const pendingInvites = useMemo(
    () => (data?.invitations || []).filter(inv => inv.status === 'PENDING' && !inv.is_expired),
    [data?.invitations],
  );

  async function handleInvite(sp: EligibleSpecialist) {
    if (!sp.can_invite || invitingId) return;
    setInvitingId(sp.id);
    setError('');
    setActionMsg('');
    try {
      await inviteSpecialist(meetingId, sp.id, reason.trim());
      setActionMsg(`Invitation sent to ${sp.full_name}. Ringing them now…`);
      onInvited?.(sp.full_name);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not invite this specialist.');
      await load();
    } finally {
      setInvitingId('');
    }
  }

  async function handleCancel(invitationId: string, name: string) {
    if (cancellingId) return;
    setCancellingId(invitationId);
    setError('');
    setActionMsg('');
    try {
      await cancelSpecialistInvitation(meetingId, invitationId);
      setActionMsg(`Cancelled invitation for ${name || 'specialist'}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel the invitation.');
    } finally {
      setCancellingId('');
    }
  }

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Invite Another Specialist"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#10101c] text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-violet-600/20 text-violet-300">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Invite Another Specialist</h2>
              <p className="text-xs text-zinc-400">
                {data?.product_name ? `${data.product_name} · ` : ''}
                Add an available support specialist to this live meeting
              </p>
            </div>
          </div>
          {data && (
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300">
              {data.active_specialist_count}/{data.max_specialists} active · {data.remaining_slots} slot{data.remaining_slots === 1 ? '' : 's'} left
            </span>
          )}
        </div>

        {/* Controls */}
        <div className="space-y-3 border-b border-white/[.07] bg-white/[.02] px-6 py-3.5">
          <div className="grid gap-2.5 sm:grid-cols-[1fr_170px_150px]">
            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or expertise…"
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-violet-500"
            />
            <select
              value={department}
              onChange={e => setDepartment(e.target.value)}
              aria-label="Filter by department"
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
            >
              <option value="">All departments</option>
              {(data?.departments || []).map(dept => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
            <select
              value={availabilityFilter}
              onChange={e => setAvailabilityFilter(e.target.value as (typeof AVAILABILITY_OPTIONS)[number])}
              aria-label="Filter by availability"
              className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white outline-none focus:border-violet-500"
            >
              {AVAILABILITY_OPTIONS.map(opt => (
                <option key={opt} value={opt}>
                  {opt === 'ALL' ? 'All statuses' : opt}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            value={reason}
            onChange={e => setReason(e.target.value)}
            maxLength={240}
            placeholder="Optional reason for assistance (e.g. Custom SSO configuration question)…"
            className="w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-violet-500"
          />
        </div>

        {/* Feedback banners */}
        {(error || actionMsg) && (
          <div className="px-6 pt-3 space-y-2">
            {error && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-red-500/30 bg-red-500/15 px-3.5 py-2 text-sm text-red-200">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={load}
                  className="shrink-0 rounded-lg border border-red-400/30 px-2.5 py-1 text-xs font-medium hover:bg-red-500/20"
                >
                  Retry
                </button>
              </div>
            )}
            {actionMsg && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-3.5 py-2 text-sm text-emerald-200">
                {actionMsg}
              </div>
            )}
          </div>
        )}

        {/* Specialist directory & pending invites */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {pendingInvites.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Pending Invitations ({pendingInvites.length})
              </p>
              {pendingInvites.map(inv => (
                <div
                  key={inv.invitation_id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <p className="font-medium text-white">
                      {inv.teammate_name || 'Specialist'}{' '}
                      <span className="ml-1.5 rounded bg-violet-500/25 px-2 py-0.5 text-[11px] text-violet-200">
                        Ringing…
                      </span>
                    </p>
                    <p className="text-xs text-zinc-400">{inv.reason}</p>
                  </div>
                  <button
                    type="button"
                    disabled={cancellingId === inv.invitation_id}
                    onClick={() => handleCancel(inv.invitation_id, inv.teammate_name || 'specialist')}
                    className="rounded-lg border border-red-400/35 bg-red-500/15 px-3 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/25 disabled:opacity-50"
                  >
                    {cancellingId === inv.invitation_id ? 'Cancelling…' : 'Cancel invite'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {loading && !data && (
            <div className="py-10 text-center text-sm text-zinc-400">Loading available specialists…</div>
          )}

          {!loading && !error && filtered.length === 0 && (
            <div className="rounded-xl border border-white/[.08] bg-white/[.02] py-10 text-center text-sm text-zinc-400">
              No eligible support specialists match your current search or filter.
            </div>
          )}

          {filtered.length > 0 && (
            <ul className="space-y-2.5">
              {filtered.map(sp => {
                const enabled = sp.can_invite && sp.effective_availability === 'AVAILABLE';
                return (
                  <li
                    key={sp.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[.08] bg-white/[.03] p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 text-sm font-bold text-white">
                        {sp.initials}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-semibold text-white">{sp.full_name}</p>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${availabilityStyle(sp.effective_availability)}`}
                          >
                            {sp.effective_availability}
                          </span>
                          {sp.product_assigned && sp.product_name && (
                            <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-zinc-300">
                              Assigned · {sp.product_name}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-zinc-400">
                          {[sp.department, sp.designation, sp.expertise].filter(Boolean).join(' · ') || 'Support Specialist'}
                        </p>
                        {sp.unavailable_reason && (
                          <p className="mt-0.5 text-[11px] text-amber-300/90">{sp.unavailable_reason}</p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!enabled || invitingId === sp.id}
                      onClick={() => handleInvite(sp)}
                      className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                        enabled
                          ? 'bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-60'
                          : 'cursor-not-allowed border border-white/10 bg-white/5 text-zinc-500'
                      }`}
                    >
                      {invitingId === sp.id
                        ? 'Inviting…'
                        : sp.in_this_meeting
                          ? 'In meeting'
                          : sp.pending_in_this_meeting
                            ? 'Invited'
                            : 'Invite'}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-white/10 px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-white/10"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
