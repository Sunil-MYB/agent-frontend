'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  rescheduleDemoByToken,
  schedulingDates,
  schedulingSlots,
  validateDemoAccessToken,
  type BookingAccessValidation,
  type CreatedBookingResponse,
  type SchedulingDateItem,
  type SchedulingSlotItem,
} from '@/lib/api';
import { ArrowLeft, ArrowRight, Calendar, CheckCircle, Logo } from '@/components/icons';

const fieldCls =
  'w-full rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-sm text-white outline-none transition focus:border-violet-500/70 focus:bg-black/45 focus:ring-4 focus:ring-violet-500/15';

export default function RescheduleDemoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);

  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState<BookingAccessValidation | null>(null);
  const [timezone, setTimezone] = useState('UTC');
  const [dates, setDates] = useState<SchedulingDateItem[]>([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [slots, setSlots] = useState<SchedulingSlotItem[]>([]);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [updated, setUpdated] = useState<CreatedBookingResponse | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    validateDemoAccessToken(token)
      .then((res) => {
        if (!active) return;
        setBooking(res);
        setTimezone(res.customer_timezone || 'UTC');
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Invalid booking link.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!booking || !booking.can_reschedule) return;
    schedulingDates(timezone)
      .then((res) => {
        setDates(res.dates);
        const firstOpen = res.dates.find((d) => d.available)?.date || '';
        setSelectedDate((prev) => (prev && res.dates.some((d) => d.date === prev && d.available) ? prev : firstOpen));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load available dates.'));
  }, [booking, timezone]);

  useEffect(() => {
    if (!selectedDate) {
      setSlots([]);
      setSelectedSlot('');
      return;
    }
    schedulingSlots(selectedDate, timezone)
      .then((res) => {
        setSlots(res.slots);
        setSelectedSlot(res.slots[0]?.start_at || '');
      })
      .catch(() => {
        setSlots([]);
        setSelectedSlot('');
      });
  }, [selectedDate, timezone]);

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) return;
    setSubmitting(true);
    setError('');
    try {
      const res = await rescheduleDemoByToken(token, {
        new_start_at: selectedSlot,
        new_timezone: timezone,
      });
      setUpdated(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reschedule this demo.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#07070d] text-zinc-100">
      <div className="pointer-events-none absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-violet-600/25 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-48 right-0 h-[520px] w-[620px] rounded-full bg-indigo-600/20 blur-[130px]" />

      <header className="relative z-20 border-b border-white/[.08] bg-[#07070d]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 text-sm font-semibold text-white">
            <Logo className="h-8 w-8 text-base" />
            <span className="text-base font-semibold tracking-tight">MetaMate</span>
          </Link>
          <Link
            href={`/demo/join/${encodeURIComponent(token)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[.08]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Booking
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-6 sm:px-6">
        <div className="w-full rounded-3xl border border-white/[.08] bg-white/[.035] p-6 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-7">
          {loading ? (
            <p className="py-8 text-center text-sm text-zinc-400">Loading your booking details...</p>
          ) : updated ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-emerald-400">
                <CheckCircle className="h-7 w-7" />
                <h1 className="text-2xl font-semibold text-white">Demo Rescheduled</h1>
              </div>
              <p className="text-sm text-zinc-300">
                Your previous access link has been deactivated and an updated confirmation email with your new access
                link has been sent for <strong className="text-white">{updated.booking_ref}</strong>.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href={updated.join_path}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40"
                >
                  Open Updated Join Link
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/[.08]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Home
                </Link>
              </div>
            </div>
          ) : !booking || !booking.can_reschedule ? (
            <div className="space-y-4">
              <h1 className="text-xl font-semibold text-white">Cannot Reschedule Booking</h1>
              <p className="text-sm text-zinc-300">
                {error || booking?.message || 'This booking link is no longer eligible for rescheduling.'}
              </p>
              <Link
                href="/schedule"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white"
              >
                Schedule New Demo
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleReschedule} className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
                <Calendar className="h-4 w-4" />
                <span>Reschedule · {booking.booking_ref}</span>
              </div>
              <h1 className="text-2xl font-semibold text-white">Pick a New Date & Time</h1>
              <p className="text-sm text-zinc-300">
                Rescheduling demo for <strong className="text-white">{booking.product_name}</strong>.
              </p>

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-300">New Date ({timezone})</label>
                <select
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className={`${fieldCls} mt-1.5`}
                >
                  {dates.map((d) => (
                    <option key={d.date} value={d.date} disabled={!d.available} className="bg-[#0e0e18] text-zinc-100">
                      {d.date} {d.available ? `(${d.slot_count} slots)` : '(Unavailable)'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300">Available Time Slots</label>
                {slots.length === 0 ? (
                  <p className="mt-2 text-sm text-zinc-400">No open slots on this date.</p>
                ) : (
                  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {slots.map((slot) => (
                      <button
                        key={slot.start_at}
                        type="button"
                        onClick={() => setSelectedSlot(slot.start_at)}
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                          selectedSlot === slot.start_at
                            ? 'border-violet-400/70 bg-gradient-to-r from-violet-600 to-indigo-600 text-white'
                            : 'border-white/10 bg-black/35 text-zinc-200 hover:border-violet-400/40'
                        }`}
                      >
                        <div>{slot.local_start}</div>
                        <div className="text-[11px] opacity-80">{slot.duration_minutes}m</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedSlot}
                className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 hover:brightness-110 disabled:opacity-50"
              >
                {submitting ? 'Updating Schedule…' : 'Confirm New Time'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
