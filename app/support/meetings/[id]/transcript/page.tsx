'use client';

import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import SupportFrame from '@/components/SupportFrame';
import { Banner, cardClass, fieldClass } from '@/components/AdminFrame';
import { Search } from '@/components/icons';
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

  const btn =
    'rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-white/[.08]';

  return (
    <SupportFrame title="Transcript">
      <div className="space-y-4">
        <Banner kind="err" text={error} />
        {data && (
          <>
            <section className={`${cardClass} flex flex-wrap items-center justify-between gap-4 p-5`}>
              <div>
                <p className="text-lg font-semibold text-white">
                  {data.product_name} <span className="text-zinc-500">·</span> {data.customer_name}
                </p>
                <p className="mt-0.5 text-sm text-zinc-400">
                  {data.support_person} · {data.total_messages} messages
                  {data.started_at ? ` · ${new Date(data.started_at).toLocaleString()}` : ''}
                </p>
                {data.participants && data.participants.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {data.participants.map((p, idx) => (
                      <span
                        key={`${p.support_person_id}-${idx}`}
                        className="rounded-full border border-white/10 bg-white/[.04] px-2.5 py-0.5 text-xs text-zinc-300"
                      >
                        {p.name}{p.department ? ` (${p.department})` : ''} · {p.invitation_status || 'ACCEPTED'}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <span className="rounded-full border border-white/10 bg-white/[.05] px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-300">
                {data.status}
              </span>
            </section>

            <div className="flex flex-wrap gap-2">
              <label className="relative block w-full max-w-xs">
                <span className="sr-only">Search transcript</span>
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input className={`${fieldClass} pl-10`} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search transcript" />
              </label>
              <select className={`${fieldClass} max-w-[180px]`} value={filter} onChange={e => setFilter(e.target.value as typeof filter)}>
                {FILTERS.map(item => <option key={item} value={item}>{item === 'ALL' ? 'All speakers' : item.replace('_', ' ')}</option>)}
              </select>
              <button onClick={copy} className={btn}>{copied ? 'Copied' : 'Copy'}</button>
              <button onClick={download} className={btn}>Download</button>
            </div>

            <section className={`${cardClass} p-5`}>
              {visible.length === 0 && <p className="py-6 text-center text-sm text-zinc-500">No messages in this view.</p>}
              <ol className="space-y-3">
                {visible.map(message => {
                  const mine = message.speaker_type === 'CUSTOMER';
                  return (
                    <li key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[78%] rounded-2xl border px-4 py-2.5 ${tone(message.speaker_type)}`}>
                        <p className="text-[11px] font-medium text-zinc-400">
                          {message.speaker_name}
                          {message.created_at ? ` · ${new Date(message.created_at).toLocaleTimeString()}` : ''}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-zinc-100">{message.content}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          </>
        )}
      </div>
    </SupportFrame>
  );
}

function tone(speaker: string) {
  if (speaker === 'CUSTOMER') return 'border-white/10 bg-white/[.05]';
  if (speaker === 'AI') return 'border-violet-500/25 bg-violet-500/10';
  if (speaker === 'SUPPORT_PERSON') return 'border-emerald-500/25 bg-emerald-500/10';
  return 'border-white/[.06] bg-transparent text-zinc-400';
}
