'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  cancelDemoByToken,
  validateDemoAccessToken,
  type BookingAccessValidation,
} from '@/lib/api';
import { ArrowLeft, ArrowRight, CheckCircle, Logo } from '@/components/icons';

export default function CancelDemoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState<BookingAccessValidation | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    validateDemoAccessToken(token)
      .then((res) => {
        if (!active) return;
        setBooking(res);
        if (res.status === 'CANCELLED') setCancelled(true);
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

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await cancelDemoByToken(token, reason);
      setCancelled(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel booking.');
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
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-xl flex-1 items-center px-4 py-6 sm:px-6">
        <div className="w-full rounded-3xl border border-white/[.08] bg-white/[.035] p-6 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-7">
          {loading ? (
            <p className="py-8 text-center text-sm text-zinc-400">Loading booking details...</p>
          ) : cancelled ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-emerald-400">
                <CheckCircle className="h-7 w-7" />
                <h1 className="text-2xl font-semibold text-white">Booking Cancelled</h1>
              </div>
              <p className="text-sm text-zinc-300">
                Your demo booking {booking?.booking_ref ? `(${booking.booking_ref}) ` : ''}has been cancelled, its
                access link has been invalidated, and a confirmation email has been sent.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/schedule"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white"
                >
                  Schedule Another Demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-medium text-zinc-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Home
                </Link>
              </div>
            </div>
          ) : !booking || !booking.can_cancel ? (
            <div className="space-y-4">
              <h1 className="text-xl font-semibold text-white">Booking Cannot Be Cancelled</h1>
              <p className="text-sm text-zinc-300">
                {error || booking?.message || 'This booking link is no longer valid for cancellation.'}
              </p>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-medium text-zinc-200"
              >
                Return Home
              </Link>
            </div>
          ) : (
            <form onSubmit={handleConfirmCancel} className="space-y-4">
              <h1 className="text-2xl font-semibold text-white">Cancel Scheduled Demo?</h1>
              <p className="text-sm text-zinc-300">
                Booking <strong className="text-white">{booking.booking_ref}</strong> for{' '}
                <strong className="text-white">{booking.product_name}</strong>. Cancelling immediately invalidates
                your demo access link and releases this time slot.
              </p>

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm text-rose-200">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-300">Reason (Optional)</label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Optional reason for cancelling..."
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-violet-500/70 focus:ring-4 focus:ring-violet-500/15"
                />
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                >
                  {submitting ? 'Cancelling…' : 'Confirm Cancellation'}
                </button>
                <Link
                  href={`/demo/join/${encodeURIComponent(token)}`}
                  className="rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/[.08]"
                >
                  Keep Booking
                </Link>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
