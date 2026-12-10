'use client';

import { LiveKitRoom } from '@livekit/components-react';
import { DisconnectReason } from 'livekit-client';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import SupportMeetingView from '@/components/SupportMeetingView';
import { Logo } from '@/components/icons';
import { authToken, currentAccount, joinToken } from '@/lib/api';

type StoredJoin = {
  room: string;
  token: string;
  url: string;
  product_name?: string;
};

function SupportCallPage() {
  const { room } = useParams<{ room: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const [join, setJoin] = useState<StoredJoin | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const raw = sessionStorage.getItem(`mm-support-call-${room}`);
    if (raw) {
      try {
        setJoin(JSON.parse(raw));
        return;
      } catch {
        sessionStorage.removeItem(`mm-support-call-${room}`);
      }
    }
    if (!authToken()) {
      router.replace('/support/login');
      return;
    }
    currentAccount()
      .then(async account => {
        if (account.role !== 'SUPPORT_PERSON') throw new Error('Support access required');
        const name = search.get('name') || account.full_name || 'Support';
        const res = await joinToken(room, 'teammate', name);
        setJoin({ room: res.room, token: res.token, url: res.url });
      })
      .catch(err => setError(err instanceof Error ? err.message : 'Could not join call'));
  }, [room, router, search]);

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

  return (
    <LiveKitRoom
      serverUrl={join.url}
      token={join.token}
      connect
      audio
      video
      onDisconnected={reason => {
        if (reason === DisconnectReason.CLIENT_INITIATED) {
          sessionStorage.removeItem(`mm-support-call-${room}`);
          router.push('/support/dashboard');
        }
      }}
      data-lk-theme="default"
      className="h-screen"
    >
      <SupportMeetingView
        productName={join.product_name}
        onLeave={() => {
          sessionStorage.removeItem(`mm-support-call-${room}`);
          router.push('/support/dashboard');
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
