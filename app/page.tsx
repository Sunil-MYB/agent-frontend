'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { publicProducts, startDemo } from '@/lib/api';

export default function Home() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', company: '', interest: '', product_slug: '' });
  const [products, setProducts] = useState<{ slug: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    publicProducts().then(setProducts).catch(() => setProducts([]));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const join = await startDemo(form);
      sessionStorage.setItem(`mm-join-${join.room}`, JSON.stringify(join));
      router.push(`/call/${join.room}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the demo');
      setBusy(false);
    }
  }

  const field = (key: keyof typeof form, label: string, type = 'text', required = false) => (
    <label className="block">
      <span className="text-sm text-zinc-400">{label}</span>
      <input
        type={type}
        required={required}
        value={form[key]}
        onChange={e => setForm({ ...form, [key]: e.target.value })}
        className="mt-1 w-full rounded-lg bg-zinc-900 border border-zinc-700 px-3 py-2 outline-none focus:border-violet-500"
      />
    </label>
  );

  return (
    <main className="min-h-screen grid lg:grid-cols-2">
      <section className="flex flex-col justify-center px-10 py-16 bg-gradient-to-br from-[#2b1b7a] via-[#5b3fd6] to-[#7c5cff]">
        <span className="text-xs uppercase tracking-widest opacity-80">MetaMate</span>
        <h1 className="mt-3 text-5xl font-bold leading-tight">Your demo&apos;s best teammate.</h1>
        <p className="mt-5 text-lg opacity-90 max-w-lg">
          Get a live walkthrough of the real product right now, any time of day. Need a person? MetaMate brings the
          right one from our team into the same call.
        </p>
        <ul className="mt-8 space-y-2 opacity-90">
          <li>● Live video call, no booking</li>
          <li>● Real product, shared on screen</li>
          <li>● Ask anything, out loud</li>
        </ul>
      </section>

      <section className="flex items-center justify-center px-8 py-16">
        <form onSubmit={onSubmit} className="w-full max-w-md space-y-4">
          <h2 className="text-2xl font-semibold">Start your demo</h2>
          {products.length > 0 && (
            <label className="block">
              <span className="text-sm text-zinc-400">Product</span>
              <select
                value={form.product_slug}
                onChange={e => setForm({ ...form, product_slug: e.target.value })}
                className="mt-1 w-full rounded-lg bg-zinc-900 border border-zinc-700 px-3 py-2 outline-none focus:border-violet-500"
              >
                <option value="">Default product</option>
                {products.map(p => <option key={p.slug} value={p.slug}>{p.name}</option>)}
              </select>
            </label>
          )}
          {field('name', 'Your name', 'text', true)}
          {field('email', 'Work email', 'email')}
          {field('company', 'Company')}
          <label className="block">
            <span className="text-sm text-zinc-400">What would you like to see?</span>
            <textarea
              rows={3}
              value={form.interest}
              onChange={e => setForm({ ...form, interest: e.target.value })}
              className="mt-1 w-full rounded-lg bg-zinc-900 border border-zinc-700 px-3 py-2 outline-none focus:border-violet-500"
            />
          </label>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <button
            disabled={busy}
            className="w-full rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-60 py-3 font-semibold"
          >
            {busy ? 'Starting…' : 'Start Demo now'}
          </button>
          <p className="text-xs text-zinc-500">Use Chrome with a headset for the best experience.</p>
          <Link href="/admin/login" className="block w-full rounded-lg border border-zinc-700 py-2 text-center text-sm text-zinc-200">
            Admin Login
          </Link>
          <p className="text-xs text-zinc-500">
            <Link href="/team" className="underline">Teammate login</Link>
            {' · '}
            <Link href="/support/login" className="underline">Support login</Link>
          </p>
        </form>
      </section>
    </main>
  );
}
