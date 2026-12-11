'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  activateScheduledDemo,
  validateDemoAccessToken,
  type BookingAccessValidation,
} from '@/lib/api';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle,
  Logo,
  Monitor,
  Shield,
} from '@/components/icons';

function formatLocalDateTime(iso: string, tz: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toUTCString();
  }
}

function formatCountdown(totalSecs: number): string {
  const s = Math.max(0, totalSecs);
  const days = Math.floor(s / 86400);
  const hrs = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (days > 0) return `${days}d ${hrs}h ${mins}m ${rem}s`;
  if (hrs > 0) return `${hrs}h ${mins}m ${rem}s`;
  return `${mins}m ${rem}s`;
}

export default function JoinScheduledDemoPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [info, setInfo] = useState<BookingAccessValidation | null>(null);
  const [error, setError] = useState('');
  const [activating, setActivating] = useState(false);
  const [serviceUnavailable, setServiceUnavailable] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const fetchStatus = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await validateDemoAccessToken(token);
      setInfo(res);
      setSecondsLeft(res.seconds_until_join_window || 0);
      setServiceUnavailable(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify your demo access link.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, [token]);

  useEffect(() => {
    if (!info || info.join_state !== 'TOO_EARLY') return;
    if (secondsLeft <= 0) {
      fetchStatus();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [info?.join_state, secondsLeft]);

  const handleJoinDemo = async () => {
    setActivating(true);
    setError('');
    setServiceUnavailable(false);
    try {
      const joined = await activateScheduledDemo(token);
      sessionStorage.setItem(
        'mm-prospect',
        JSON.stringify({
          name: info?.customer_name || 'Guest',
          company: info?.company_name || '',
          product_name: joined.product_name,
        }),
      );
      sessionStorage.setItem(`mm-join-${joined.room}`, JSON.stringify(joined));
      router.push(`/call/${joined.room}`);
    } catch (err) {
      const status = (err as Error & { status?: number }).status;
      if (status === 503) setServiceUnavailable(true);
      setError(err instanceof Error ? err.message : 'Unable to start your scheduled demo.');
    } finally {
      setActivating(false);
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
          <div className="flex items-center gap-2">
            <Link
              href="/schedule"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[.08]"
            >
              <Calendar className="h-3.5 w-3.5 text-violet-300" />
              Schedule Another Demo
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-1.5 text-xs font-medium text-white shadow-md shadow-violet-900/30 hover:brightness-110"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-6 sm:px-6">
        <div className="w-full rounded-3xl border border-white/[.08] bg-white/[.035] p-6 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-7">
          {loading ? (
            <div className="py-10 text-center text-sm text-zinc-400">
              Verifying your secure demo access link...
            </div>
          ) : !info ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2.5 text-rose-300">
                <Shield className="h-6 w-6" />
                <h1 className="text-xl font-semibold text-white">Invalid or Unavailable Demo Link</h1>
              </div>
              <p className="text-sm text-zinc-300">
                {error || 'We could not validate this booking link. It may have been replaced after rescheduling.'}
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/schedule"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white"
                >
                  Book a New Demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-medium text-zinc-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Return Home
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                  Scheduled Demo Access · Ref {info.booking_ref}
                </p>
                <h1 className="mt-1 text-2xl font-semibold text-white">Welcome, {info.customer_name}</h1>
                <p className="mt-1 text-sm text-zinc-300">{info.message}</p>
              </div>

              <div className="grid gap-3 rounded-2xl border border-white/10 bg-black/35 p-4 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-zinc-400">Product</span>
                  <p className="font-medium text-white">{info.product_name}</p>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-zinc-400">Scheduled Date & Time</span>
                  <p className="font-medium text-white">
                    {formatLocalDateTime(info.scheduled_start_at, info.customer_timezone)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-zinc-400">Time Zone</span>
                  <p className="font-medium text-white">{info.customer_timezone}</p>
                </div>
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-zinc-400">Duration</span>
                  <p className="font-medium text-white">{info.duration_minutes} minutes</p>
                </div>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                  {error}
                  {serviceUnavailable && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleJoinDemo}
                        className="rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-1.5 text-xs font-medium text-white"
                      >
                        Retry Joining
                      </button>
                      <Link
                        href={`/demo/reschedule/${encodeURIComponent(token)}`}
                        className="rounded-lg border border-white/10 bg-white/[.04] px-3 py-1.5 text-xs font-medium text-zinc-200"
                      >
                        Reschedule Slot
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {info.join_state === 'TOO_EARLY' && (
                <div className="rounded-2xl border border-violet-400/25 bg-violet-500/10 p-5 text-center">
                  <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                    Waiting Room · Opening Soon
                  </p>
                  <p className="mt-2 text-3xl font-semibold tabular-nums text-white">
                    {formatCountdown(secondsLeft)}
                  </p>
                  <p className="mt-2 text-xs text-zinc-300">
                    Your live AI room opens {info.early_join_minutes} minutes before the scheduled start time. This
                    page updates automatically when you can enter.
                  </p>
                </div>
              )}

              {(info.join_state === 'READY' || info.join_state === 'IN_PROGRESS') && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={activating}
                    onClick={handleJoinDemo}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 hover:brightness-110 disabled:opacity-50"
                  >
                    <Monitor className="h-4 w-4" />
                    {activating ? 'Launching Your AI Demo Room…' : 'Join Demo Now'}
                  </button>
                  <p className="text-center text-xs text-zinc-400">
                    Clicking Join Demo starts your live AI product guide, Playwright walkthrough, and voice room.
                  </p>
                </div>
              )}

              {info.join_state === 'CANCELLED' && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
                  This booking has been cancelled and its room link is inactive. You can schedule a new time below.
                </div>
              )}

              {info.join_state === 'EXPIRED' && (
                <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-sm text-amber-200">
                  The scheduled time window has passed. Pick a new time slot using the reschedule button below.
                </div>
              )}

              {info.join_state === 'COMPLETED' && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                  <CheckCircle className="h-5 w-5 shrink-0" />
                  <span>Thank you for attending this MetaMate demo session.</span>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.08] pt-4 text-sm">
                <div className="flex flex-wrap gap-3">
                  {info.can_reschedule && (
                    <Link
                      href={`/demo/reschedule/${encodeURIComponent(token)}`}
                      className="rounded-xl border border-white/10 bg-white/[.04] px-4 py-2 font-medium text-zinc-200 hover:bg-white/[.08]"
                    >
                      Reschedule Demo
                    </Link>
                  )}
                  {info.can_cancel && (
                    <Link
                      href={`/demo/cancel/${encodeURIComponent(token)}`}
                      className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 font-medium text-rose-200 hover:bg-rose-500/20"
                    >
                      Cancel Booking
                    </Link>
                  )}
                  {(info.join_state === 'CANCELLED' || info.join_state === 'COMPLETED') && (
                    <Link
                      href="/schedule"
                      className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-2 font-semibold text-white"
                    >
                      Schedule New Demo
                    </Link>
                  )}
                </div>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2 font-medium text-zinc-200 hover:bg-white/[.08]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Home
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
