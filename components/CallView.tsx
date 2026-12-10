'use client';

import {
  DisconnectButton,
  RoomAudioRenderer,
  StartAudio,
  TrackToggle,
  VideoTrack,
  useDataChannel,
  useIsSpeaking,
  useParticipants,
  useRoomContext,
  useTracks,
  useTranscriptions,
} from '@livekit/components-react';
import { type Participant, Track } from 'livekit-client';
import { useEffect, useMemo, useRef, useState } from 'react';

type Role = 'prospect' | 'teammate';
type Notice = { id: number; text: string; tone: 'info' | 'human' | 'calendar' };

const TOPIC = 'metamate';
const enc = new TextEncoder();
const dec = new TextDecoder();

export function CallView({ role }: { role: Role }) {
  const room = useRoomContext();
  const participants = useParticipants();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [action, setAction] = useState('');
  const [agentMode, setAgentMode] = useState<'active' | 'standby'>('active');
  const agent = participants.find(p => p.isAgent);

  const pushNotice = (text: string, tone: Notice['tone'] = 'info') => {
    const id = Date.now() + Math.random();
    setNotices(n => [...n, { id, text, tone }]);
    setTimeout(() => setNotices(n => n.filter(x => x.id !== id)), 12000);
  };

  const { send } = useDataChannel(TOPIC, msg => {
    let data: any;
    try {
      data = JSON.parse(dec.decode(msg.payload));
    } catch {
      return;
    }
    if (data.type === 'action') {
      setAction(data.label);
      setTimeout(() => setAction(a => (a === data.label ? '' : a)), 2500);
    } else if (data.type === 'escalation') {
      if (data.mode === 'live') pushNotice(`Inviting ${data.owner} (${data.role}) to join this call…`, 'human');
      else pushNotice(`${data.owner} (${data.role}) is booked for ${data.when}${data.invite_sent ? '. Invite sent.' : '.'}`, 'calendar');
    } else if (data.type === 'mode') {
      setAgentMode(data.mode);
    } else if (data.type === 'notice') {
      pushNotice(data.text);
    }
  });

  const sendEvent = (payload: object) => send(enc.encode(JSON.stringify(payload)), { reliable: true, topic: TOPIC });

  return (
    <div className="h-full flex flex-col">
      <header className="flex items-center justify-between px-5 py-3 border-b border-zinc-800">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-violet-600 grid place-items-center font-bold">M</div>
          <div>
            <p className="font-semibold leading-tight">MetaMate live demo</p>
            <p className="text-xs text-zinc-400">
              {agent ? (agentMode === 'active' ? 'MetaMate is presenting' : 'MetaMate is on standby: teammate has the floor') : 'Waiting for MetaMate…'}
            </p>
          </div>
        </div>
        <span className="text-xs rounded-full bg-red-500/15 text-red-300 px-3 py-1">● LIVE</span>
      </header>

      <div className="flex-1 min-h-0 grid grid-cols-[1fr_340px]">
        <Stage action={action} />
        <aside className="border-l border-zinc-800 flex flex-col min-h-0">
          <Tiles participants={participants} />
          <Transcript participants={participants} />
          <Controls role={role} agentMode={agentMode} sendEvent={sendEvent} />
        </aside>
      </div>

      <div className="fixed top-16 left-1/2 -translate-x-1/2 space-y-2 z-50">
        {notices.map(n => (
          <div
            key={n.id}
            className={`rounded-xl px-5 py-3 shadow-xl text-sm font-medium ${
              n.tone === 'human' ? 'bg-emerald-600' : n.tone === 'calendar' ? 'bg-amber-600' : 'bg-zinc-800'
            }`}
          >
            {n.text}
          </div>
        ))}
      </div>

      <RoomAudioRenderer />
      <StartAudio label="Click to enable audio" className="fixed bottom-6 left-6 rounded-lg bg-violet-600 px-4 py-2" />
    </div>
  );
}

function Stage({ action }: { action: string }) {
  const screens = useTracks([Track.Source.ScreenShare], { onlySubscribed: true });
  const screen = screens[0];
  return (
    <section className="relative bg-black flex items-center justify-center min-h-0 p-4">
      {screen ? (
        <VideoTrack trackRef={screen} className="max-h-full max-w-full rounded-lg shadow-2xl" />
      ) : (
        <div className="text-zinc-500 text-center">
          <div className="mx-auto mb-4 h-10 w-10 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
          MetaMate is opening the product…
        </div>
      )}
      {action && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-violet-600/90 px-5 py-2 text-sm shadow-lg">
          {action}
        </div>
      )}
    </section>
  );
}

function Tiles({ participants }: { participants: Participant[] }) {
  const cams = useTracks([Track.Source.Camera], { onlySubscribed: false });
  return (
    <div className="grid grid-cols-2 gap-2 p-3 border-b border-zinc-800">
      {participants.map(p => {
        const cam = cams.find(t => t.participant.identity === p.identity && t.publication?.isSubscribed !== false && !t.publication?.isMuted);
        return <Tile key={p.identity} participant={p} cam={cam} />;
      })}
    </div>
  );
}

function Tile({ participant, cam }: { participant: Participant; cam?: ReturnType<typeof useTracks>[number] }) {
  const speaking = useIsSpeaking(participant);
  const isAgent = participant.isAgent;
  const meta = safeMeta(participant.metadata);
  const label = isAgent ? 'MetaMate (AI)' : `${participant.name || participant.identity}${participant.isLocal ? ' (you)' : ''}`;
  const sub = isAgent ? 'Demo agent' : meta.role === 'teammate' ? 'Team' : 'Prospect';
  return (
    <div className={`relative aspect-video rounded-lg overflow-hidden bg-zinc-900 ${speaking ? 'ring-2 ring-violet-500' : ''}`}>
      {cam && cam.publication?.track ? (
        <VideoTrack trackRef={cam as any} className="h-full w-full object-cover" />
      ) : (
        <div className="h-full grid place-items-center">
          <div
            className={`h-12 w-12 rounded-full grid place-items-center font-bold ${
              isAgent ? 'bg-gradient-to-br from-violet-500 to-fuchsia-500' : 'bg-zinc-700'
            } ${speaking && isAgent ? 'mm-speaking' : ''}`}
          >
            {isAgent ? 'M' : (participant.name || '?').slice(0, 1).toUpperCase()}
          </div>
        </div>
      )}
      <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 px-2 py-1">
        <p className="text-xs font-medium truncate">{label}</p>
        <p className="text-[10px] text-zinc-400">{sub}</p>
      </div>
    </div>
  );
}

function Transcript({ participants }: { participants: Participant[] }) {
  const lines = useTranscriptions();
  const end = useRef<HTMLDivElement>(null);
  const names = useMemo(
    () => Object.fromEntries(participants.map(p => [p.identity, p.isAgent ? 'MetaMate' : p.name || p.identity])),
    [participants],
  );
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: 'smooth' });
  }, [lines.length]);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2 text-sm">
      <p className="text-xs uppercase tracking-wider text-zinc-500">Live transcript</p>
      {lines.map(l => {
        const who = names[l.participantInfo.identity] || 'Guest';
        return (
          <div key={l.streamInfo.id}>
            <span className={who === 'MetaMate' ? 'text-violet-300 font-semibold' : 'text-emerald-300 font-semibold'}>{who}: </span>
            <span className="text-zinc-200">{l.text}</span>
          </div>
        );
      })}
      <div ref={end} />
    </div>
  );
}

function Controls({
  role,
  agentMode,
  sendEvent,
}: {
  role: Role;
  agentMode: 'active' | 'standby';
  sendEvent: (p: object) => Promise<void>;
}) {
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
    <div className="border-t border-zinc-800 p-3 space-y-3">
      <form onSubmit={submit} className="flex gap-2">
        <input
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder={role === 'teammate' ? 'Tell MetaMate what to show…' : 'Type a question…'}
          className="flex-1 rounded-lg bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm outline-none focus:border-violet-500"
        />
        <button className="rounded-lg bg-violet-600 px-3 text-sm">Send</button>
      </form>
      <div className="flex flex-wrap gap-2 items-center">
        <TrackToggle source={Track.Source.Microphone} className="lk-button" />
        <TrackToggle source={Track.Source.Camera} className="lk-button" />
        {role === 'prospect' && (
          <button onClick={() => sendEvent({ type: 'request_human' })} className="lk-button">
            Talk to a person
          </button>
        )}
        {role === 'teammate' && agentMode === 'standby' && (
          <button onClick={() => sendEvent({ type: 'handback' })} className="lk-button">
            Hand back to MetaMate
          </button>
        )}
        <DisconnectButton className="lk-disconnect-button">End call</DisconnectButton>
      </div>
    </div>
  );
}

function safeMeta(m?: string): Record<string, string> {
  try {
    return m ? JSON.parse(m) : {};
  } catch {
    return {};
  }
}
