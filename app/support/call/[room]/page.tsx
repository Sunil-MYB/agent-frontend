'use client';

import { LiveKitRoom } from '@livekit/components-react';
import { DisconnectReason } from 'livekit-client';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSupportCall } from '@/components/SupportCallProvider';
import SupportMeetingView from '@/components/SupportMeetingView';
import { Logo } from '@/components/icons';
import { authToken, currentAccount, joinToken, supportRoomStatus } from '@/lib/api';

type StoredJoin = {
  room: string;
  token: string;
  url: string;
  session_id?: string;
  product_name?: string;
};

function isEndedStatus(status?: string) {
  return status === 'ENDED' || status === 'COMPLETED' || status === 'FAILED';
}

function SupportCallPage() {
  const { room } = useParams<{ room: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const { endedMeeting, clearEndedMeeting, setActiveRoom, showNotice } = useSupportCall();
  const [join, setJoin] = useState<StoredJoin | null>(null);
  const [error, setError] = useState('');

  const exitToDashboard = useCallback((notice?: string) => {
    sessionStorage.removeItem(`mm-support-call-${room}`);
    setActiveRoom('');
    clearEndedMeeting();
    if (notice) showNotice({ kind: 'warn', text: notice });
    router.push('/support/dashboard');
  }, [clearEndedMeeting, room, router, setActiveRoom, showNotice]);

  useEffect(() => {
    if (!authToken()) {
      router.replace('/support/login');
      return;
    }

    let cancelled = false;
    async function init() {
      try {
        const st = await supportRoomStatus(room);
        if (cancelled) return;
        if (isEndedStatus(st.status)) {
          sessionStorage.removeItem(`mm-support-call-${room}`);
          setError('This meeting has already ended.');
          return;
        }
        const raw = sessionStorage.getItem(`mm-support-call-${room}`);
        if (raw) {
          try {
            const parsed = JSON.parse(raw) as StoredJoin;
            if (!parsed.session_id) parsed.session_id = st.sessionId;
            if (!parsed.product_name && st.productName) parsed.product_name = st.productName;
            setJoin(parsed);
            setActiveRoom(room, st.sessionId);
            return;
          } catch {
            sessionStorage.removeItem(`mm-support-call-${room}`);
          }
        }
        const account = await currentAccount();
        if (cancelled) return;
        if (account.role !== 'SUPPORT_PERSON') throw new Error('Support access required');
        const name = search.get('name') || account.full_name || 'Support';
        const res = await joinToken(room, 'teammate', name);
        if (cancelled) return;
        setJoin({
          room: res.room,
          token: res.token,
          url: res.url,
          session_id: st.sessionId,
          product_name: st.productName || '',
        });
        setActiveRoom(room, st.sessionId);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not join call');
      }
    }

    init();
    return () => {
      cancelled = true;
      setActiveRoom('');
    };
  }, [room, router, search, setActiveRoom]);

  // Verify authoritative meeting status when network returns or window becomes visible.
  useEffect(() => {
    if (!join) return;
    const checkStatus = () => {
      supportRoomStatus(room)
        .then(st => {
          if (isEndedStatus(st.status)) {
            exitToDashboard('The customer ended the meeting.');
          }
        })
        .catch(() => undefined);
    };
    window.addEventListener('online', checkStatus);
    return () => window.removeEventListener('online', checkStatus);
  }, [exitToDashboard, join, room]);

  if (error) {
    return (
      <main className="flex h-screen flex-col items-center justify-center bg-[#07070d] px-6 text-center text-zinc-200">
        <p className="text-xl font-semibold">Could not connect to the meeting</p>
        <p className="mt-2 text-sm text-zinc-400">{error}</p>
        <button
          onClick={() => router.push('/support/dashboard')}
          className="mt-6 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white"
        >
          Back to dashboard
        </button>
      </main>
    );
  }

  if (!join) {
    return (
      <main className="flex h-screen flex-col items-center justify-center bg-[#07070d] px-6 text-zinc-200">
        <Logo className="h-14 w-14 text-xl" />
        <p className="mt-5 text-lg font-medium">Joining live meeting…</p>
        <p className="mt-1 text-sm text-zinc-500">Connecting microphone, camera, and shared screen</p>
      </main>
    );
  }

  const matchingEnded = endedMeeting && (endedMeeting.roomName === room || (join.session_id && endedMeeting.sessionId === join.session_id))
    ? endedMeeting
    : null;

  return (
    <LiveKitRoom
      serverUrl={join.url}
      token={join.token}
      connect
      audio
      video
      onDisconnected={reason => {
        if (reason === DisconnectReason.CLIENT_INITIATED) {
          exitToDashboard();
        } else if (reason === DisconnectReason.ROOM_DELETED) {
          exitToDashboard('The customer ended the meeting.');
        } else {
          supportRoomStatus(room)
            .then(st => {
              if (isEndedStatus(st.status)) exitToDashboard('The customer ended the meeting.');
            })
            .catch(() => undefined);
        }
      }}
      data-lk-theme="default"
      className="h-screen"
    >
      <SupportMeetingView
        sessionId={join.session_id}
        productName={join.product_name}
        endedMeeting={matchingEnded}
        onLeave={(endedByRemote?: boolean) => {
          exitToDashboard(endedByRemote ? 'The customer ended the meeting.' : undefined);
        }}
      />
    </LiveKitRoom>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<main className="grid h-screen place-items-center bg-[#07070d] text-zinc-400">Loading…</main>}>
      <SupportCallPage />
    </Suspense>
  );
}
