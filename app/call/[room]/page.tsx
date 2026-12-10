'use client';

import { LiveKitRoom } from '@livekit/components-react';
import { DisconnectReason } from 'livekit-client';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { CallView } from '@/components/CallView';
import { type Join, joinToken } from '@/lib/api';

function isReconnectNoise(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return message.includes('Failed to fetch') || message.includes('leave request while trying to (re)connect');
}

function CallPage() {
  const { room } = useParams<{ room: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const role = search.get('role') === 'teammate' ? 'teammate' : 'prospect';
  const [join, setJoin] = useState<Join | null>(null);
  const [error, setError] = useState('');
  const [left, setLeft] = useState(false);

  useEffect(() => {
    const original = console.error;
    console.error = (...args: unknown[]) => {
      if (args.some(isReconnectNoise)) return;
      original(...args);
    };
    return () => {
      console.error = original;
    };
  }, []);

  useEffect(() => {
    const saved = role === 'prospect' ? sessionStorage.getItem(`mm-join-${room}`) : null;
    if (saved) {
      setJoin(JSON.parse(saved));
      return;
    }
    let name = search.get('name') || '';
    if (!name) name = window.prompt('Your name') || (role === 'teammate' ? 'Teammate' : 'Guest');
    joinToken(room, role, name).then(setJoin).catch(e => setError(String(e.message || e)));
  }, [room, role, search]);

  if (error) return <Centered>Could not join: {error}</Centered>;
  if (left)
    return (
      <Centered>
        <p className="text-2xl font-semibold">Thanks for joining!</p>
        <button onClick={() => router.push('/')} className="mt-6 rounded-lg bg-violet-600 px-5 py-2">
          Back to start
        </button>
      </Centered>
    );
  if (!join) return <Centered>Connecting to your demo…</Centered>;

  return (
    <LiveKitRoom
      serverUrl={join.url}
      token={join.token}
      connect
      audio
      video={role === 'teammate'}
      onError={error => {
        if (!isReconnectNoise(error)) setError(error.message);
      }}
      onDisconnected={reason => {
        if (reason === DisconnectReason.CLIENT_INITIATED) setLeft(true);
      }}
      data-lk-theme="default"
      className="h-screen"
    >
      <CallView role={role} />
    </LiveKitRoom>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="h-screen flex flex-col items-center justify-center text-zinc-300">{children}</div>;
}

export default function Page() {
  return (
    <Suspense fallback={<Centered>Loading…</Centered>}>
      <CallPage />
    </Suspense>
  );
}
