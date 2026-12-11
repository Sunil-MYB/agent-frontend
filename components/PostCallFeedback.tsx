'use client';

import { FormEvent, useEffect, useState } from 'react';
import {
  type CustomerFeedbackSubmission,
  getSessionFeedback,
  skipSessionFeedback,
  submitSessionFeedback,
} from '@/lib/api';

function StarSelector({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string;
  value: number | null;
  onChange: (rating: number) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[.08] bg-white/[.03] px-4 py-3">
      <span className="text-sm font-medium text-zinc-200">{label}</span>
      <div className="flex items-center gap-1" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map(star => {
          const active = value !== null && star <= value;
          return (
            <button
              key={star}
              type="button"
              disabled={disabled}
              aria-label={`${label}: ${star} out of 5`}
              aria-pressed={value === star}
              onClick={() => onChange(star)}
              className={`rounded-lg px-2 py-1 text-lg transition hover:scale-110 disabled:opacity-50 ${
                active ? 'text-amber-400' : 'text-zinc-600 hover:text-zinc-400'
              }`}
            >
              ★
            </button>
          );
        })}
        {value !== null && (
          <span className="ml-1.5 text-xs font-medium text-zinc-400">{value}/5</span>
        )}
      </div>
    </div>
  );
}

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
        <button
          type="button"
          onClick={onRestartDemo}
          className="mt-7 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 hover:brightness-110"
        >
          Start another demo
        </button>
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
        <button
          type="button"
          onClick={onRestartDemo}
          className="mt-7 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 hover:brightness-110"
        >
          Start another demo
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-xl space-y-4 rounded-2xl border border-white/10 bg-[#0d0d18]/95 p-6 shadow-2xl"
    >
      <div className="text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-violet-300">
          Meeting ended
        </p>
        <h2 className="mt-1 text-xl font-semibold text-white">
          How was your {resolvedProduct || 'MetaMate'} demo?
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Share quick feedback (all comments are optional) or skip.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-2.5 text-sm text-red-200">
          {error}
        </div>
      )}

      <div className="space-y-2.5">
        <StarSelector
          label="Overall experience"
          value={overallRating}
          onChange={setOverallRating}
          disabled={submitting || skipping}
        />
        <StarSelector
          label="Demo usefulness"
          value={usefulnessRating}
          onChange={setUsefulnessRating}
          disabled={submitting || skipping}
        />
        <StarSelector
          label="AI Agent experience"
          value={aiRating}
          onChange={setAiRating}
          disabled={submitting || skipping}
        />
        {supportParticipated && (
          <StarSelector
            label={`Support Person experience${supportName ? ` (${supportName})` : ''}`}
            value={supportRating}
            onChange={setSupportRating}
            disabled={submitting || skipping}
          />
        )}
      </div>

      <div className="space-y-3 pt-1">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            What did you like about the demo? (Optional)
          </label>
          <textarea
            rows={2}
            value={likedAboutDemo}
            disabled={submitting || skipping}
            onChange={e => setLikedAboutDemo(e.target.value)}
            placeholder="Share what worked well…"
            className="w-full rounded-xl border border-white/10 bg-white/[.04] px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            What could we improve? (Optional)
          </label>
          <textarea
            rows={2}
            value={improvementSuggestions}
            disabled={submitting || skipping}
            onChange={e => setImprovementSuggestions(e.target.value)}
            placeholder="Any gaps, unclear areas, or suggestions…"
            className="w-full rounded-xl border border-white/10 bg-white/[.04] px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-400">
            Additional comments (Optional)
          </label>
          <textarea
            rows={2}
            value={additionalComments}
            disabled={submitting || skipping}
            onChange={e => setAdditionalComments(e.target.value)}
            placeholder="Anything else you'd like the team to know…"
            className="w-full rounded-xl border border-white/10 bg-white/[.04] px-3.5 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-violet-400 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={handleSkip}
          disabled={submitting || skipping}
          className="rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-zinc-300 hover:bg-white/10 disabled:opacity-50"
        >
          {skipping ? 'Skipping…' : 'Skip feedback'}
        </button>
        <button
          type="submit"
          disabled={submitting || skipping}
          className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 hover:brightness-110 disabled:opacity-50"
        >
          {submitting ? 'Submitting…' : 'Submit Feedback'}
        </button>
      </div>
    </form>
  );
}
