'use client';

import Link from 'next/link';
import { type ComponentType, type FormEvent, type ReactNode, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Logo, UserIcon } from '@/components/icons';

type IconType = ComponentType<{ className?: string }>;

export type AuthPoint = { icon: IconType; title: string; text: string };

/** Shared split-screen sign-in layout for the admin, support and teammate portals. */
export function AuthShell({
  badge,
  headline,
  accent,
  intro,
  points,
  title,
  subtitle,
  error,
  busy,
  submitLabel,
  onSubmit,
  children,
  links,
}: {
  badge: string;
  headline: string;
  accent: string;
  intro: string;
  points: AuthPoint[];
  title: string;
  subtitle: string;
  error?: string;
  busy?: boolean;
  submitLabel: string;
  onSubmit: (e: FormEvent) => void;
  children: ReactNode;
  links: { href: string; label: string }[];
}) {
  return (
    <main className="relative min-h-screen overflow-x-hidden bg-[#07070d] text-zinc-100">
      <div className="pointer-events-none absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-violet-600/25 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-48 right-0 h-[520px] w-[620px] rounded-full bg-indigo-600/20 blur-[130px]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.025)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />

      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-6 py-6 lg:grid-cols-[1.1fr_1fr] lg:px-10">
        <section className="hidden lg:block">
          <Link href="/" className="inline-flex items-center gap-3">
            <Logo />
            <span className="text-lg font-semibold tracking-tight text-white">MetaMate</span>
            <span className="rounded-full border border-violet-400/30 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-200">
              {badge}
            </span>
          </Link>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.1] tracking-tight text-white xl:text-[44px]">
            {headline}
            <br />
            <span className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-indigo-300 bg-clip-text text-transparent">
              {accent}
            </span>
          </h1>
          <p className="mt-3 max-w-md text-base leading-relaxed text-zinc-400">{intro}</p>
          <div className="mt-6 space-y-2.5">
            {points.map(({ icon: Icon, title: t, text }) => (
              <div
                key={t}
                className="flex items-center gap-3.5 rounded-2xl border border-white/[.06] bg-white/[.025] px-3.5 py-3 backdrop-blur"
              >
                <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-500/15 text-violet-300">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-medium text-zinc-100">{t}</p>
                  <p className="text-sm text-zinc-400">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto w-full max-w-[420px]">
          <div className="mb-6 flex items-center justify-center gap-3 lg:hidden">
            <Logo />
            <span className="text-lg font-semibold text-white">MetaMate</span>
          </div>
          <form
            onSubmit={onSubmit}
            className="rounded-3xl border border-white/[.08] bg-white/[.035] p-7 shadow-2xl shadow-black/50 backdrop-blur-xl"
          >
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-violet-900/40">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight text-white">{title}</h2>
            <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>

            <div className="mt-6 space-y-4">{children}</div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-3 text-[15px] font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
              {busy ? 'Signing in…' : submitLabel}
            </button>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-white/[.06] pt-4 text-xs text-zinc-500">
              {links.map((l, i) => (
                <span key={l.href} className="flex items-center gap-2">
                  {i > 0 && <span>·</span>}
                  <Link href={l.href} className="group inline-flex items-center gap-1 transition hover:text-zinc-200">
                    {l.href === '/' && <ArrowLeft className="h-3.5 w-3.5 transition group-hover:-translate-x-0.5" />}
                    {l.label}
                  </Link>
                </span>
              ))}
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}

const fieldCls =
  'w-full rounded-xl border border-white/10 bg-black/30 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder:text-zinc-600 outline-none transition focus:border-violet-500/70 focus:bg-black/40 focus:ring-4 focus:ring-violet-500/15';

export function EmailField({
  label = 'Email',
  value,
  onChange,
  placeholder = 'you@company.com',
  autoFocus,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-zinc-300">{label}</span>
      <span className="relative block">
        <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input
          type="email"
          required
          autoComplete="username"
          autoFocus={autoFocus}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder}
          className={fieldCls}
        />
      </span>
    </label>
  );
}

export function PasswordField({
  value,
  onChange,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-zinc-300">Password</span>
      <span className="relative block">
        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input
          type={show ? 'text' : 'password'}
          required
          autoComplete="current-password"
          autoFocus={autoFocus}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder="Enter your password"
          className={`${fieldCls} pr-11`}
        />
        <button
          type="button"
          onClick={() => setShow(s => !s)}
          aria-label={show ? 'Hide password' : 'Show password'}
          className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-zinc-500 transition hover:bg-white/[.06] hover:text-zinc-200"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </span>
    </label>
  );
}
