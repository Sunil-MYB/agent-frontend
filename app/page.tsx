'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Eye, EyeOff, Lock, Logo, Monitor, Shield, Spark, UserIcon, UserPlus } from '@/components/icons';
import { type StartBody, startDemo } from '@/lib/api';

const FEATURES = [
  { icon: Monitor, title: 'Real product, live', text: 'MetaMate signs in and walks you through the actual app on a shared screen.' },
  { icon: UserPlus, title: 'Human in one click', text: 'The right person from our team joins the same call when you need them.' },
  { icon: Shield, title: 'Secure by design', text: 'Credentials stay on the server. The AI never sees a password.' },
];

type Form = StartBody;

export default function Home() {
  const router = useRouter();
  const [form, setForm] = useState<Form>({
    name: '', email: '', company: '', interest: '', product_url: '', product_username: '', product_password: '',
  });
  const [needsLogin, setNeedsLogin] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const join = await startDemo(needsLogin ? form : { ...form, product_username: '', product_password: '' });
      sessionStorage.setItem(`mm-join-${join.room}`, JSON.stringify(join));
      router.push(`/call/${join.room}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the demo. Please try again.');
      setBusy(false);
    }
  }

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const input =
    'w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-[15px] text-white placeholder:text-zinc-600 outline-none transition focus:border-violet-500/70 focus:bg-black/40 focus:ring-4 focus:ring-violet-500/15';

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#07070d] lg:h-screen">
      {/* background glow */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-violet-600/25 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-48 right-0 h-[520px] w-[620px] rounded-full bg-indigo-600/20 blur-[130px]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.025)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />

      <div className="relative mx-auto grid h-full max-w-6xl items-center gap-12 px-6 py-8 lg:grid-cols-[1.1fr_1fr] lg:px-10">
        {/* left: brand */}
        <section className="hidden lg:block">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="text-lg font-semibold tracking-tight text-white">MetaMate</span>
            <span className="rounded-full border border-violet-400/30 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-200">
              AI demo agent
            </span>
          </div>

          <h1 className="mt-8 text-5xl font-semibold leading-[1.08] tracking-tight text-white">
            Your demo&apos;s
            <br />
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-indigo-300 bg-clip-text text-transparent">
              best teammate.
            </span>
          </h1>
          <p className="mt-4 max-w-md text-[17px] leading-relaxed text-zinc-400">
            A live, voice-guided walkthrough of the real product, any time of day, with a human one click away.
          </p>

          <div className="mt-8 space-y-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-4 rounded-2xl border border-white/[.06] bg-white/[.025] p-3.5 backdrop-blur">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-medium text-zinc-100">{title}</p>
                  <p className="text-sm text-zinc-400">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* right: start form */}
        <section className="mx-auto w-full max-w-[440px]">
          <div className="mb-6 flex items-center justify-center gap-3 lg:hidden">
            <Logo />
            <span className="text-lg font-semibold text-white">MetaMate</span>
          </div>

          <form
            onSubmit={onSubmit}
            className="rounded-3xl border border-white/[.08] bg-white/[.035] p-6 shadow-2xl shadow-black/50 backdrop-blur-xl"
          >
            <h2 className="text-2xl font-semibold tracking-tight text-white">Start your demo</h2>
            <p className="mt-1 text-sm text-zinc-400">No booking. Your live demo starts straight away.</p>

            <div className="mt-5 space-y-3">
              <Field label="Your name" required>
                <input autoFocus required value={form.name} onChange={set('name')} placeholder="e.g. Priya Sharma" className={input} />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Work email">
                  <input type="email" value={form.email} onChange={set('email')} placeholder="you@company.com" className={input} />
                </Field>
                <Field label="Company">
                  <input value={form.company} onChange={set('company')} placeholder="Company name" className={input} />
                </Field>
              </div>
              <Field label="Product to demo" hint="Any public web app. Leave empty for our default demo.">
                <input
                  value={form.product_url}
                  onChange={set('product_url')}
                  placeholder="https://opensource-demo.orangehrmlive.com"
                  className={input}
                />
              </Field>
              <label className="flex cursor-pointer select-none items-center gap-2 text-[13px] text-zinc-300">
                <input
                  type="checkbox"
                  checked={needsLogin}
                  onChange={e => setNeedsLogin(e.target.checked)}
                  className="h-4 w-4 accent-violet-500"
                />
                This product needs a login
              </label>
              {needsLogin && (
                <div className="grid grid-cols-2 gap-3">
                  <input
                    value={form.product_username}
                    onChange={set('product_username')}
                    placeholder="Demo username"
                    autoComplete="off"
                    className={input}
                  />
                  <div className="relative">
                    <input
                      type={show ? 'text' : 'password'}
                      value={form.product_password}
                      onChange={set('product_password')}
                      placeholder="Demo password"
                      autoComplete="new-password"
                      className={`${input} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShow(v => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-zinc-500 hover:text-zinc-300"
                      aria-label={show ? 'Hide password' : 'Show password'}
                    >
                      {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="col-span-2 -mt-1 flex items-center gap-1.5 text-[11.5px] text-zinc-500">
                    <Lock className="h-3.5 w-3.5 text-emerald-400/80" />
                    Used only to sign in on the server. Never shown to the AI or saved.
                  </p>
                </div>
              )}
              <Field label="What would you like to see?">
                <textarea
                  rows={2}
                  value={form.interest}
                  onChange={set('interest')}
                  placeholder="e.g. leave management, onboarding, reports"
                  className={`${input} resize-none`}
                />
              </Field>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-500/20 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">{error}</div>
            )}

            <button
              disabled={busy}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-3.5 text-[15px] font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110 disabled:cursor-wait disabled:opacity-70"
            >
              {busy ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              ) : (
                <Spark className="h-[18px] w-[18px]" />
              )}
              {busy ? 'Starting your demo…' : 'Start demo now'}
            </button>

            <div className="mt-5 flex items-center gap-2 text-xs text-zinc-500">
              <UserIcon className="h-4 w-4 text-violet-300/80" />
              Best on Chrome with a headset
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-baseline justify-between gap-2 text-[13px] font-medium text-zinc-300">
        <span>
          {label}
          {required && <span className="ml-0.5 text-violet-300">*</span>}
        </span>
        {hint && <span className="truncate text-[11px] font-normal text-zinc-500">{hint}</span>}
      </span>
      {children}
    </label>
  );
}
