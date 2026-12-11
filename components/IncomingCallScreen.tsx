'use client';

import { useEffect, useState } from 'react';
import { Logo, Monitor, Phone, PhoneOff, Spark, UserIcon, VolumeOff, VolumeOn } from './icons';
import type { IncomingCallPayload } from '@/lib/api';

type Props = {
  call: IncomingCallPayload;
  connecting: boolean;
  declining: boolean;
  ringMuted: boolean;
  audioBlocked: boolean;
  error: string;
  onAccept: () => void;
  onDecline: () => void;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
};

function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function IncomingCallScreen({
  call,
  connecting,
  declining,
  ringMuted,
  audioBlocked,
  error,
  onAccept,
  onDecline,
  onToggleMute,
  onUnlockAudio,
}: Props) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);

  const receivedMs = call.received_at ? new Date(call.received_at).getTime() : nowMs;
  const expiresMs = call.expires_at
    ? new Date(call.expires_at).getTime()
    : receivedMs + (call.timeout_seconds || 60) * 1000;
  const elapsedSec = Math.max(0, Math.floor((nowMs - receivedMs) / 1000));
  const remainingSec = Math.max(0, Math.ceil((expiresMs - nowMs) / 1000));
  const totalSec = Math.max(1, call.timeout_seconds || 60);
  const progressPct = Math.min(100, Math.max(0, (remainingSec / totalSec) * 100));

  const receivedLabel = call.received_at
    ? new Date(call.received_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : 'Just now';

  const isSpecialistInvite = call.invitation_kind === 'SPECIALIST_INVITE';
  const statusText = connecting
    ? 'Connecting to live meeting…'
    : declining
      ? 'Declining invitation…'
      : ringMuted
        ? 'Incoming call · Ringtone muted'
        : isSpecialistInvite
          ? 'Specialist escalation invite · Ringing…'
          : 'Incoming live handoff call · Ringing…';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Incoming MetaMate Call"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#07070f]/95 p-4 backdrop-blur-xl"
    >
      {/* Ambient pulsing glow */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/3 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-600/20 blur-[120px]" />
        <div className="absolute bottom-10 right-1/4 h-[320px] w-[320px] rounded-full bg-emerald-500/15 blur-[120px]" />
      </div>

      <div className="relative w-full max-w-xl rounded-3xl border border-white/15 bg-[#121220]/95 p-6 shadow-2xl shadow-black/80 sm:p-8">
        {/* Top bar: status + mute ringtone */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-200">
            <span className={`h-2 w-2 rounded-full ${connecting ? 'bg-violet-400' : 'bg-emerald-400 animate-ping'}`} />
            {statusText}
          </div>
          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/10"
          >
            {ringMuted ? <VolumeOff className="h-4 w-4 text-amber-300" /> : <VolumeOn className="h-4 w-4 text-emerald-300" />}
            {ringMuted ? 'Unmute ringtone' : 'Mute ringtone'}
          </button>
        </div>

        {/* Caller visual */}
        <div className="mt-7 flex flex-col items-center text-center">
          <div className="relative">
            {!connecting && !declining && (
              <>
                <span className="absolute -inset-3 animate-ping rounded-3xl border border-violet-400/35" />
                <span className="absolute -inset-6 animate-pulse rounded-full border border-emerald-400/20" />
              </>
            )}
            <Logo className="relative h-20 w-20 text-3xl" />
          </div>

          <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-violet-300">
            {isSpecialistInvite ? 'Specialist Assistance Invite' : 'Incoming Call'}
          </p>
          <h2 className="mt-1 text-3xl font-bold tracking-tight text-white">
            {isSpecialistInvite && call.invited_by_name
              ? `Invited by ${call.invited_by_name}`
              : call.caller_identity || 'MetaMate AI'}
          </h2>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/30 bg-violet-500/15 px-3 py-1 text-violet-100">
              <Monitor className="h-3.5 w-3.5" />
              {call.product_name || 'MetaMate Product'}
            </span>
            {call.customer_name && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-zinc-200">
                <UserIcon className="h-3.5 w-3.5 text-zinc-400" />
                Customer: {call.customer_name}
              </span>
            )}
            {isSpecialistInvite && call.invited_by_name && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-emerald-100">
                Invited by: {call.invited_by_name}
              </span>
            )}
          </div>
        </div>

        {/* Question / reason card */}
        <div className="mt-6 rounded-2xl border border-white/10 bg-black/35 p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-300">
              <Spark className="h-3.5 w-3.5 text-violet-300" />
              Assistance Requested
            </span>
            <span>
              Received {receivedLabel} · {fmtDuration(elapsedSec)} ({remainingSec}s left)
            </span>
          </div>
          <p className="mt-2 text-base font-medium leading-relaxed text-white">
            {call.question || call.reason || 'Customer requested human assistance during the live demo.'}
          </p>
          {call.reason && call.question && call.reason !== call.question && (
            <p className="mt-1 text-xs text-zinc-400">Trigger: {call.reason}</p>
          )}
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-violet-400 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {audioBlocked && !ringMuted && (
          <button
            type="button"
            onClick={onUnlockAudio}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/15 px-4 py-2.5 text-sm font-medium text-amber-200 hover:bg-amber-500/25"
          >
            <VolumeOn className="h-4 w-4" />
            Browser paused ringtone audio — click here to enable sound
          </button>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/15 px-4 py-2.5 text-sm text-red-200">
            {error}
          </div>
        )}

        {/* Prominent Teams-style Accept / Decline buttons */}
        <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={connecting || declining}
            onClick={onDecline}
            className="flex items-center justify-center gap-2.5 rounded-2xl bg-red-600 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-red-950/50 transition hover:bg-red-500 disabled:opacity-60"
          >
            <PhoneOff className="h-5 w-5" />
            {declining ? 'Declining…' : 'DECLINE CALL'}
          </button>
          <button
            type="button"
            disabled={connecting || declining}
            onClick={onAccept}
            className="flex items-center justify-center gap-2.5 rounded-2xl bg-emerald-600 px-6 py-4 text-base font-semibold text-white shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-500 disabled:opacity-60"
          >
            <Phone className="h-5 w-5" />
            {connecting ? 'Connecting…' : 'ACCEPT CALL'}
          </button>
        </div>
      </div>
    </div>
  );
}
