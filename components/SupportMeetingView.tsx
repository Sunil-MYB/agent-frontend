'use client';

import {
  RoomAudioRenderer,
  StartAudio,
  VideoTrack,
  useDataChannel,
  useIsSpeaking,
  useParticipants,
  useRoomContext,
  useTrackToggle,
  useTracks,
} from '@livekit/components-react';
import { ConnectionQuality, type LocalTrackPublication, type Participant, RoomEvent, Track } from 'livekit-client';
import { type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { leaveSupportMeetingByRoom, type MeetingStatus } from '@/lib/api';
import { useSafeTranscriptions } from '@/lib/useSafeTranscriptions';
import InviteSpecialistModal from './InviteSpecialistModal';
import {
  Cam,
  CamOff,
  Handback,
  Logo,
  Mic,
  MicOff,
  Monitor,
  PhoneOff,
  Send,
  Spark,
  UserPlus,
  Users,
} from './icons';

const TOPIC = 'metamate';
const enc = new TextEncoder();
const dec = new TextDecoder();

function safeMeta(m?: string): Record<string, string> {
  try {
    return m ? JSON.parse(m) : {};
  } catch {
    return {};
  }
}

export default function SupportMeetingView({
  sessionId,
  productName,
  endedMeeting,
  onLeave,
}: {
  sessionId?: string;
  productName?: string;
  endedMeeting?: MeetingStatus | null;
  onLeave: (endedByRemote?: boolean) => void;
}) {
  const room = useRoomContext();
  const participants = useParticipants();
  const [secs, setSecs] = useState(0);
  const [agentMode, setAgentMode] = useState<'active' | 'standby'>('standby');
  const [showSidebar, setShowSidebar] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [notices, setNotices] = useState<{ id: number; text: string }[]>([]);
  const [extraTranscripts, setExtraTranscripts] = useState<{ id: string; speaker_name: string; text: string }[]>([]);
  const [screenError, setScreenError] = useState('');
  const [screenPending, setScreenPending] = useState(false);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [preferLocalScreen, setPreferLocalScreen] = useState(true);
  const [terminationNotice, setTerminationNotice] = useState('');
  const screenPendingRef = useRef(false);
  const endedHandledRef = useRef(false);
  const nativeEndCleanupRef = useRef<(() => void) | null>(null);

  const addNotice = useCallback((text: string) => {
    if (!text) return;
    const id = Date.now() + Math.random();
    setNotices(prev => [...prev, { id, text }]);
    setTimeout(() => setNotices(prev => prev.filter(n => n.id !== id)), 8000);
  }, []);

  useEffect(() => {
    const t = setInterval(() => setSecs(s => s + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const duration = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;

  const stopAllLocalMedia = useCallback(async () => {
    nativeEndCleanupRef.current?.();
    nativeEndCleanupRef.current = null;
    try {
      await room.localParticipant.setScreenShareEnabled(false);
    } catch {}
    try {
      await room.localParticipant.setMicrophoneEnabled(false);
    } catch {}
    try {
      await room.localParticipant.setCameraEnabled(false);
    } catch {}
    for (const pub of Array.from(room.localParticipant.trackPublications.values())) {
      const track = pub.track;
      if (!track) continue;
      if (pub.source === Track.Source.ScreenShare || pub.source === Track.Source.ScreenShareAudio) {
        try {
          await room.localParticipant.unpublishTrack(track, true);
        } catch {}
      }
      try {
        track.stop();
        track.mediaStreamTrack?.stop();
      } catch {}
    }
    setIsSharingScreen(false);
  }, [room]);

  const handleRemoteMeetingEnded = useCallback(async (reasonText?: string) => {
    if (endedHandledRef.current) return;
    endedHandledRef.current = true;
    setTerminationNotice(reasonText || 'The customer ended the meeting. Disconnecting…');
    await stopAllLocalMedia();
    try {
      await room.disconnect();
    } catch {}
    onLeave(true);
  }, [onLeave, room, stopAllLocalMedia]);

  const { send } = useDataChannel(TOPIC, msg => {
    try {
      const data = JSON.parse(dec.decode(msg.payload));
      if (data.type === 'mode' && (data.mode === 'active' || data.mode === 'standby')) {
        setAgentMode(data.mode);
      } else if (data.type === 'meeting_ended') {
        handleRemoteMeetingEnded('The customer ended the meeting. Disconnecting…');
      } else if (data.type === 'notice' && data.text) {
        addNotice(data.text);
      } else if (data.type === 'transcript_line' && data.text) {
        setExtraTranscripts(prev => [
          ...prev,
          {
            id: `dl-${Date.now()}-${Math.random()}`,
            speaker_name: data.speaker_name || 'Participant',
            text: data.text,
          },
        ]);
      }
    } catch {
      // ignore non-json
    }
  });

  useEffect(() => {
    const onSpecialistEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<Record<string, unknown>>).detail || {};
      if (detail.room_name && detail.room_name !== room.name) return;
      if (detail.type === 'invite_updated') {
        const who = String(detail.teammate_name || 'Specialist');
        const st = String(detail.status || '');
        if (st === 'DECLINED') addNotice(`${who} declined the specialist invitation.`);
        else if (st === 'EXPIRED') addNotice(`Invitation to ${who} expired.`);
        else if (st === 'ACCEPTED') addNotice(`${who} accepted and is joining the call.`);
        else if (st === 'FAILED') addNotice(`${who} could not join the call.`);
      }
    };
    window.addEventListener('mm-specialist-event', onSpecialistEvent);
    return () => window.removeEventListener('mm-specialist-event', onSpecialistEvent);
  }, [addNotice, room.name]);

  useEffect(() => {
    if (endedMeeting && ['ENDED', 'COMPLETED', 'FAILED'].includes(endedMeeting.status)) {
      handleRemoteMeetingEnded('The customer ended the meeting. Disconnecting…');
    }
  }, [endedMeeting, handleRemoteMeetingEnded]);

  const sendEvent = (payload: object) =>
    send(enc.encode(JSON.stringify(payload)), { reliable: true, topic: TOPIC });

  const cams = useTracks([Track.Source.Camera], { onlySubscribed: false });
  const screens = useTracks([Track.Source.ScreenShare], { onlySubscribed: false });

  const mic = useTrackToggle({ source: Track.Source.Microphone });
  const cam = useTrackToggle({ source: Track.Source.Camera });

  const attachNativeStopListener = useCallback(() => {
    nativeEndCleanupRef.current?.();
    nativeEndCleanupRef.current = null;
    const pub = room.localParticipant.getTrackPublication(Track.Source.ScreenShare);
    const mediaTrack = pub?.track?.mediaStreamTrack;
    const active = !!pub?.track && mediaTrack?.readyState !== 'ended';
    setIsSharingScreen(active);
    if (!mediaTrack) return;

    const onEnded = () => {
      if (screenPendingRef.current) return;
      screenPendingRef.current = true;
      setScreenPending(true);
      room.localParticipant
        .setScreenShareEnabled(false)
        .catch(() => undefined)
        .finally(() => {
          setIsSharingScreen(false);
          setScreenPending(false);
          screenPendingRef.current = false;
        });
    };
    mediaTrack.addEventListener('ended', onEnded, { once: true });
    nativeEndCleanupRef.current = () => mediaTrack.removeEventListener('ended', onEnded);
  }, [room]);

  useEffect(() => {
    attachNativeStopListener();
    const syncTrack = (pub: LocalTrackPublication) => {
      if (pub.source === Track.Source.ScreenShare) {
        attachNativeStopListener();
      }
    };
    const onUnpublished = (pub: LocalTrackPublication) => {
      if (pub.source === Track.Source.ScreenShare) {
        nativeEndCleanupRef.current?.();
        nativeEndCleanupRef.current = null;
        setIsSharingScreen(false);
      }
    };
    room.on(RoomEvent.LocalTrackPublished, syncTrack);
    room.on(RoomEvent.LocalTrackUnpublished, onUnpublished);
    const stopOnPageExit = () => {
      room.localParticipant.trackPublications.forEach(pub => {
        try {
          pub.track?.stop();
          pub.track?.mediaStreamTrack?.stop();
        } catch {}
      });
    };
    window.addEventListener('pagehide', stopOnPageExit);
    window.addEventListener('beforeunload', stopOnPageExit);
    return () => {
      room.off(RoomEvent.LocalTrackPublished, syncTrack);
      room.off(RoomEvent.LocalTrackUnpublished, onUnpublished);
      window.removeEventListener('pagehide', stopOnPageExit);
      window.removeEventListener('beforeunload', stopOnPageExit);
      nativeEndCleanupRef.current?.();
      stopOnPageExit();
    };
  }, [attachNativeStopListener, room]);

  async function toggleScreenShare() {
    if (screenPendingRef.current || endedHandledRef.current) return;
    setScreenError('');
    const currentPub = room.localParticipant.getTrackPublication(Track.Source.ScreenShare);
    if (isSharingScreen || currentPub?.track) {
      screenPendingRef.current = true;
      setScreenPending(true);
      try {
        nativeEndCleanupRef.current?.();
        nativeEndCleanupRef.current = null;
        await room.localParticipant.setScreenShareEnabled(false);
        room.localParticipant.trackPublications.forEach(pub => {
          if (pub.source === Track.Source.ScreenShare) {
            pub.track?.stop();
            pub.track?.mediaStreamTrack?.stop();
          }
        });
        setIsSharingScreen(false);
      } catch (err) {
        setScreenError(err instanceof Error ? err.message : 'Could not stop screen sharing.');
      } finally {
        screenPendingRef.current = false;
        setScreenPending(false);
      }
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      setScreenError('Screen sharing is not supported in this browser.');
      return;
    }

    screenPendingRef.current = true;
    setScreenPending(true);
    try {
      await room.localParticipant.setScreenShareEnabled(true, { audio: false });
      setPreferLocalScreen(true);
      attachNativeStopListener();
    } catch (err) {
      const name = err instanceof DOMException ? err.name : (err as { name?: string })?.name || '';
      const msg = err instanceof Error ? err.message : String(err || '');
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || /denied|permission/i.test(msg)) {
        setScreenError('Screen sharing permission was denied. Grant browser screen capture access to share your screen.');
      } else if (name === 'AbortError' || /abort|cancel/i.test(msg)) {
        setScreenError('Screen sharing selection was cancelled.');
      } else {
        setScreenError(msg || 'Could not start screen sharing.');
      }
      setIsSharingScreen(false);
    } finally {
      screenPendingRef.current = false;
      setScreenPending(false);
    }
  }

  const aiParticipant = participants.find(p => p.isAgent);
  const localParticipant = participants.find(p => p.isLocal);
  const customerParticipant = participants.find(
    p => !p.isAgent && !p.isLocal && safeMeta(p.metadata).role !== 'teammate',
  );
  const otherSupportParticipants = participants.filter(
    p => !p.isAgent && !p.isLocal && safeMeta(p.metadata).role === 'teammate',
  );

  const localScreen = screens.find(t => t.participant.isLocal && t.publication?.track);
  const remoteSupportScreen = screens.find(
    t => !t.participant.isLocal && !t.participant.isAgent && t.publication?.track && !t.publication.isMuted,
  );
  const remoteScreen = remoteSupportScreen || screens.find(t => !t.participant.isLocal && t.publication?.track);
  const activeScreen = preferLocalScreen
    ? (localScreen || remoteScreen)
    : (remoteScreen || localScreen);

  const [leaving, setLeaving] = useState(false);

  async function leaveCall() {
    if (endedHandledRef.current || leaving) return;
    endedHandledRef.current = true;
    setLeaving(true);
    // Disconnect only the support person; never ends the customer's LiveKit room.
    await stopAllLocalMedia();
    try {
      await sendEvent({ type: 'teammate_leaving' });
    } catch {}
    await leaveSupportMeetingByRoom(room.name).catch(() => undefined);
    try {
      await room.disconnect();
    } catch {}
    onLeave(false);
  }

  return (
    <div className="flex h-screen flex-col bg-[#07070d] text-zinc-100">
      {/* Teams-style meeting top bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.08] bg-[#0d0d18] px-5 py-3">
        <div className="flex items-center gap-3">
          <Logo />
          <div>
            <p className="font-semibold leading-tight text-white">
              {productName ? `${productName} · Live Support Call` : 'MetaMate Live Support Call'}
            </p>
            <p className="text-xs text-zinc-400">Room {room.name}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {isSharingScreen && (
            <span className="flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/20 px-3 py-1.5 font-semibold text-emerald-200">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              Sharing your screen
            </span>
          )}
          <span
            className={`rounded-full border px-3 py-1.5 font-medium ${
              agentMode === 'standby'
                ? 'border-emerald-400/25 bg-emerald-500/15 text-emerald-200'
                : 'border-violet-400/25 bg-violet-500/15 text-violet-200'
            }`}
          >
            {agentMode === 'standby' ? 'You have the floor (AI on standby)' : 'MetaMate AI presenting'}
          </span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-zinc-300">
            {participants.length} participants
          </span>
          <span className="rounded-full bg-red-500/15 px-3 py-1.5 font-semibold text-red-300">
            {duration}
          </span>
        </div>
      </header>

      {(terminationNotice || screenError) && (
        <div className="mx-3 mt-3 flex items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-500/15 px-4 py-2.5 text-sm text-amber-100">
          <span>{terminationNotice || screenError}</span>
          {!terminationNotice && (
            <button
              type="button"
              onClick={() => setScreenError('')}
              className="rounded-lg border border-white/15 px-2.5 py-1 text-xs text-white/80 hover:bg-white/10"
            >
              Dismiss
            </button>
          )}
        </div>
      )}

      {/* Main grid */}
      <div className="flex min-h-0 flex-1 gap-3 p-3">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          {/* Primary shared screen + participant spotlight */}
          <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1fr_280px]">
            <section className="relative flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/[.08] bg-black">
              <div className="flex items-center justify-between gap-2 border-b border-white/[.06] bg-white/[.03] px-4 py-2 text-xs text-zinc-400">
                <div className="flex items-center gap-2">
                  <Monitor className="h-3.5 w-3.5" />
                  {activeScreen
                    ? activeScreen.participant.isLocal
                      ? 'Your shared screen (visible to customer)'
                      : `${activeScreen.participant.isAgent ? 'MetaMate AI' : activeScreen.participant.name || 'Participant'}'s shared screen`
                    : 'Shared product stage'}
                </div>
                {localScreen && remoteScreen && (
                  <button
                    type="button"
                    onClick={() => setPreferLocalScreen(v => !v)}
                    className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-zinc-200 hover:bg-white/10"
                  >
                    {preferLocalScreen ? 'View MetaMate screen' : 'View your screen share'}
                  </button>
                )}
              </div>
              <div className="relative flex min-h-0 flex-1 items-center justify-center p-3">
                {activeScreen ? (
                  <VideoTrack trackRef={activeScreen} className="max-h-full max-w-full rounded-lg object-contain" />
                ) : (
                  <div className="text-center text-sm text-zinc-500">
                    <Spark className="mx-auto mb-3 h-8 w-8 text-violet-400/70" />
                    Waiting for shared screen…
                  </div>
                )}
              </div>
            </section>

            {/* Teams-style video strip: Customer, MetaMate AI, Local Support, and additional specialists */}
            <div className="grid auto-rows-fr grid-cols-2 gap-2.5 overflow-y-auto lg:grid-cols-1">
              <SpotlightTile
                title={customerParticipant?.name || 'Customer'}
                roleLabel="Customer"
                participant={customerParticipant}
                cam={cams.find(t => t.participant.identity === customerParticipant?.identity && t.publication?.track && !t.publication?.isMuted)}
                tone="customer"
              />
              <SpotlightTile
                title="MetaMate AI"
                roleLabel={agentMode === 'standby' ? 'Standby' : 'Presenting'}
                participant={aiParticipant}
                tone="ai"
              />
              <SpotlightTile
                title={`${localParticipant?.name || 'You'} (You)`}
                roleLabel={safeMeta(localParticipant?.metadata).department || 'Support Person'}
                participant={localParticipant}
                cam={cams.find(t => t.participant.identity === localParticipant?.identity && t.publication?.track && !t.publication?.isMuted)}
                tone="support"
              />
              {otherSupportParticipants.map(sp => (
                <SpotlightTile
                  key={sp.identity}
                  title={sp.name || 'Specialist'}
                  roleLabel={safeMeta(sp.metadata).department || 'Specialist'}
                  participant={sp}
                  cam={cams.find(t => t.participant.identity === sp.identity && t.publication?.track && !t.publication?.isMuted)}
                  tone="support"
                />
              ))}
            </div>
          </div>

          {/* Bottom Teams-style control bar */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-white/[.08] bg-[#0d0d18] p-2.5">
            <button
              type="button"
              onClick={() => mic.toggle()}
              disabled={mic.pending}
              className={`flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium transition ${
                mic.enabled ? 'bg-white/10 text-white hover:bg-white/15' : 'bg-red-500/20 text-red-200 hover:bg-red-500/30'
              }`}
            >
              {mic.enabled ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
              {mic.enabled ? 'Mute' : 'Unmute'}
            </button>

            <button
              type="button"
              onClick={() => cam.toggle()}
              disabled={cam.pending}
              className={`flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium transition ${
                cam.enabled ? 'bg-white/10 text-white hover:bg-white/15' : 'bg-red-500/20 text-red-200 hover:bg-red-500/30'
              }`}
            >
              {cam.enabled ? <Cam className="h-4 w-4" /> : <CamOff className="h-4 w-4" />}
              {cam.enabled ? 'Camera on' : 'Camera off'}
            </button>

            <button
              type="button"
              onClick={toggleScreenShare}
              disabled={screenPending}
              className={`flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium transition disabled:opacity-50 ${
                isSharingScreen
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-white/10 text-white hover:bg-white/15'
              }`}
            >
              <Monitor className="h-4 w-4" />
              {screenPending ? 'Updating…' : isSharingScreen ? 'Stop sharing' : 'Share screen'}
            </button>

            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="flex h-11 items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-4 text-sm font-medium text-emerald-100 transition hover:bg-emerald-500/25"
            >
              <UserPlus className="h-4 w-4" />
              Invite Another Specialist
            </button>

            <button
              type="button"
              onClick={() => setShowSidebar(s => !s)}
              className={`flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium transition ${
                showSidebar ? 'bg-violet-600/25 text-violet-100' : 'bg-white/10 text-white hover:bg-white/15'
              }`}
            >
              <Users className="h-4 w-4" />
              Participants ({participants.length})
            </button>

            {agentMode === 'standby' && (
              <button
                type="button"
                onClick={() => sendEvent({ type: 'handback' })}
                className="flex h-11 items-center gap-2 rounded-xl bg-violet-600/25 px-4 text-sm font-medium text-violet-100 hover:bg-violet-600/35"
              >
                <Handback className="h-4 w-4" />
                Hand back to MetaMate
              </button>
            )}

            <div className="mx-1 h-7 w-px bg-white/10" />

            <button
              type="button"
              onClick={leaveCall}
              disabled={leaving}
              className="flex h-11 items-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
            >
              <PhoneOff className="h-4 w-4" />
              {leaving ? 'Leaving…' : 'Leave call'}
            </button>
          </div>
        </div>

        {/* Participant list + Live conversation + AI command box */}
        {showSidebar && (
          <aside className="hidden w-[330px] shrink-0 flex-col overflow-hidden rounded-2xl border border-white/[.08] bg-[#0d0d18] lg:flex">
            <div className="border-b border-white/[.07] p-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Participants ({participants.length})
              </p>
              <ul className="space-y-1.5 text-sm">
                {participants.map(p => {
                  const pMeta = safeMeta(p.metadata);
                  const roleTag = p.isAgent
                    ? 'AI Agent'
                    : pMeta.role === 'teammate'
                      ? (pMeta.department || 'Support')
                      : 'Customer';
                  const sharing = screens.some(
                    t => t.participant.identity === p.identity && t.publication?.track && !t.publication.isMuted,
                  );
                  const connLost = p.connectionQuality === ConnectionQuality.Lost;
                  return (
                    <li key={p.identity} className="flex items-center justify-between gap-2 rounded-lg bg-white/[.04] px-2.5 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${connLost ? 'bg-amber-400' : 'bg-emerald-400'}`}
                            title={connLost ? 'Reconnecting' : 'Connected'}
                          />
                          <span className="truncate font-medium text-zinc-100">
                            {p.isAgent ? 'MetaMate AI' : p.name || p.identity}
                            {p.isLocal ? ' (You)' : ''}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-400">
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-zinc-300">{roleTag}</span>
                          {sharing && (
                            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-200">Sharing</span>
                          )}
                          {connLost && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-200">Reconnecting</span>
                          )}
                        </div>
                      </div>
                      {!p.isAgent && (
                        <div className="flex shrink-0 items-center gap-1.5 text-zinc-300">
                          <span title={p.isMicrophoneEnabled ? 'Mic on' : 'Mic muted'}>
                            {p.isMicrophoneEnabled ? <Mic className="h-3.5 w-3.5 text-emerald-300" /> : <MicOff className="h-3.5 w-3.5 text-red-300" />}
                          </span>
                          <span title={p.isCameraEnabled ? 'Camera on' : 'Camera off'}>
                            {p.isCameraEnabled ? <Cam className="h-3.5 w-3.5 text-emerald-300" /> : <CamOff className="h-3.5 w-3.5 text-zinc-500" />}
                          </span>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            <ConversationFeed
              participants={participants}
              extraLines={extraTranscripts}
              intentionalEndRef={endedHandledRef}
              onConfirmedEnded={() => handleRemoteMeetingEnded('The customer ended the meeting. Disconnecting…')}
              onUnexpectedStreamError={err => setScreenError(err.message)}
            />
            <AiInstructionForm sendEvent={sendEvent} />
          </aside>
        )}
      </div>

      {notices.length > 0 && (
        <div className="fixed right-5 top-16 z-40 space-y-2">
          {notices.map(n => (
            <div key={n.id} className="rounded-xl border border-white/10 bg-zinc-900/95 px-4 py-2.5 text-sm shadow-xl">
              {n.text}
            </div>
          ))}
        </div>
      )}

      <InviteSpecialistModal
        meetingId={sessionId || room.name}
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        onInvited={name => addNotice(`Invited ${name} to join this meeting.`)}
      />

      <RoomAudioRenderer />
      <StartAudio
        label="Click to enable meeting audio"
        className="fixed bottom-24 left-1/2 z-40 -translate-x-1/2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xl"
      />
    </div>
  );
}

function SpotlightTile({
  title,
  roleLabel,
  participant,
  cam,
  tone,
}: {
  title: string;
  roleLabel: string;
  participant?: Participant;
  cam?: ReturnType<typeof useTracks>[number];
  tone: 'customer' | 'ai' | 'support';
}) {
  if (!participant) {
    return <TileFrame title={title} roleLabel={roleLabel} speaking={false} tone={tone} />;
  }
  return (
    <ActiveSpotlightTile
      title={title}
      roleLabel={roleLabel}
      participant={participant}
      cam={cam}
      tone={tone}
    />
  );
}

function ActiveSpotlightTile({
  title,
  roleLabel,
  participant,
  cam,
  tone,
}: {
  title: string;
  roleLabel: string;
  participant: Participant;
  cam?: ReturnType<typeof useTracks>[number];
  tone: 'customer' | 'ai' | 'support';
}) {
  const speaking = useIsSpeaking(participant);
  return <TileFrame title={title} roleLabel={roleLabel} speaking={speaking} cam={cam} tone={tone} />;
}

function TileFrame({
  title,
  roleLabel,
  speaking,
  cam,
  tone,
}: {
  title: string;
  roleLabel: string;
  speaking: boolean;
  cam?: ReturnType<typeof useTracks>[number];
  tone: 'customer' | 'ai' | 'support';
}) {
  const bg =
    tone === 'ai'
      ? 'from-violet-600 to-fuchsia-600'
      : tone === 'support'
        ? 'from-emerald-600 to-teal-600'
        : 'from-zinc-700 to-zinc-800';
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-[#0f0f1b] ${
        speaking ? 'border-violet-400 ring-2 ring-violet-400/50' : 'border-white/[.08]'
      }`}
    >
      {cam ? (
        <VideoTrack trackRef={cam as any} className="h-full w-full object-cover" />
      ) : (
        <div className="grid h-full min-h-[120px] place-items-center">
          <div className={`grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br ${bg} text-base font-bold text-white`}>
            {tone === 'ai' ? 'M' : title.slice(0, 1).toUpperCase()}
          </div>
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/85 to-transparent px-3 pb-2 pt-5">
        <span className="truncate text-xs font-medium text-white">{title}</span>
        <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] text-zinc-200">{roleLabel}</span>
      </div>
    </div>
  );
}

function ConversationFeed({
  participants,
  extraLines,
  intentionalEndRef,
  onConfirmedEnded,
  onUnexpectedStreamError,
}: {
  participants: Participant[];
  extraLines: { id: string; speaker_name: string; text: string }[];
  intentionalEndRef: MutableRefObject<boolean>;
  onConfirmedEnded: () => void;
  onUnexpectedStreamError?: (error: Error) => void;
}) {
  const room = useRoomContext();
  const lines = useSafeTranscriptions({
    room,
    intentionalEndRef,
    onConfirmedEnded,
    onUnexpectedStreamError,
  });
  const end = useRef<HTMLDivElement>(null);
  const names = useMemo(
    () =>
      Object.fromEntries(
        participants.map(p => [p.identity, p.isAgent ? 'MetaMate AI' : p.name || p.identity]),
      ),
    [participants],
  );
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines.length, extraLines.length]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-3">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Live conversation</p>
      {lines.length === 0 && extraLines.length === 0 && (
        <p className="text-xs text-zinc-500">Conversation transcript appears here.</p>
      )}
      <div className="space-y-2.5 text-sm">
        {lines.map(l => (
          <div key={l.streamInfo.id} className="rounded-xl bg-white/[.04] p-2.5">
            <p className="text-[11px] font-medium text-violet-300">
              {names[l.participantInfo.identity] || 'Participant'}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-200">{l.text}</p>
          </div>
        ))}
        {extraLines.map(l => (
          <div key={l.id} className="rounded-xl bg-emerald-500/10 p-2.5">
            <p className="text-[11px] font-medium text-emerald-300">{l.speaker_name}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-zinc-200">{l.text}</p>
          </div>
        ))}
      </div>
      <div ref={end} />
    </div>
  );
}

function AiInstructionForm({ sendEvent }: { sendEvent: (p: object) => Promise<void> }) {
  const [text, setText] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) return;
    setText('');
    await sendEvent({ type: 'teammate_command', text: cleaned });
  }
  return (
    <form onSubmit={submit} className="border-t border-white/[.07] p-3">
      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 p-1.5 pl-3">
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Instruct MetaMate AI…"
          className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-zinc-500 outline-none"
        />
        <button
          disabled={!text.trim()}
          className="grid h-8 w-8 place-items-center rounded-lg bg-violet-600 text-white disabled:bg-white/5 disabled:text-zinc-600"
          aria-label="Send instruction"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </div>
    </form>
  );
}
