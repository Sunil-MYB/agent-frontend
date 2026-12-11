'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Calendar, Logo, Monitor, Shield, Spark, UserIcon, UserPlus } from '@/components/icons';
import { schedulingServiceStatus, startDemo } from '@/lib/api';

const FEATURES = [
  { icon: Monitor, title: 'Real product, live', text: 'MetaMate signs in and walks you through the actual app on a shared screen.' },
  { icon: UserPlus, title: 'Human in one click', text: 'The right person from our team joins the same call when you need them.' },
  { icon: Shield, title: 'Secure by design', text: 'Credentials stay on the server. The AI never sees a password.' },
];

type Form = { name: string; email: string; company: string; interest: string; product_url: string };
type UrlState = 'empty' | 'valid' | 'invalid';

function validateUrl(raw: string): UrlState {
  const trimmed = raw.trim();
  if (!trimmed) return 'empty';
  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.includes('.')) {
      return 'valid';
    }
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname === 'localhost') {
      return 'valid';
    }
    return 'invalid';
  } catch {
    return 'invalid';
  }
}

export default function Home() {
  const router = useRouter();
  const [form, setForm] = useState<Form>({ name: '', email: '', company: '', interest: '', product_url: '' });
  const [busy, setBusy] = useState(false);
  const [serviceUnavailableMsg, setServiceUnavailableMsg] = useState('');
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [error, setError] = useState('');

  const urlState = useMemo(() => validateUrl(form.product_url), [form.product_url]);

  function saveProspectContext() {
    try {
      sessionStorage.setItem(
        'mm-prospect',
        JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          company: form.company.trim(),
          interest: form.interest.trim(),
        }),
      );
    } catch {
      // ignore storage errors
    }
  }

  function onExploreProducts() {
    saveProspectContext();
    router.push('/explore-products');
  }

  async function checkNowAvailability(): Promise<boolean> {
    setCheckingAvailability(true);
    setServiceUnavailableMsg('');
    try {
      const svc = await schedulingServiceStatus();
      if (!svc.available) {
        setServiceUnavailableMsg(
          svc.reason || 'Live AI demo capacity is currently full. You can schedule a dedicated time slot instead.',
        );
        return false;
      }
      return true;
    } catch {
      return true;
    } finally {
      setCheckingAvailability(false);
    }
  }

  async function onStartDemoNowClick() {
    const ok = await checkNowAvailability();
    if (!ok) return;
    if (urlState === 'empty') {
      onExploreProducts();
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy || urlState !== 'valid') return;
    const ok = await checkNowAvailability();
    if (!ok) return;
    setBusy(true);
    setError('');
    try {
      const join = await startDemo({
        name: form.name.trim() || 'Guest',
        email: form.email.trim(),
        company: form.company.trim(),
        interest: form.interest.trim(),
        product_url: form.product_url.trim(),
      });
      sessionStorage.setItem(`mm-join-${join.room}`, JSON.stringify(join));
      router.push(`/call/${join.room}`);
    } catch (err) {
      setError(
        err instanceof Error && err.message.startsWith('Failed to fetch')
          ? 'Cannot reach the MetaMate server. Is the backend running?'
          : err instanceof Error
            ? err.message
            : 'Could not start the demo. Please try again.',
      );
      setBusy(false);
    }
  }

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const input =
    'w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm [@media(max-height:720px)]:py-2 text-white placeholder:text-zinc-600 outline-none transition focus:border-violet-500/70 focus:bg-black/40 focus:ring-4 focus:ring-violet-500/15';

  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#07070d]">
      {/* background glow */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-violet-600/25 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-48 right-0 h-[520px] w-[620px] rounded-full bg-indigo-600/20 blur-[130px]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.025)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />

      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-6 py-6 lg:grid-cols-[1.1fr_1fr] lg:px-10">
        {/* left: brand */}
        <section className="hidden lg:block">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="text-lg font-semibold tracking-tight text-white">MetaMate</span>
            <span className="rounded-full border border-violet-400/30 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-200">
              AI demo agent
            </span>
          </div>

          <h1 className="mt-6 text-4xl font-semibold leading-[1.08] tracking-tight text-white xl:text-5xl [@media(max-height:720px)]:mt-4 [@media(max-height:720px)]:text-4xl">
            Your demo&apos;s
            <br />
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-indigo-300 bg-clip-text text-transparent">
              best teammate.
            </span>
          </h1>
          <p className="mt-3 max-w-md text-base leading-relaxed text-zinc-400 [@media(max-height:720px)]:mt-2 [@media(max-height:720px)]:text-sm">
            A live, voice-guided walkthrough of the real product, any time of day, with a human one click away.
          </p>

          <div className="mt-6 space-y-2.5 [@media(max-height:720px)]:mt-4">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex items-center gap-3.5 rounded-2xl border border-white/[.06] bg-white/[.025] px-3.5 py-3 backdrop-blur [@media(max-height:720px)]:py-2.5">
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-medium text-zinc-100">{title}</p>
                  <p className="text-sm leading-snug text-zinc-400">{text}</p>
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
            className="rounded-3xl border border-white/[.08] bg-white/[.035] p-6 shadow-2xl shadow-black/50 backdrop-blur-xl [@media(max-height:720px)]:p-5"
          >
            <h2 className="text-2xl font-semibold tracking-tight text-white">Start or schedule your demo</h2>
            <p className="mt-1 text-sm text-zinc-400">
              Start an instant live AI demo now or schedule a demo slot with direct email access.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={checkingAvailability || busy}
                onClick={onStartDemoNowClick}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-2.5 text-xs font-semibold text-white shadow-md shadow-violet-900/30 transition hover:brightness-110 disabled:opacity-60"
              >
                <Spark className="h-3.5 w-3.5" />
                {checkingAvailability ? 'Checking…' : 'Start Demo Now'}
              </button>
              <Link
                href="/schedule"
                className="flex items-center justify-center gap-1.5 rounded-xl border border-violet-400/35 bg-violet-500/15 px-3 py-2.5 text-xs font-semibold text-violet-100 transition hover:bg-violet-500/25"
              >
                <Calendar className="h-3.5 w-3.5" />
                Schedule a Demo
              </Link>
            </div>

            {serviceUnavailableMsg && (
              <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                <p>{serviceUnavailableMsg}</p>
                <Link
                  href="/schedule"
                  className="mt-2 inline-flex items-center gap-1.5 font-semibold text-violet-200 underline hover:text-white"
                >
                  <Calendar className="h-3.5 w-3.5" />
                  Schedule a Demo Instead
                </Link>
              </div>
            )}

            <div className="mt-5 space-y-3 [@media(max-height:720px)]:mt-4">
              <Field label="Product URL">
                <input
                  type="url"
                  value={form.product_url}
                  onChange={set('product_url')}
                  placeholder="https://your-product.example.com"
                  aria-invalid={urlState === 'invalid'}
                  aria-describedby={urlState === 'invalid' ? 'url-validation-error' : undefined}
                  className={`${input} ${urlState === 'invalid' ? 'border-red-500/70 focus:border-red-500' : ''}`}
                />
                {urlState === 'invalid' && (
                  <p id="url-validation-error" className="mt-1.5 text-xs text-red-400">
                    Enter a valid public URL starting with http:// or https://
                  </p>
                )}
              </Field>

              <Field label="Your name" required={urlState === 'valid'}>
                <input
                  autoFocus
                  required={urlState === 'valid'}
                  value={form.name}
                  onChange={set('name')}
                  placeholder="e.g. Priya Sharma"
                  className={input}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Work email">
                  <input type="email" value={form.email} onChange={set('email')} placeholder="you@company.com" className={input} />
                </Field>
                <Field label="Company">
                  <input value={form.company} onChange={set('company')} placeholder="Company name" className={input} />
                </Field>
              </div>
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

            {urlState === 'empty' ? (
              <button
                type="button"
                onClick={onExploreProducts}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-3 text-[15px] font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110"
              >
                <Spark className="h-[18px] w-[18px]" />
                Explore Our Products
              </button>
            ) : (
              <button
                type="submit"
                disabled={busy || urlState === 'invalid'}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-3 text-[15px] font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                ) : (
                  <Spark className="h-[18px] w-[18px]" />
                )}
                {busy ? 'Starting your demo…' : 'Start the Demo'}
              </button>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span className="flex items-center gap-2 text-zinc-500">
                <UserIcon className="h-4 w-4 text-violet-300/80" />
                Best on Chrome with a headset
              </span>
              <div className="flex items-center gap-1.5">
                <Link href="/admin/login" className="rounded-lg border border-white/10 bg-white/[.04] px-2.5 py-1 font-medium text-zinc-200 transition hover:bg-white/[.09]">Admin Login</Link>
                <Link href="/support/login" className="rounded-lg border border-white/10 bg-white/[.04] px-2.5 py-1 font-medium text-zinc-200 transition hover:bg-white/[.09]">Support Login</Link>
                <Link href="/team" className="rounded-lg border border-white/10 bg-white/[.04] px-2.5 py-1 font-medium text-zinc-300 transition hover:bg-white/[.09]">Teammate</Link>
              </div>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-zinc-300">
        {label}
        {required && <span className="ml-0.5 text-violet-300">*</span>}
      </span>
      {children}
    </label>
  );
}
