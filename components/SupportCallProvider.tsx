'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import IncomingCallScreen from './IncomingCallScreen';
import {
  acceptHandoff,
  activeSupportCall,
  authToken,
  BACKEND,
  declineHandoff,
  type IncomingCallPayload,
  type MeetingStatus,
  supportCallDetail,
} from '@/lib/api';
import { pushSupported, requestAndRegisterPush, syncExistingPushSubscription } from '@/lib/push';
import { ringtone } from '@/lib/ringtone';

type CallContextValue = {
  connected: boolean;
  ringtoneEnabled: boolean;
  toggleRingtoneSetting: () => void;
  pushState: 'default' | 'granted' | 'denied' | 'unsupported';
  enablePushAndAudio: () => Promise<void>;
  banner: { kind: 'info' | 'warn'; text: string } | null;
  dismissBanner: () => void;
  showNotice: (notice: { kind: 'info' | 'warn'; text: string }) => void;
  endedMeeting: MeetingStatus | null;
  clearEndedMeeting: () => void;
  setActiveRoom: (roomName: string, sessionId?: string) => void;
};

const SupportCallContext = createContext<CallContextValue>({
  connected: false,
  ringtoneEnabled: true,
  toggleRingtoneSetting: () => undefined,
  pushState: 'default',
  enablePushAndAudio: async () => undefined,
  banner: null,
  dismissBanner: () => undefined,
  showNotice: () => undefined,
  endedMeeting: null,
  clearEndedMeeting: () => undefined,
  setActiveRoom: () => undefined,
});

export function useSupportCall() {
  return useContext(SupportCallContext);
}

export default function SupportCallProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const search = useSearchParams();
  const socketRef = useRef<Socket | null>(null);
  const activeCallRef = useRef<IncomingCallPayload | null>(null);
  const navigatedRoomRef = useRef<string>('');
  const activeRoomRef = useRef<{ roomName: string; sessionId?: string } | null>(null);
  const lastEndedKeyRef = useRef<string>('');

  const [connected, setConnected] = useState(false);
  const [activeCall, setActiveCallState] = useState<IncomingCallPayload | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [callError, setCallError] = useState('');
  const [ringMuted, setRingMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [ringtoneEnabled, setRingtoneEnabled] = useState(true);
  const [pushState, setPushState] = useState<'default' | 'granted' | 'denied' | 'unsupported'>('default');
  const [banner, setBanner] = useState<{ kind: 'info' | 'warn'; text: string } | null>(null);
  const [endedMeeting, setEndedMeeting] = useState<MeetingStatus | null>(null);

  const setIncomingCall = useCallback((next: IncomingCallPayload | null) => {
    activeCallRef.current = next;
    setActiveCallState(next);
  }, []);

  const showNotice = useCallback((notice: { kind: 'info' | 'warn'; text: string }) => {
    setBanner(notice);
  }, []);

  const clearEndedMeeting = useCallback(() => {
    setEndedMeeting(null);
  }, []);

  const showIncoming = useCallback((payload: IncomingCallPayload) => {
    if (!payload || payload.status !== 'PENDING' || !payload.invitation_id) return;
    // Deduplicate: do not recreate overlay or restart ringtone for the same invitation.
    if (activeCallRef.current?.invitation_id === payload.invitation_id) {
      setIncomingCall(payload);
      return;
    }
    setConnecting(false);
    setDeclining(false);
    setCallError('');
    setIncomingCall(payload);
    ringtone.start().catch(() => undefined);
  }, [setIncomingCall]);

  const clearIncoming = useCallback((notice?: { kind: 'info' | 'warn'; text: string }) => {
    ringtone.stop();
    setIncomingCall(null);
    setConnecting(false);
    setDeclining(false);
    setCallError('');
    if (notice) setBanner(notice);
  }, [setIncomingCall]);

  const enterMeeting = useCallback((data: {
    room_name: string;
    token: string;
    livekit_url: string;
    session_id?: string;
    product_name?: string;
  }) => {
    if (!data.room_name || !data.token || navigatedRoomRef.current === data.room_name) return;
    navigatedRoomRef.current = data.room_name;
    ringtone.stop();
    const product = data.product_name || activeCallRef.current?.product_name || '';
    const sessionId = data.session_id || activeCallRef.current?.session_id || '';
    sessionStorage.setItem(
      `mm-support-call-${data.room_name}`,
      JSON.stringify({
        room: data.room_name,
        token: data.token,
        url: data.livekit_url,
        session_id: sessionId,
        product_name: product,
      }),
    );
    lastEndedKeyRef.current = '';
    setEndedMeeting(null);
    setIncomingCall(null);
    setConnecting(false);
    router.push(`/support/call/${data.room_name}`);
  }, [router, setIncomingCall]);

  const handleMeetingEndedEvent = useCallback((payload: MeetingStatus) => {
    const key = payload.sessionId || payload.roomName;
    if (!key || lastEndedKeyRef.current === key) return;
    lastEndedKeyRef.current = key;

    if (payload.roomName) {
      sessionStorage.removeItem(`mm-support-call-${payload.roomName}`);
      if (navigatedRoomRef.current === payload.roomName) navigatedRoomRef.current = '';
    }
    const current = activeCallRef.current;
    if (current && (!payload.roomName || current.room_name === payload.roomName)) {
      clearIncoming();
    }
    ringtone.stop();
    setEndedMeeting(payload);
    setBanner({
      kind: 'warn',
      text: payload.endedBy === 'CUSTOMER'
        ? 'The customer ended the meeting.'
        : 'This meeting has ended.',
    });
  }, [clearIncoming]);

  const setActiveRoom = useCallback((roomName: string, sessionId?: string) => {
    activeRoomRef.current = roomName ? { roomName, sessionId } : null;
    const socket = socketRef.current;
    if (roomName && socket?.connected) {
      socket.emit('call:heartbeat', {
        invitation_id: activeCallRef.current?.invitation_id || '',
        room_name: roomName,
        session_id: sessionId || '',
      }, (res?: { ok?: boolean; meeting_status?: MeetingStatus | null }) => {
        if (res?.meeting_status && ['ENDED', 'COMPLETED', 'FAILED'].includes(res.meeting_status.status)) {
          handleMeetingEndedEvent(res.meeting_status);
        }
      });
    }
  }, [handleMeetingEndedEvent]);

  const validateAndSyncInvitation = useCallback(async (invitationId: string) => {
    if (!invitationId) return;
    try {
      const detail = await supportCallDetail(invitationId);
      if (detail.status === 'PENDING') {
        showIncoming(detail);
      } else {
        clearIncoming({
          kind: 'warn',
          text: `Call invitation is ${detail.status.toLowerCase()}.`,
        });
      }
    } catch {
      clearIncoming({ kind: 'warn', text: 'This incoming call invitation is no longer available.' });
    }
  }, [clearIncoming, showIncoming]);

  // Sync ringtone engine state & unlock Web Audio on first user interaction.
  useEffect(() => {
    setRingtoneEnabled(ringtone.isEnabled());
    const unsub = ringtone.subscribe(() => {
      setRingMuted(ringtone.isMuted());
      setAudioBlocked(ringtone.isBlocked());
      setRingtoneEnabled(ringtone.isEnabled());
    });
    const unlock = () => {
      ringtone.unlock().catch(() => undefined);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      unsub();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Push subscription sync when permission already granted.
  useEffect(() => {
    if (!pushSupported()) {
      setPushState('unsupported');
      return;
    }
    setPushState(Notification.permission);
    if (Notification.permission === 'granted') {
      syncExistingPushSubscription().catch(() => undefined);
    }
  }, []);

  // Socket.IO connection, real-time events, heartbeat, and reconnect sync.
  useEffect(() => {
    const token = authToken();
    if (!token) return;

    const socket = io(BACKEND, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });
    socketRef.current = socket;

    const syncActive = () => {
      activeSupportCall()
        .then(res => {
          if (res.active_call && res.active_call.status === 'PENDING') {
            showIncoming(res.active_call);
          } else if (activeCallRef.current && !res.active_call) {
            clearIncoming();
          }
        })
        .catch(() => undefined);

      const roomCtx = activeRoomRef.current;
      if (roomCtx?.roomName && socket.connected) {
        socket.emit('call:heartbeat', {
          invitation_id: activeCallRef.current?.invitation_id || '',
          room_name: roomCtx.roomName,
          session_id: roomCtx.sessionId || '',
        }, (res?: { ok?: boolean; meeting_status?: MeetingStatus | null }) => {
          if (res?.meeting_status && ['ENDED', 'COMPLETED', 'FAILED'].includes(res.meeting_status.status)) {
            handleMeetingEndedEvent(res.meeting_status);
          }
        });
      }
    };

    socket.on('connect', () => {
      setConnected(true);
      syncActive();
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    const emitRefresh = () => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('mm-support-refresh'));
      }
    };

    const emitSpecialistEvent = (type: string, detail: Record<string, unknown>) => {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('mm-specialist-event', { detail: { type, ...detail } }));
      }
      emitRefresh();
    };

    socket.on('specialist:invited', (data: Record<string, unknown>) => {
      emitSpecialistEvent('invited', data);
    });

    socket.on('specialist:invite_updated', (data: Record<string, unknown>) => {
      emitSpecialistEvent('invite_updated', data);
    });

    socket.on('specialist:left', (data: Record<string, unknown>) => {
      emitSpecialistEvent('left', data);
    });

    socket.on('call:incoming', (payload: IncomingCallPayload) => {
      showIncoming(payload);
      emitRefresh();
    });

    socket.on('call:cancelled', (data: { invitation_id?: string; room_name?: string; reason?: string }) => {
      const current = activeCallRef.current;
      if (!current || current.invitation_id === data.invitation_id || current.room_name === data.room_name) {
        clearIncoming({ kind: 'warn', text: data.reason || 'The customer ended the meeting. Incoming call cancelled.' });
      }
      emitRefresh();
    });

    socket.on('meeting:ended', (payload: MeetingStatus) => {
      handleMeetingEndedEvent(payload);
      emitRefresh();
    });

    socket.on('call:timeout', (data: { invitation_id?: string }) => {
      const current = activeCallRef.current;
      if (!current || current.invitation_id === data.invitation_id) {
        clearIncoming({ kind: 'warn', text: 'Incoming call timed out and moved to the next available specialist.' });
      }
      emitRefresh();
    });

    socket.on('call:declined', (data: { invitation_id?: string }) => {
      const current = activeCallRef.current;
      if (!current || current.invitation_id === data.invitation_id) {
        clearIncoming();
      }
      emitRefresh();
    });

    socket.on('call:accepted', (data: {
      invitation_id: string;
      session_id?: string;
      room_name: string;
      token: string;
      livekit_url: string;
    }) => {
      enterMeeting(data);
      emitRefresh();
    });

    const hb = setInterval(() => {
      if (!socket.connected) return;
      socket.emit('call:heartbeat', {
        invitation_id: activeCallRef.current?.invitation_id || '',
        room_name: activeRoomRef.current?.roomName || '',
        session_id: activeRoomRef.current?.sessionId || '',
      }, (res?: {
        ok?: boolean;
        active_call?: IncomingCallPayload | null;
        meeting_status?: MeetingStatus | null;
      }) => {
        if (res?.active_call && res.active_call.status === 'PENDING') {
          showIncoming(res.active_call);
        } else if (res?.ok && !res.active_call && activeCallRef.current) {
          clearIncoming();
        }
        if (res?.meeting_status && ['ENDED', 'COMPLETED', 'FAILED'].includes(res.meeting_status.status)) {
          handleMeetingEndedEvent(res.meeting_status);
        }
      });
    }, 15000);

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        syncActive();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(hb);
      document.removeEventListener('visibilitychange', onVisible);
      ringtone.stop();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [clearIncoming, enterMeeting, handleMeetingEndedEvent, showIncoming]);

  // Handle ?incoming=<id> from Web Push click and live SW postMessage.
  useEffect(() => {
    const incomingId = search.get('incoming');
    if (incomingId) {
      validateAndSyncInvitation(incomingId);
    }
  }, [search, validateAndSyncInvitation]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMsg = (event: MessageEvent) => {
      if (event.data?.type === 'INCOMING_CALL_OPEN' && event.data.invitation_id) {
        validateAndSyncInvitation(String(event.data.invitation_id));
      }
    };
    navigator.serviceWorker.addEventListener('message', onMsg);
    return () => navigator.serviceWorker.removeEventListener('message', onMsg);
  }, [validateAndSyncInvitation]);

  async function handleAccept() {
    const call = activeCallRef.current;
    if (!call || connecting) return;
    ringtone.stop();
    setConnecting(true);
    setCallError('');

    const socket = socketRef.current;
    if (socket?.connected) {
      socket.emit('call:accept', { invitation_id: call.invitation_id }, (res?: {
        ok?: boolean;
        error?: string;
        room_name?: string;
        token?: string;
        livekit_url?: string;
      }) => {
        if (res?.ok && res.room_name && res.token) {
          enterMeeting({
            room_name: res.room_name,
            token: res.token,
            livekit_url: res.livekit_url || '',
            product_name: call.product_name,
          });
        } else {
          setConnecting(false);
          setCallError(res?.error || 'Could not accept this call.');
        }
      });
      return;
    }

    try {
      const res = await acceptHandoff(call.invitation_id);
      enterMeeting({
        room_name: res.room_name,
        token: res.token,
        livekit_url: res.livekit_url,
        product_name: call.product_name,
      });
    } catch (err) {
      setConnecting(false);
      setCallError(err instanceof Error ? err.message : 'Could not accept this call.');
    }
  }

  async function handleDecline() {
    const call = activeCallRef.current;
    if (!call || declining) return;
    ringtone.stop();
    setDeclining(true);
    setCallError('');

    const socket = socketRef.current;
    if (socket?.connected) {
      socket.emit('call:decline', { invitation_id: call.invitation_id }, (res?: { ok?: boolean; error?: string }) => {
        if (res?.ok) {
          clearIncoming({ kind: 'info', text: 'Call declined. Next available specialist can be notified.' });
        } else {
          setDeclining(false);
          setCallError(res?.error || 'Could not decline this call.');
        }
      });
      return;
    }

    try {
      await declineHandoff(call.invitation_id);
      clearIncoming({ kind: 'info', text: 'Call declined. Next available specialist can be notified.' });
    } catch (err) {
      setDeclining(false);
      setCallError(err instanceof Error ? err.message : 'Could not decline this call.');
    }
  }

  function toggleRingtoneSetting() {
    ringtone.setEnabled(!ringtone.isEnabled());
  }

  async function enablePushAndAudio() {
    await ringtone.unlock();
    const state = await requestAndRegisterPush();
    setPushState(state);
    if (state === 'granted') {
      setBanner({ kind: 'info', text: 'Call ringtone and background push alerts are enabled.' });
    } else if (state === 'denied') {
      setBanner({ kind: 'warn', text: 'Notification permission was denied in browser settings. In-app ringing still works while open.' });
    }
  }

  return (
    <SupportCallContext.Provider
      value={{
        connected,
        ringtoneEnabled,
        toggleRingtoneSetting,
        pushState,
        enablePushAndAudio,
        banner,
        dismissBanner: () => setBanner(null),
        showNotice,
        endedMeeting,
        clearEndedMeeting,
        setActiveRoom,
      }}
    >
      {children}
      {activeCall && (
        <IncomingCallScreen
          call={activeCall}
          connecting={connecting}
          declining={declining}
          ringMuted={ringMuted}
          audioBlocked={audioBlocked}
          error={callError}
          onAccept={handleAccept}
          onDecline={handleDecline}
          onToggleMute={() => ringtone.setMuted(!ringtone.isMuted())}
          onUnlockAudio={() => {
            ringtone.unlock().catch(() => undefined);
          }}
        />
      )}
    </SupportCallContext.Provider>
  );
}
