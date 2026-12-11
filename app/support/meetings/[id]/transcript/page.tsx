'use client';

import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { Banner, fieldClass } from '@/components/AdminFrame';
import { Transcript, supportTranscript } from '@/lib/api';

const FILTERS = ['ALL', 'CUSTOMER', 'AI', 'SUPPORT_PERSON', 'SYSTEM'] as const;

export default function TranscriptPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<Transcript | null>(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('ALL');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    supportTranscript(params.id).then(setData).catch(err => setError(err instanceof Error ? err.message : 'Could not load the transcript'));
  }, [params.id]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (data?.messages || []).filter(message => {
      if (filter !== 'ALL' && message.speaker_type !== filter) return false;
      if (!needle) return true;
      return `${message.speaker_name} ${message.content}`.toLowerCase().includes(needle);
    });
  }, [data, query, filter]);

  function asText() {
    return (data?.messages || []).map(message => {
      const when = message.created_at ? new Date(message.created_at).toLocaleString() : '';
      return `${message.speaker_name} ${when}\n${message.content}`;
    }).join('\n\n');
  }

  function download() {
    const blob = new Blob([asText()], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${data?.customer_name || 'meeting'}-transcript.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copy() {
    await navigator.clipboard.writeText(asText());
    setCopied(true);
  }

  return (
    <SupportFrame title="Transcript">
      <Banner kind="err" text={error} />
      {data && (
        <div className="space-y-4">
          <section className="rounded-xl border border-zinc-800 p-4 text-sm space-y-1">
            <p>{data.product_name} · {data.customer_name}</p>
            <p className="text-zinc-400">{data.support_person} · {data.total_messages} messages · {data.status}</p>
            <p className="text-zinc-500">{data.started_at ? new Date(data.started_at).toLocaleString() : ''}</p>
            {data.participants && data.participants.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2 pt-1">
                {data.participants.map((p, idx) => (
                  <span key={`${p.support_person_id}-${idx}`} className="rounded-full border border-zinc-700 bg-zinc-900 px-2.5 py-0.5 text-xs text-zinc-300">
                    {p.name}{p.department ? ` (${p.department})` : ''} · {p.invitation_status || 'ACCEPTED'}
                  </span>
                ))}
              </div>
            )}
          </section>
          <div className="flex flex-wrap gap-2">
            <input className={fieldClass + ' max-w-xs'} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search transcript" />
            <select className={fieldClass + ' max-w-[180px]'} value={filter} onChange={e => setFilter(e.target.value as typeof filter)}>
              {FILTERS.map(item => <option key={item} value={item}>{item === 'ALL' ? 'All speakers' : item.replace('_', ' ')}</option>)}
            </select>
            <button onClick={copy} className="rounded-lg border border-zinc-700 px-3 text-sm">{copied ? 'Copied' : 'Copy'}</button>
            <button onClick={download} className="rounded-lg border border-zinc-700 px-3 text-sm">Download</button>
          </div>
          {visible.length === 0 && <p className="text-sm text-zinc-500">No messages in this view.</p>}
          <ol className="space-y-3">
            {visible.map(message => (
              <li key={message.id} className={`rounded-xl border p-3 ${tone(message.speaker_type)}`}>
                <p className="text-xs text-zinc-400">{message.speaker_name}{message.created_at ? ` · ${new Date(message.created_at).toLocaleTimeString()}` : ''}</p>
                <p className="mt-1 whitespace-pre-wrap">{message.content}</p>
              </li>
            ))}
          </ol>
        </div>
      )}
    </SupportFrame>
  );
}

function tone(speaker: string) {
  if (speaker === 'CUSTOMER') return 'border-zinc-700 bg-zinc-900';
  if (speaker === 'AI') return 'border-violet-900 bg-violet-950/40';
  if (speaker === 'SUPPORT_PERSON') return 'border-emerald-900 bg-emerald-950/30';
  return 'border-zinc-800 text-zinc-400';
}
