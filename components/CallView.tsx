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
import { ConnectionQuality, type Participant, Track } from 'livekit-client';
import { type MutableRefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { endDemoSession } from '@/lib/api';
import { isIntentionalStreamClosure, useSafeTranscriptions } from '@/lib/useSafeTranscriptions';
import { Calendar, Cam, CamOff, Handback, Logo, Mic, MicOff, Monitor, PhoneOff, Send, Spark, UserPlus } from './icons';

type Role = 'prospect' | 'teammate';
type Notice = { id: number; title: string; text: string; tone: 'info' | 'human' | 'calendar' };

const TOPIC = 'metamate';
const enc = new TextEncoder();
const dec = new TextDecoder();

export function CallView({
  role,
  sessionId,
  guestToken,
  intentionalEndRef: parentIntentionalEndRef,
  verifyMeetingEnded,
  onMeetingEnded,
}: {
  role: Role;
  sessionId?: string;
  guestToken?: string;
  intentionalEndRef?: MutableRefObject<boolean>;
  verifyMeetingEnded?: () => Promise<boolean>;
  onMeetingEnded?: () => void;
}) {
  const room = useRoomContext();
  const participants = useParticipants();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [action, setAction] = useState('');
  const [agentMode, setAgentMode] = useState<'active' | 'standby'>('active');
  const [extraTranscripts, setExtraTranscripts] = useState<{ id: string; speaker_name: string; text: string; role: string }[]>([]);
  const localIntentionalEndRef = useRef(false);
  const intentionalEndRef = parentIntentionalEndRef || localIntentionalEndRef;
  const endedHandledRef = useRef(false);
  const agent = participants.find(p => p.isAgent);

  const pushNotice = useCallback((title: string, text: string, tone: Notice['tone'] = 'info') => {
    const id = Date.now() + Math.random();
    setNotices(n => [...n, { id, title, text, tone }]);
    setTimeout(() => setNotices(n => n.filter(x => x.id !== id)), 10000);
  }, []);

  const finalizeEnded = useCallback(() => {
    if (endedHandledRef.current) return;
    endedHandledRef.current = true;
    intentionalEndRef.current = true;
    try {
      room.localParticipant.trackPublications.forEach(pub => {
        pub.track?.stop();
        pub.track?.mediaStreamTrack?.stop();
      });
    } catch {}
    room.disconnect().catch(() => {});
    onMeetingEnded?.();
  }, [intentionalEndRef, onMeetingEnded, room]);

  const { send } = useDataChannel(TOPIC, msg => {
    let data: any;
    try {
      data = JSON.parse(dec.decode(msg.payload));
    } catch {
      return;
    }
    if (data.type === 'action') {
      setAction(data.label);
      setTimeout(() => setAction(a => (a === data.label ? '' : a)), 2600);
    } else if (data.type === 'escalation') {
      if (data.mode === 'live') {
        pushNotice(`${data.owner} is joining`, `Our ${data.role} has been invited to this call.`, 'human');
      } else if (data.mode === 'scheduled') {
        pushNotice(
          `Meeting booked with ${data.owner}`,
          `${data.role} · ${data.when}${data.invite_sent ? ' · invite sent' : ''}`,
          'calendar',
        );
      } else {
        pushNotice(
          'No specialist available right now',
          'All assigned specialists are currently busy or offline. MetaMate can continue your demo meanwhile.',
          'info',
        );
      }
    } else if (data.type === 'mode') {
      setAgentMode(data.mode);
    } else if (data.type === 'notice') {
      pushNotice('MetaMate', data.text);
    } else if (data.type === 'transcript_line' && data.text) {
      setExtraTranscripts(prev => [
        ...prev,
        {
          id: `dl-${Date.now()}-${Math.random()}`,
          speaker_name: data.speaker_name || 'Support',
          text: data.text,
          role: data.role || 'SUPPORT_PERSON',
        },
      ]);
    } else if (data.type === 'meeting_ended') {
      finalizeEnded();
    }
  });

  const sendEvent = (payload: object) => send(enc.encode(JSON.stringify(payload)), { reliable: true, topic: TOPIC });

  return (
    <div className="flex h-full flex-col bg-[#07070d] text-zinc-200">
      <Header agentPresent={!!agent} agentMode={agentMode} count={participants.length} roomName={room.name} />

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 pt-0 lg:grid-cols-[1fr_360px]">
        <div className="flex min-h-0 flex-col gap-3">
          <Stage action={action} agentMode={agentMode} />
          <ControlBar
            role={role}
            agentMode={agentMode}
            sendEvent={sendEvent}
            sessionId={sessionId}
            guestToken={guestToken}
            intentionalEndRef={intentionalEndRef}
            verifyMeetingEnded={verifyMeetingEnded}
            onMeetingEnded={finalizeEnded}
            onEndError={msg => pushNotice('Could not end meeting', msg, 'info')}
          />
        </div>
        <aside className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-white/[.07] bg-white/[.02]">
          <People participants={participants} />
          <Transcript
            participants={participants}
            extraLines={extraTranscripts}
            intentionalEndRef={intentionalEndRef}
            verifyMeetingEnded={verifyMeetingEnded}
            onConfirmedEnded={finalizeEnded}
            onUnexpectedStreamError={err => {
              if (!isIntentionalStreamClosure(err, { intentionalEnd: intentionalEndRef.current })) {
                pushNotice('Stream interrupted', err.message || 'Live transcript stream was interrupted.', 'info');
              }
            }}
          />
          <Composer role={role} sendEvent={sendEvent} />
        </aside>
      </div>

      <div className="pointer-events-none fixed right-5 top-20 z-50 flex w-[340px] flex-col gap-2">
        {notices.map(n => (
          <div
            key={n.id}
            className="mm-toast pointer-events-auto flex gap-3 rounded-2xl border border-white/10 bg-[#14141f]/95 p-4 shadow-2xl shadow-black/60 backdrop-blur"
          >
            <div
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                n.tone === 'human'
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : n.tone === 'calendar'
                    ? 'bg-amber-500/15 text-amber-300'
                    : 'bg-violet-500/15 text-violet-300'
              }`}
            >
              {n.tone === 'calendar' ? <Calendar className="h-[18px] w-[18px]" /> : n.tone === 'human' ? <UserPlus className="h-[18px] w-[18px]" /> : <Spark className="h-[18px] w-[18px]" />}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">{n.title}</p>
              <p className="text-[13px] text-zinc-400">{n.text}</p>
            </div>
          </div>
        ))}
      </div>

      <RoomAudioRenderer />
      <StartAudio
        label="Click to enable audio"
        className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xl"
      />
    </div>
  );
}

/* ---------------- header ---------------- */

function Header({ agentPresent, agentMode, count, roomName }: { agentPresent: boolean; agentMode: 'active' | 'standby'; count: number; roomName: string }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSecs(s => s + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const time = `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;

  const status = !agentPresent
    ? { text: 'MetaMate is joining…', dot: 'bg-zinc-500', chip: 'border-white/10 bg-white/5 text-zinc-300' }
    : agentMode === 'active'
      ? { text: 'MetaMate is presenting', dot: 'bg-emerald-400 mm-dot', chip: 'border-emerald-400/20 bg-emerald-500/10 text-emerald-200' }
      : { text: 'Teammate has the floor', dot: 'bg-amber-400', chip: 'border-amber-400/20 bg-amber-500/10 text-amber-200' };

  return (
    <header className="flex items-center justify-between px-5 py-3.5">
      <div className="flex items-center gap-3">
        <Logo />
        <div>
          <p className="font-semibold leading-tight text-white">Live product demo</p>
          <p className="text-xs text-zinc-500">{roomName}</p>
        </div>
      </div>
      <div className={`hidden items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium sm:flex ${status.chip}`}>
        <span className={`h-2 w-2 rounded-full ${status.dot}`} />
        {status.text}
      </div>
      <div className="flex items-center gap-2 text-xs">
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-zinc-300">{count} in call</span>
        <span className="flex items-center gap-1.5 rounded-full bg-red-500/15 px-3 py-1.5 font-semibold text-red-300">
          <span className="h-1.5 w-1.5 rounded-full bg-red-400 mm-dot" />
          LIVE {time}
        </span>
      </div>
    </header>
  );
}

/* ---------------- shared screen ---------------- */

function Stage({ action, agentMode }: { action: string; agentMode: 'active' | 'standby' }) {
  const screens = useTracks([Track.Source.ScreenShare], { onlySubscribed: true });
  const [preferAgentScreen, setPreferAgentScreen] = useState(false);
  const supportScreen = screens.find(s => !s.participant.isAgent && s.publication?.track && !s.publication.isMuted);
  const agentScreen = screens.find(s => s.participant.isAgent && s.publication?.track);
  useEffect(() => {
    if (!supportScreen && preferAgentScreen) {
      setPreferAgentScreen(false);
    }
  }, [preferAgentScreen, supportScreen]);
  const screen = preferAgentScreen ? (agentScreen || supportScreen || screens[0]) : (supportScreen || agentScreen || screens[0]);
  const sharerLabel = screen
    ? screen.participant.isAgent
      ? "MetaMate's screen · live product"
      : `${screen.participant.name || 'Support specialist'}'s shared screen`
    : "MetaMate's screen · live product";
  return (
    <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/[.07] bg-black">
      <div className="flex items-center gap-2 border-b border-white/[.06] bg-white/[.03] px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
        <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
        <div className="ml-3 flex items-center gap-2 text-xs text-zinc-400">
          <Monitor className="h-3.5 w-3.5" />
          <span>{sharerLabel}</span>
          {supportScreen && screen?.participant.identity === supportScreen.participant.identity && (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              Screen sharing
            </span>
          )}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {supportScreen && agentScreen && (
            <button
              type="button"
              onClick={() => setPreferAgentScreen(v => !v)}
              className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-zinc-200 hover:bg-white/10"
            >
              {preferAgentScreen ? 'View support screen' : 'View product demo'}
            </button>
          )}
          {agentMode === 'standby' && (
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">MetaMate on standby</span>
          )}
        </div>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-3">
        {screen ? (
          <VideoTrack
            key={screen.publication?.trackSid || screen.participant.identity}
            trackRef={screen}
            className="max-h-full max-w-full rounded-lg object-contain"
          />
        ) : (
          <div className="flex flex-col items-center text-center">
            <div className="h-11 w-11 animate-spin rounded-full border-[3px] border-violet-500/30 border-t-violet-400" />
            <p className="mt-5 font-medium text-zinc-200">MetaMate is opening the product</p>
            <p className="mt-1 text-sm text-zinc-500">Signing in securely, this takes a few seconds</p>
          </div>
        )}
        {action && (
          <div className="mm-toast absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-violet-400/30 bg-[#1a1230]/90 px-4 py-2 text-sm text-violet-100 shadow-xl backdrop-blur">
            <span className="h-2 w-2 rounded-full bg-violet-400 mm-dot" />
            {action}
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------------- controls ---------------- */

function ControlBar({
  role,
  agentMode,
  sendEvent,
  sessionId,
  guestToken,
  intentionalEndRef,
  verifyMeetingEnded,
  onMeetingEnded,
  onEndError,
}: {
  role: Role;
  agentMode: 'active' | 'standby';
  sendEvent: (p: object) => Promise<void>;
  sessionId?: string;
  guestToken?: string;
  intentionalEndRef: MutableRefObject<boolean>;
  verifyMeetingEnded?: () => Promise<boolean>;
  onMeetingEnded: () => void;
  onEndError: (message: string) => void;
}) {
  const room = useRoomContext();
  const mic = useTrackToggle({ source: Track.Source.Microphone });
  const cam = useTrackToggle({ source: Track.Source.Camera });
  const [asked, setAsked] = useState(false);
  const [ending, setEnding] = useState(false);

  const btn = 'flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-medium transition disabled:opacity-50';
  const off = 'bg-red-500/15 text-red-300 hover:bg-red-500/25';
  const on = 'bg-white/[.06] text-zinc-100 hover:bg-white/[.1]';

  async function handleEndCall() {
    if (ending) return;
    setEnding(true);
    if (role === 'prospect' && sessionId && guestToken) {
      try {
        await endDemoSession(sessionId, guestToken, 'CUSTOMER_ENDED');
      } catch (err) {
        const alreadyEnded = verifyMeetingEnded ? await verifyMeetingEnded().catch(() => false) : false;
        if (!alreadyEnded) {
          setEnding(false);
          onEndError(err instanceof Error ? err.message : 'Please try ending the call again.');
          return;
        }
      }
    }
    intentionalEndRef.current = true;
    onMeetingEnded();
  }

  return (
    <div className="flex items-center justify-center gap-2.5 rounded-2xl border border-white/[.07] bg-white/[.02] p-2.5">
      <button onClick={() => mic.toggle()} disabled={mic.pending} className={`${btn} w-12 px-0 ${mic.enabled ? on : off}`} title={mic.enabled ? 'Mute' : 'Unmute'}>
        {mic.enabled ? <Mic /> : <MicOff />}
      </button>
      <button onClick={() => cam.toggle()} disabled={cam.pending} className={`${btn} w-12 px-0 ${cam.enabled ? on : off}`} title={cam.enabled ? 'Camera off' : 'Camera on'}>
        {cam.enabled ? <Cam /> : <CamOff />}
      </button>

      {role === 'prospect' && (
        <button
          onClick={() => {
            setAsked(true);
            sendEvent({ type: 'request_human' });
            setTimeout(() => setAsked(false), 15000);
          }}
          disabled={asked}
          className={`${btn} bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25`}
        >
          <UserPlus className="h-[18px] w-[18px]" />
          {asked ? 'Calling our team…' : 'Talk to a person'}
        </button>
      )}
      {role === 'teammate' && agentMode === 'standby' && (
        <button onClick={() => sendEvent({ type: 'handback' })} className={`${btn} bg-violet-500/20 text-violet-100 hover:bg-violet-500/30`}>
          <Handback className="h-[18px] w-[18px]" />
          Hand back to MetaMate
        </button>
      )}

      <div className="mx-1 h-8 w-px bg-white/10" />
      <button onClick={handleEndCall} disabled={ending} className={`${btn} bg-red-600 text-white hover:bg-red-500`}>
        <PhoneOff className="h-[18px] w-[18px]" />
        {ending ? 'Ending…' : 'End call'}
      </button>
    </div>
  );
}

/* ---------------- participants ---------------- */

function People({ participants }: { participants: Participant[] }) {
  const cams = useTracks([Track.Source.Camera], { onlySubscribed: false });
  const screens = useTracks([Track.Source.ScreenShare], { onlySubscribed: false });
  const sorted = [...participants].sort((a, b) => Number(b.isAgent) - Number(a.isAgent));
  return (
    <div className="border-b border-white/[.06] p-3">
      <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
        In this call ({participants.length})
      </p>
      <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto">
        {sorted.map(p => {
          const cam = cams.find(t => t.participant.identity === p.identity && t.publication?.track && !t.publication?.isMuted);
          const sharing = screens.some(t => t.participant.identity === p.identity && t.publication?.track && !t.publication?.isMuted);
          return <Tile key={p.identity} participant={p} cam={cam} sharing={sharing} />;
        })}
      </div>
    </div>
  );
}

function Tile({
  participant,
  cam,
  sharing,
}: {
  participant: Participant;
  cam?: ReturnType<typeof useTracks>[number];
  sharing?: boolean;
}) {
  const speaking = useIsSpeaking(participant);
  const isAgent = participant.isAgent;
  const meta = safeMeta(participant.metadata);
  const name = isAgent ? 'MetaMate' : `${participant.name || participant.identity}${participant.isLocal ? ' (you)' : ''}`;
  const tag = isAgent ? 'AI agent' : meta.role === 'teammate' ? (meta.department || 'Support') : 'Guest';
  const tagCls = isAgent ? 'bg-violet-500/20 text-violet-200' : meta.role === 'teammate' ? 'bg-emerald-500/20 text-emerald-200' : 'bg-white/10 text-zinc-300';
  const connLost = participant.connectionQuality === ConnectionQuality.Lost;
  return (
    <div
      className={`relative aspect-[4/3] overflow-hidden rounded-xl bg-gradient-to-br from-white/[.05] to-white/[.01] transition ${
        speaking ? 'ring-2 ring-violet-400/80' : 'ring-1 ring-white/[.06]'
      }`}
    >
      {!isAgent && (
        <div className="absolute left-2 top-2 z-10 flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-zinc-200">
          <span className={`h-1.5 w-1.5 rounded-full ${connLost ? 'bg-amber-400' : 'bg-emerald-400'}`} />
          {participant.isMicrophoneEnabled ? <Mic className="h-3 w-3 text-emerald-300" /> : <MicOff className="h-3 w-3 text-red-300" />}
          {participant.isCameraEnabled ? <Cam className="h-3 w-3 text-emerald-300" /> : <CamOff className="h-3 w-3 text-zinc-400" />}
          {sharing && <Monitor className="h-3 w-3 text-violet-300" />}
        </div>
      )}
      {cam ? (
        <VideoTrack trackRef={cam as any} className="h-full w-full object-cover" />
      ) : (
        <div className="grid h-full place-items-center">
          <div
            className={`grid h-12 w-12 place-items-center rounded-full text-lg font-semibold text-white ${
              isAgent ? 'bg-gradient-to-br from-violet-500 via-indigo-500 to-fuchsia-500' : 'bg-zinc-700'
            } ${speaking ? 'mm-speaking' : ''}`}
          >
            {isAgent ? 'M' : (participant.name || '?').slice(0, 1).toUpperCase()}
          </div>
        </div>
      )}
      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-gradient-to-t from-black/85 to-transparent px-2 pb-1.5 pt-4">
        <p className="truncate text-xs font-medium text-white">{name}</p>
        <span className={`shrink-0 rounded-md px-1.5 py-px text-[10px] font-medium ${tagCls}`}>{tag}</span>
      </div>
    </div>
  );
}

/* ---------------- transcript ---------------- */

function Transcript({
  participants,
  extraLines,
  intentionalEndRef,
  verifyMeetingEnded,
  onConfirmedEnded,
  onUnexpectedStreamError,
}: {
  participants: Participant[];
  extraLines: { id: string; speaker_name: string; text: string; role: string }[];
  intentionalEndRef: MutableRefObject<boolean>;
  verifyMeetingEnded?: () => Promise<boolean>;
  onConfirmedEnded: () => void;
  onUnexpectedStreamError?: (error: Error) => void;
}) {
  const room = useRoomContext();
  const lines = useSafeTranscriptions({
    room,
    intentionalEndRef,
    verifyMeetingEnded,
    onConfirmedEnded,
    onUnexpectedStreamError,
  });
  const end = useRef<HTMLDivElement>(null);
  const info = useMemo(
    () =>
      Object.fromEntries(
        participants.map(p => [
          p.identity,
          { name: p.isAgent ? 'MetaMate' : p.name || p.identity, agent: p.isAgent, local: p.isLocal, team: safeMeta(p.metadata).role === 'teammate' },
        ]),
      ),
    [participants],
  );
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines.length, extraLines.length]);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
      <p className="mb-3 px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Conversation</p>
      {lines.length === 0 && extraLines.length === 0 && (
        <p className="px-1 text-sm text-zinc-600">Say hi or ask anything. The conversation shows up here.</p>
      )}
      <div className="space-y-3">
        {lines.map(l => {
          const who = info[l.participantInfo.identity] || { name: 'Guest', agent: false, local: false, team: false };
          return (
            <div key={l.streamInfo.id} className={`flex gap-2.5 ${who.local ? 'flex-row-reverse' : ''}`}>
              <div
                className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white ${
                  who.agent ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500' : who.team ? 'bg-emerald-600' : 'bg-zinc-700'
                }`}
              >
                {who.agent ? 'M' : who.name.slice(0, 1).toUpperCase()}
              </div>
              <div className={`max-w-[80%] ${who.local ? 'text-right' : ''}`}>
                <p className="mb-0.5 text-[11px] text-zinc-500">{who.local ? 'You' : who.name}</p>
                <div
                  className={`inline-block rounded-2xl px-3 py-2 text-left text-[13.5px] leading-relaxed ${
                    who.local
                      ? 'rounded-tr-md bg-violet-600 text-white'
                      : who.agent
                        ? 'rounded-tl-md bg-white/[.06] text-zinc-100'
                        : 'rounded-tl-md bg-emerald-500/10 text-emerald-50'
                  }`}
                >
                  {l.text}
                </div>
              </div>
            </div>
          );
        })}
        {extraLines.map(l => {
          const isSupport = l.role === 'SUPPORT_PERSON';
          return (
            <div key={l.id} className="flex gap-2.5">
              <div
                className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold text-white ${
                  isSupport ? 'bg-emerald-600' : 'bg-zinc-700'
                }`}
              >
                {l.speaker_name.slice(0, 1).toUpperCase()}
              </div>
              <div className="max-w-[80%]">
                <p className="mb-0.5 text-[11px] text-zinc-500">{l.speaker_name}</p>
                <div
                  className={`inline-block rounded-2xl rounded-tl-md px-3 py-2 text-left text-[13.5px] leading-relaxed ${
                    isSupport ? 'bg-emerald-500/10 text-emerald-50' : 'bg-white/[.06] text-zinc-100'
                  }`}
                >
                  {l.text}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div ref={end} />
    </div>
  );
}

function Composer({ role, sendEvent }: { role: Role; sendEvent: (p: object) => Promise<void> }) {
  const room = useRoomContext();
  const [text, setText] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText('');
    if (role === 'teammate') await sendEvent({ type: 'teammate_command', text: t });
    else await room.localParticipant.sendText(t, { topic: 'lk.chat' });
  }

  return (
    <form onSubmit={submit} className="border-t border-white/[.06] p-3">
      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 p-1.5 pl-3.5 focus-within:border-violet-500/60">
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={role === 'teammate' ? 'Tell MetaMate what to show…' : 'Type a question…'}
          className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-zinc-600 outline-none"
        />
        <button
          disabled={!text.trim()}
          className="grid h-9 w-9 place-items-center rounded-lg bg-violet-600 text-white transition hover:bg-violet-500 disabled:bg-white/5 disabled:text-zinc-600"
          aria-label="Send"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
      {role === 'teammate' && <p className="mt-2 px-1 text-[11px] text-zinc-500">Sent to MetaMate as an instruction, not shown in the conversation.</p>}
    </form>
  );
}

function safeMeta(m?: string): Record<string, string> {
  try {
    return m ? JSON.parse(m) : {};
  } catch {
    return {};
  }
}
