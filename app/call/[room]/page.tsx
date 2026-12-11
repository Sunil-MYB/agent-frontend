'use client';

import { LiveKitRoom } from '@livekit/components-react';
import { DisconnectReason } from 'livekit-client';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { CallView } from '@/components/CallView';
import PostCallFeedback from '@/components/PostCallFeedback';
import { ArrowLeft, Logo } from '@/components/icons';
import { type Join, joinToken, sessionStatus } from '@/lib/api';
import { isIntentionalStreamClosure } from '@/lib/useSafeTranscriptions';

type PostCallInfo = {
  session_id: string;
  guest_token: string;
  product_name?: string | null;
};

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
  const [postCall, setPostCall] = useState<PostCallInfo | null>(null);
  const [preparingProduct, setPreparingProduct] = useState('');
  const [error, setError] = useState('');
  const [connectionLost, setConnectionLost] = useState(false);
  const [left, setLeft] = useState(false);
  const [reconnectTick, setReconnectTick] = useState(0);
  const intentionalEndRef = useRef(false);
  const endedOnceRef = useRef(false);

  const finalizeEnded = useCallback(() => {
    if (endedOnceRef.current) return;
    endedOnceRef.current = true;
    intentionalEndRef.current = true;
    if (role === 'prospect') sessionStorage.removeItem(`mm-join-${room}`);
    setConnectionLost(false);
    setLeft(true);
  }, [role, room]);

  const verifyMeetingEnded = useCallback(async (): Promise<boolean> => {
    if (intentionalEndRef.current) return true;
    if (!join?.session_id || !join?.guest_token) return false;
    try {
      const st = await sessionStatus(join.session_id, join.guest_token);
      return st.status === 'ENDED' || st.status === 'COMPLETED' || st.status === 'FAILED';
    } catch {
      return false;
    }
  }, [join]);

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
    const savedPost = role === 'prospect' ? sessionStorage.getItem(`mm-postcall-${room}`) : null;
    if (savedPost) {
      try {
        setPostCall(JSON.parse(savedPost) as PostCallInfo);
      } catch {
        sessionStorage.removeItem(`mm-postcall-${room}`);
      }
    }
    if (saved) {
      const parsed = JSON.parse(saved) as Join;
      if (parsed.product_name) setPreparingProduct(parsed.product_name);
      if (parsed.session_id && parsed.guest_token) {
        const info: PostCallInfo = {
          session_id: parsed.session_id,
          guest_token: parsed.guest_token,
          product_name: parsed.product_name,
        };
        sessionStorage.setItem(`mm-postcall-${room}`, JSON.stringify(info));
        setPostCall(info);
        sessionStatus(parsed.session_id, parsed.guest_token)
          .then(st => {
            if (st.status === 'ENDED' || st.status === 'COMPLETED' || st.status === 'FAILED') {
              sessionStorage.removeItem(`mm-join-${room}`);
              setLeft(true);
              return;
            }
            setJoin(parsed);
          })
          .catch(() => setJoin(parsed));
      } else {
        setJoin(parsed);
      }
      return;
    }
    if (savedPost) {
      try {
        const info = JSON.parse(savedPost) as PostCallInfo;
        sessionStatus(info.session_id, info.guest_token)
          .then(st => {
            if (st.status === 'ENDED' || st.status === 'COMPLETED' || st.status === 'FAILED') {
              setLeft(true);
            }
          })
          .catch(() => undefined);
        return;
      } catch {
        // fallback below
      }
    }
    let name = search.get('name') || '';
    if (!name) name = window.prompt('Your name') || (role === 'teammate' ? 'Teammate' : 'Guest');
    joinToken(room, role, name).then(setJoin).catch(e => setError(String(e.message || e)));
  }, [room, role, search, reconnectTick]);

  if (error || connectionLost)
    return (
      <Screen>
        <p className="text-xl font-semibold text-white">
          {connectionLost ? 'Connection to the call was interrupted' : 'Could not join the call'}
        </p>
        <p className="mt-2 max-w-md text-center text-sm text-zinc-400">
          {connectionLost
            ? 'Your demo session may still be active. You can reconnect now or return home.'
            : error}
        </p>
        <div className="mt-6 flex gap-3">
          {connectionLost && (
            <button
              onClick={() => {
                setConnectionLost(false);
                setError('');
                setJoin(null);
                setReconnectTick(t => t + 1);
              }}
              className="rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-violet-500"
            >
              Reconnect
            </button>
          )}
          <button onClick={() => router.push('/')} className="rounded-xl bg-white/10 px-5 py-2.5 text-sm font-medium hover:bg-white/15">
            Back to start
          </button>
        </div>
      </Screen>
    );

  if (left) {
    if (role === 'prospect' && postCall?.session_id && postCall?.guest_token) {
      return (
        <Screen>
          <PostCallFeedback
            sessionId={postCall.session_id}
            guestToken={postCall.guest_token}
            productName={postCall.product_name}
            onRestartDemo={() => router.push('/explore-products')}
          />
        </Screen>
      );
    }
    return (
      <Screen>
        <div className="grid h-16 w-16 place-items-center rounded-full bg-emerald-500/15 text-3xl">👋</div>
        <p className="mt-5 text-2xl font-semibold text-white">Thanks for joining!</p>
        <p className="mt-2 max-w-sm text-center text-sm text-zinc-400">
          {role === 'teammate'
            ? 'You have left the demo call.'
            : 'Hope the demo helped. Anyone from our team that you asked for will follow up with you.'}
        </p>
        {role === 'prospect' && (
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => router.push('/')}
              className="group inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-5 py-3 text-sm font-medium text-zinc-200 transition hover:bg-white/[.09]"
            >
              <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" />
              Back to Home
            </button>
            <button
              onClick={() => router.push('/explore-products')}
              className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 hover:brightness-110"
            >
              Start another demo
            </button>
          </div>
        )}
      </Screen>
    );
  }

  if (!join)
    return (
      <Screen>
        <div className="relative">
          <Logo className="h-14 w-14 text-xl" />
          <span className="absolute -inset-2 animate-ping rounded-2xl border border-violet-400/40" />
        </div>
        <p className="mt-6 text-lg font-medium text-white">
          {preparingProduct ? `Connecting to ${preparingProduct} demo…` : 'Connecting to your demo…'}
        </p>
        <p className="mt-1 text-sm text-zinc-500">
          {preparingProduct ? `MetaMate is getting ${preparingProduct} ready` : 'MetaMate is getting the product ready'}
        </p>
      </Screen>
    );

  return (
    <LiveKitRoom
      serverUrl={join.url}
      token={join.token}
      connect
      audio
      video={role === 'teammate'}
      onError={error => {
        if (
          isReconnectNoise(error) ||
          isIntentionalStreamClosure(error, { intentionalEnd: intentionalEndRef.current })
        ) {
          return;
        }
        verifyMeetingEnded()
          .then(ended => {
            if (ended) finalizeEnded();
            else setError(error.message);
          })
          .catch(() => setError(error.message));
      }}
      onDisconnected={reason => {
        if (
          intentionalEndRef.current ||
          reason === DisconnectReason.CLIENT_INITIATED ||
          reason === DisconnectReason.ROOM_DELETED
        ) {
          finalizeEnded();
          return;
        }
        verifyMeetingEnded()
          .then(ended => {
            if (ended) finalizeEnded();
            else setConnectionLost(true);
          })
          .catch(() => setConnectionLost(true));
      }}
      data-lk-theme="default"
      className="h-screen"
    >
      <CallView
        role={role}
        sessionId={join.session_id || undefined}
        guestToken={join.guest_token || undefined}
        intentionalEndRef={intentionalEndRef}
        verifyMeetingEnded={verifyMeetingEnded}
        onMeetingEnded={finalizeEnded}
      />
    </LiveKitRoom>
  );
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-[#07070d] px-6 py-6">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-[480px] w-[680px] -translate-x-1/2 rounded-full bg-violet-600/20 blur-[120px]" />
      <div className="relative flex w-full flex-col items-center">{children}</div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Screen><p className="text-zinc-400">Loading…</p></Screen>}>
      <CallPage />
    </Suspense>
  );
}
