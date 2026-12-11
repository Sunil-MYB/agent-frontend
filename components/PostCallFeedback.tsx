'use client';

import Link from 'next/link';
import { FormEvent, useEffect, useState } from 'react';
import {
  type CustomerFeedbackSubmission,
  getSessionFeedback,
  skipSessionFeedback,
  submitSessionFeedback,
} from '@/lib/api';
import { ArrowLeft } from '@/components/icons';

function DoneActions({ onRestartDemo }: { onRestartDemo: () => void }) {
  return (
    <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
      <Link
        href="/"
        className="group inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-5 py-3 text-sm font-medium text-zinc-200 transition hover:bg-white/[.09]"
      >
        <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" />
        Back to Home
      </Link>
      <button
        type="button"
        onClick={onRestartDemo}
        className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 hover:brightness-110"
      >
        Start another demo
      </button>
    </div>
  );
}

const RATING_WORDS = ['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'];

function StarSelector({
  label,
  hint,
  value,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  value: number | null;
  onChange: (rating: number) => void;
  disabled?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value;
  return (
    <div className="rounded-xl border border-white/[.08] bg-white/[.03] px-4 py-3 transition hover:border-white/[.14]">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm font-medium text-zinc-100">{label}</span>
        <span className={`text-xs font-medium ${shown ? 'text-amber-300' : 'text-zinc-500'}`}>
          {shown ? `${RATING_WORDS[shown]} · ${shown}/5` : hint || 'Tap to rate'}
        </span>
      </div>
      <div
        className="mt-1.5 flex items-center gap-1"
        role="radiogroup"
        aria-label={label}
        onMouseLeave={() => setHover(null)}
      >
        {[1, 2, 3, 4, 5].map(star => {
          const active = shown !== null && star <= shown;
          return (
            <button
              key={star}
              type="button"
              disabled={disabled}
              aria-label={`${label}: ${star} out of 5`}
              aria-pressed={value === star}
              onMouseEnter={() => setHover(star)}
              onClick={() => onChange(star)}
              className={`rounded-md px-1 text-2xl leading-none transition hover:scale-110 disabled:opacity-50 ${
                active ? 'text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,.45)]' : 'text-zinc-700'
              }`}
            >
              ★
            </button>
          );
        })}
      </div>
    </div>
  );
}

const inputCls =
  'w-full resize-none rounded-xl border border-white/10 bg-white/[.04] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 transition focus:border-violet-400 focus:bg-white/[.06] focus:outline-none focus:ring-4 focus:ring-violet-500/15';

export default function PostCallFeedback({
  sessionId,
  guestToken,
  productName,
  onRestartDemo,
}: {
  sessionId: string;
  guestToken: string;
  productName?: string | null;
  onRestartDemo: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [supportParticipated, setSupportParticipated] = useState(false);
  const [supportName, setSupportName] = useState<string | null>(null);
  const [resolvedProduct, setResolvedProduct] = useState(productName || '');
  const [doneState, setDoneState] = useState<CustomerFeedbackSubmission | null>(null);

  const [overallRating, setOverallRating] = useState<number | null>(null);
  const [usefulnessRating, setUsefulnessRating] = useState<number | null>(null);
  const [aiRating, setAiRating] = useState<number | null>(null);
  const [supportRating, setSupportRating] = useState<number | null>(null);
  const [likedAboutDemo, setLikedAboutDemo] = useState('');
  const [improvementSuggestions, setImprovementSuggestions] = useState('');
  const [additionalComments, setAdditionalComments] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getSessionFeedback(sessionId, guestToken)
      .then(ctx => {
        if (!active) return;
        setSupportParticipated(ctx.support_participated);
        setSupportName(ctx.support_person_name);
        if (ctx.product_name) setResolvedProduct(ctx.product_name);
        if (ctx.feedback.status === 'SUBMITTED' || ctx.feedback.status === 'SKIPPED') {
          setDoneState(ctx.feedback);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [guestToken, sessionId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting || skipping) return;
    setError('');

    const hasAnyRating =
      overallRating !== null ||
      usefulnessRating !== null ||
      aiRating !== null ||
      supportRating !== null;
    const hasAnyText =
      likedAboutDemo.trim() !== '' ||
      improvementSuggestions.trim() !== '' ||
      additionalComments.trim() !== '';

    if (!hasAnyRating && !hasAnyText) {
      setError('Please select at least one rating or add a comment, or click Skip feedback.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitSessionFeedback(sessionId, guestToken, {
        overall_rating: overallRating,
        demo_usefulness_rating: usefulnessRating,
        ai_experience_rating: aiRating,
        support_experience_rating: supportParticipated ? supportRating : null,
        liked_about_demo: likedAboutDemo.trim() || null,
        improvement_suggestions: improvementSuggestions.trim() || null,
        additional_comments: additionalComments.trim() || null,
      });
      setDoneState(res.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your feedback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSkip() {
    if (submitting || skipping) return;
    setError('');
    setSkipping(true);
    try {
      const res = await skipSessionFeedback(sessionId, guestToken);
      setDoneState(res.feedback);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not skip feedback. Please try again.');
    } finally {
      setSkipping(false);
    }
  }

  if (loading) {
    return (
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0d0d18]/90 p-8 text-center">
        <p className="text-sm text-zinc-400">Closing session…</p>
      </div>
    );
  }

  if (doneState?.status === 'SUBMITTED') {
    return (
      <div className="w-full max-w-lg rounded-2xl border border-emerald-400/25 bg-[#0d0d18]/95 p-8 text-center shadow-2xl">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-500/20 text-2xl text-emerald-300">
          ✓
        </div>
        <h2 className="mt-4 text-2xl font-semibold text-white">Thank you for your feedback!</h2>
        <p className="mt-2 text-sm text-zinc-400">
          Your review for {resolvedProduct || 'the MetaMate demo'} has been recorded in the session summary.
        </p>
        <DoneActions onRestartDemo={onRestartDemo} />
      </div>
    );
  }

  if (doneState?.status === 'SKIPPED') {
    return (
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#0d0d18]/95 p-8 text-center shadow-2xl">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-violet-500/20 text-2xl">
          👋
        </div>
        <h2 className="mt-4 text-2xl font-semibold text-white">Thanks for joining!</h2>
        <p className="mt-2 text-sm text-zinc-400">
          Hope the {resolvedProduct || 'product'} demo helped. Anyone from our team that you asked for will follow up with you.
        </p>
        <DoneActions onRestartDemo={onRestartDemo} />
      </div>
    );
  }

  const busy = submitting || skipping;

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-5xl overflow-hidden rounded-3xl border border-white/10 bg-[#0d0d18]/95 shadow-2xl shadow-violet-950/30 backdrop-blur"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.07] px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-lg shadow-lg shadow-violet-900/40">
            ✓
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-violet-300">Meeting ended</p>
            <h2 className="text-lg font-semibold text-white">How was your {resolvedProduct || 'MetaMate'} demo?</h2>
          </div>
        </div>
        <p className="text-xs text-zinc-400">Takes 30 seconds. Everything is optional.</p>
      </div>

      {error && (
        <div className="mx-6 mt-4 rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-2.5 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="grid gap-6 px-6 py-5 md:grid-cols-2">
        <section>
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">Rate your experience</h3>
          <div className="space-y-2.5">
            <StarSelector label="Overall experience" value={overallRating} onChange={setOverallRating} disabled={busy} />
            <StarSelector label="Demo usefulness" value={usefulnessRating} onChange={setUsefulnessRating} disabled={busy} />
            <StarSelector label="AI agent experience" value={aiRating} onChange={setAiRating} disabled={busy} />
            {supportParticipated && (
              <StarSelector
                label={`Teammate experience${supportName ? ` (${supportName})` : ''}`}
                value={supportRating}
                onChange={setSupportRating}
                disabled={busy}
              />
            )}
          </div>
        </section>

        <section className="flex flex-col">
          <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-500">Tell us more</h3>
          <div className="flex flex-1 flex-col gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-400">What did you like?</span>
              <textarea
                rows={2}
                value={likedAboutDemo}
                disabled={busy}
                onChange={e => setLikedAboutDemo(e.target.value)}
                placeholder="Share what worked well…"
                className={inputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-400">What could we improve?</span>
              <textarea
                rows={2}
                value={improvementSuggestions}
                disabled={busy}
                onChange={e => setImprovementSuggestions(e.target.value)}
                placeholder="Any gaps, unclear areas, or suggestions…"
                className={inputCls}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-400">Anything else?</span>
              <textarea
                rows={2}
                value={additionalComments}
                disabled={busy}
                onChange={e => setAdditionalComments(e.target.value)}
                placeholder="Anything else you'd like the team to know…"
                className={inputCls}
              />
            </label>
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[.07] bg-white/[.02] px-6 py-4">
        <p className="text-xs text-zinc-500">Your feedback goes to the team in the session summary.</p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSkip}
            disabled={busy}
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/10 disabled:opacity-50"
          >
            {skipping ? 'Skipping…' : 'Skip feedback'}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110 disabled:opacity-50"
          >
            {submitting ? 'Submitting…' : 'Submit Feedback'}
          </button>
        </div>
      </div>
    </form>
  );
}
