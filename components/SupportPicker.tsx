'use client';

import { useMemo, useState } from 'react';
import { SupportPerson } from '@/lib/api';
import { fieldClass } from '@/components/AdminFrame';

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
      <input className={fieldClass} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search support persons" />
      {chosen.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {chosen.map(person => (
            <button type="button" key={person.id} onClick={() => toggle(person.id)} className="rounded-full border border-violet-500 bg-violet-600/20 px-3 py-1 text-sm">
              {person.full_name} ×
            </button>
          ))}
        </div>
      )}
      <div className="max-h-56 overflow-auto rounded-lg border border-zinc-800">
        {visible.length === 0 && <p className="p-3 text-sm text-zinc-500">No active support persons match that search.</p>}
        {visible.map(person => (
          <label key={person.id} className="flex items-center gap-3 border-b border-zinc-800 px-3 py-2 last:border-0">
            <input type="checkbox" checked={selected.includes(person.id)} onChange={() => toggle(person.id)} />
            <span>{person.full_name}</span>
            <span className="text-sm text-zinc-500">{person.department} · {person.email}</span>
          </label>
        ))}
      </div>
      {selected.length === 0 && (
        <p className="text-sm text-zinc-500">No support person selected. You can still save this URL.</p>
      )}
    </div>
  );
}
