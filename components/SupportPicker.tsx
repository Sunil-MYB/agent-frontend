'use client';

import { useMemo, useState } from 'react';
import { SupportPerson } from '@/lib/api';
import { fieldClass } from '@/components/AdminFrame';
import { Search } from '@/components/icons';

export default function SupportPicker({
  people, selected, onChange,
}: {
  people: SupportPerson[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState('');
  const chosen = people.filter(person => selected.includes(person.id));
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return people.filter(person => {
      const hay = `${person.full_name} ${person.email} ${person.department || ''}`.toLowerCase();
      return !needle || hay.includes(needle);
    });
  }, [people, query]);

  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter(item => item !== id) : [...selected, id]);
  }

  return (
    <div className="space-y-3">
      <div className="space-y-3 rounded-2xl border border-white/[.08] bg-white/[.02] p-3">
      <label className="relative block">
        <span className="sr-only">Search support persons</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input className={`${fieldClass} pl-10`} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search support persons" />
      </label>
      {chosen.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chosen.map(person => (
            <button type="button" key={person.id} onClick={() => toggle(person.id)} className="rounded-full border border-violet-500/40 bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-100 transition hover:bg-violet-500/25">
              {person.full_name} ×
            </button>
          ))}
        </div>
      )}
      <div className="max-h-56 overflow-auto rounded-xl border border-white/[.06] bg-black/20">
        {visible.length === 0 && <p className="p-4 text-center text-sm text-zinc-500">No active support persons match that search.</p>}
        {visible.map(person => (
          <label key={person.id} className="flex cursor-pointer items-center gap-3 border-b border-white/[.05] px-3.5 py-2.5 transition last:border-0 hover:bg-white/[.03]">
            <input type="checkbox" className="h-4 w-4 accent-violet-500" checked={selected.includes(person.id)} onChange={() => toggle(person.id)} />
            <span className="text-sm font-medium text-zinc-100">{person.full_name}</span>
            <span className="text-sm text-zinc-500">{person.department} · {person.email}</span>
          </label>
        ))}
      </div>
      </div>
      {selected.length === 0 && (
        <p className="text-xs text-zinc-500">No support person selected. You can still save this URL.</p>
      )}
    </div>
  );
}
