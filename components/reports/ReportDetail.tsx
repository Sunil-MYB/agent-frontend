'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import AdminFrame, { Banner } from '@/components/AdminFrame';
import {
  adminReportDetail,
  downloadMeetingPdf,
  fetchAuthorizedBlob,
  type MeetingReportDetail,
  type ReportScope,
  retryMeetingPdf,
  retryMeetingReport,
} from '@/lib/api';

function ProtectedShotImage({ src, alt }: { src: string; alt: string }) {
  const [blobUrl, setBlobUrl] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let url = '';
    fetchAuthorizedBlob(src)
      .then(blob => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setBlobUrl(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [src]);

  if (failed) return <div className="grid h-52 place-items-center rounded-lg bg-zinc-950 text-xs text-zinc-500">Screenshot unavailable</div>;
  if (!blobUrl) return <div className="grid h-52 place-items-center rounded-lg bg-zinc-950 text-xs text-zinc-500">Loading screenshot…</div>;
  return <img src={blobUrl} alt={alt} className="max-h-72 w-full rounded-lg border border-zinc-800 bg-black object-contain" />;
}

function ListBlock({ title, items, emptyText = 'Not discussed' }: { title: string; items?: string[]; emptyText?: string }) {
  const clean = (items || []).filter(Boolean);
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">{title}</p>
      {clean.length === 0 ? (
        <p className="text-sm italic text-zinc-500">{emptyText}</p>
      ) : (
        <ul className="list-disc space-y-1 pl-4 text-sm text-zinc-200">
          {clean.map((x, idx) => (
            <li key={idx}>{x}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ReportDetail({ scope = 'admin' }: { scope?: ReportScope }) {
  const isAdmin = scope === 'admin';
  const { meetingId } = useParams<{ meetingId: string }>();
  const [detail, setDetail] = useState<MeetingReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const res = await adminReportDetail(meetingId, scope);
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load meeting report');
    } finally {
      setLoading(false);
    }
  }, [meetingId, scope]);

  useEffect(() => {
    load();
  }, [load]);

  async function onDownload() {
    if (!detail) return;
    setBusy(true);
    setError('');
    try {
      await downloadMeetingPdf(detail.meeting_id, detail.pdf_file_name, scope);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download PDF');
    } finally {
      setBusy(false);
    }
  }

  async function onRetryReport() {
    if (!detail) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await retryMeetingReport(detail.meeting_id);
      setDetail(prev => (prev ? { ...prev, ...updated } : updated));
      setNotice(updated.status === 'COMPLETED' ? 'Report generated.' : updated.error_message || `Status: ${updated.status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Report retry failed');
    } finally {
      setBusy(false);
    }
  }

  async function onRetryPdf() {
    if (!detail) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await retryMeetingPdf(detail.meeting_id);
      setDetail(prev => (prev ? { ...prev, ...updated } : updated));
      setNotice(updated.pdf_status === 'COMPLETED' ? 'PDF generated.' : updated.error_message || `PDF Status: ${updated.pdf_status}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF retry failed');
    } finally {
      setBusy(false);
    }
  }

  const report = detail?.report_data;

  return (
    <AdminFrame scope={scope} title="Meeting Report Detail">
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={isAdmin ? '/admin/reports' : '/team/reports'} className="text-sm text-violet-300 hover:underline">
            ← Back to Meeting Reports
          </Link>
          {detail && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-300">
                Report: <strong>{detail.status}</strong>
              </span>
              <span className="rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-300">
                PDF: <strong>{detail.pdf_status}</strong>
              </span>
              {(isAdmin ? detail.pdf_available : detail.status === 'COMPLETED') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onDownload}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  Download PDF
                </button>
              )}
              {isAdmin && (detail.status === 'FAILED' || detail.status === 'PENDING') && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onRetryReport}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                >
                  {busy ? 'Generating…' : detail.status === 'PENDING' ? 'Generate Report' : 'Retry Report Generation'}
                </button>
              )}
              {isAdmin && detail.status === 'COMPLETED' && detail.pdf_status === 'FAILED' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={onRetryPdf}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                >
                  {busy ? 'Rendering…' : 'Retry PDF Generation'}
                </button>
              )}
            </div>
          )}
        </div>

        <Banner kind="err" text={error || detail?.error_message || ''} />
        <Banner kind="ok" text={notice} />

        {loading && <p className="text-zinc-400">Loading report…</p>}

        {detail && !report && (
          <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
            <h2 className="text-lg font-semibold text-white">
              {detail.product_name} — {detail.customer_name}
            </h2>
            <p className="text-sm text-zinc-400">
              Structured AI report is currently <strong>{detail.status}</strong>. The finalized transcript ({detail.transcript.length} messages)
              and demonstration screenshots ({detail.screenshots.length}) remain preserved below.
            </p>
          </div>
        )}

        {report && (
          <div className="space-y-8">
            {/* A. Meeting Overview */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <h2 className="mb-3 text-lg font-semibold text-white">A. Meeting Overview</h2>
              <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {[
                  ['Meeting ID', report.meeting_overview.meeting_id],
                  ['Product', report.meeting_overview.product_name],
                  ['Customer Name', report.meeting_overview.customer_name],
                  ['Customer Email', report.meeting_overview.customer_email],
                  ['Meeting Date', report.meeting_overview.meeting_date],
                  ['Start Time', report.meeting_overview.meeting_start_time || '—'],
                  ['End Time', report.meeting_overview.meeting_end_time || '—'],
                  ['Duration', report.meeting_overview.meeting_duration],
                  ['Support Person', report.meeting_overview.support_person_name || 'Not involved (AI only)'],
                  ['Meeting Status', report.meeting_overview.meeting_status],
                  ['Report Generated', report.meeting_overview.report_generation_date],
                  ['Room Name', report.meeting_overview.room_name],
                ].map(([label, val]) => (
                  <div key={label} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                    <dt className="text-xs text-zinc-400">{label}</dt>
                    <dd className="mt-0.5 break-all font-medium text-zinc-100">{val}</dd>
                  </div>
                ))}
              </dl>
            </section>

            {/* B. Executive Summary */}
            <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <h2 className="text-lg font-semibold text-white">B. Executive Summary</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Why Customer Joined</p>
                  <p className="mt-1 text-sm text-zinc-200">{report.executive_summary.why_customer_joined}</p>
                </div>
                <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Overall Outcome</p>
                  <p className="mt-1 text-sm text-zinc-200">{report.executive_summary.overall_outcome}</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <ListBlock title="Main Topics Discussed" items={report.executive_summary.main_topics_discussed} />
                <ListBlock title="Product Features Demonstrated" items={report.executive_summary.product_features_demonstrated} emptyText="Not enough information" />
                <ListBlock title="Important Customer Questions" items={report.executive_summary.important_customer_questions} />
                <ListBlock title="Main Explanations Provided" items={report.executive_summary.main_explanations_provided} emptyText="Not enough information" />
              </div>
              <ListBlock title="Not Discussed" items={report.executive_summary.not_discussed} emptyText="None noted" />
            </section>

            {/* C. Chronological Meeting Communication */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <h2 className="mb-3 text-lg font-semibold text-white">C. Chronological Meeting Communication</h2>
              {report.chronological_communication.length === 0 ? (
                <p className="text-sm text-zinc-500">No customer-facing communication was recorded.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-zinc-800 text-left text-sm">
                    <thead className="text-xs uppercase text-zinc-400">
                      <tr>
                        <th className="py-2 pr-3">Seq</th>
                        <th className="py-2 pr-3">Speaker</th>
                        <th className="py-2 pr-3">Role</th>
                        <th className="py-2 pr-3">Communication</th>
                        <th className="py-2">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/70">
                      {report.chronological_communication.map(msg => (
                        <tr key={msg.seq}>
                          <td className="py-2.5 pr-3 font-mono text-xs text-zinc-500">#{msg.seq}</td>
                          <td className="py-2.5 pr-3 font-medium text-white">{msg.speaker_name}</td>
                          <td className="py-2.5 pr-3 text-xs text-violet-300">{msg.speaker_role}</td>
                          <td className="py-2.5 pr-3 text-zinc-200">{msg.text}</td>
                          <td className="py-2.5 text-xs text-zinc-500">
                            {msg.timestamp ? msg.timestamp.slice(0, 19).replace('T', ' ') : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* D. Customer Requirements */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <h2 className="mb-3 text-lg font-semibold text-white">D. Customer Requirements and Interests</h2>
              {report.customer_requirements.length === 0 ? (
                <p className="text-sm text-zinc-500">Not discussed</p>
              ) : (
                <div className="space-y-2">
                  {report.customer_requirements.map((r, i) => (
                    <div key={i} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-sm">
                      <p className="font-medium text-white">{r.description}</p>
                      <p className="mt-1 text-xs text-zinc-400">
                        Feature: {r.related_feature} · Priority: {r.stated_priority} · Refs: {r.conversation_refs.map(n => `#${n}`).join(', ') || '—'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* E. Product Features Demonstrated */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <h2 className="mb-3 text-lg font-semibold text-white">E. Product Features Demonstrated</h2>
              {report.product_features_demonstrated.length === 0 ? (
                <p className="text-sm text-zinc-500">Not enough information</p>
              ) : (
                <div className="space-y-2">
                  {report.product_features_demonstrated.map((f, i) => (
                    <div key={i} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-sm">
                      <p className="font-semibold text-white">{f.feature_name}</p>
                      <p className="mt-1 text-zinc-300">{f.what_was_demonstrated}</p>
                      <p className="mt-1 text-xs text-zinc-400">
                        Question: {f.related_question} · Screenshots: {f.screenshot_refs.length} · Refs: {f.conversation_refs.map(n => `#${n}`).join(', ') || '—'}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* F. Questions and Answers */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <h2 className="mb-3 text-lg font-semibold text-white">F. Questions and Answers</h2>
              {report.questions_and_answers.length === 0 ? (
                <p className="text-sm text-zinc-500">Not discussed</p>
              ) : (
                <div className="space-y-2">
                  {report.questions_and_answers.map((q, i) => (
                    <div key={i} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-white">{q.customer_question}</p>
                        <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-xs text-zinc-300">
                          {q.answered_by} · {q.resolution_status}
                        </span>
                      </div>
                      <p className="mt-1 text-zinc-300">{q.answer_provided}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* G. Support Person Communication & Takeover Timeline (only if involved) */}
            {(report.support_person_communication ||
              (report.support_participants && report.support_participants.length > 0) ||
              (detail?.support_participants && detail.support_participants.length > 0) ||
              (report.meeting_timeline && report.meeting_timeline.length > 0)) && (
              <section className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
                <h2 className="text-lg font-semibold text-white">
                  {report.support_person_communication ? 'G. Support Person Communication & AI Takeover' : 'G. Meeting Handoff Timeline'}
                </h2>
                {report.support_person_communication && (
                  <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-950/60 p-4 text-sm text-zinc-200">
                    <p><strong>Support Person:</strong> {report.support_person_communication.support_person_name}</p>
                    <p><strong>Customer Question / Reason:</strong> {report.support_person_communication.reason_for_assistance}</p>
                    <p><strong>Explanation Provided:</strong> {report.support_person_communication.explanation_provided}</p>
                    <p><strong>Follow-up Clarifications:</strong> {report.support_person_communication.follow_up_clarifications}</p>
                    <p><strong>Question Resolved:</strong> {report.support_person_communication.question_resolved}</p>
                  </div>
                )}
                {(report.support_participants || detail?.support_participants || []).length > 0 && (
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      Participating Support Specialists
                    </p>
                    <div className="space-y-2.5">
                      {(report.support_participants || detail?.support_participants || []).map((sp, idx) => (
                        <div key={`${sp.support_person_id}-${idx}`} className="rounded-lg border border-zinc-800 bg-zinc-900/70 p-3 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-semibold text-white">{sp.name}</span>
                              <span className="ml-2 text-xs text-zinc-400">
                                {[sp.department || sp.role, sp.expertise].filter(Boolean).join(' · ')}
                              </span>
                            </div>
                            <span className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-xs text-zinc-300">
                              {sp.invitation_status || 'ACCEPTED'} · {sp.duration || '—'}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-zinc-400">
                            Invited by: {sp.invited_by || 'MetaMate AI'}
                            {sp.invitation_reason ? ` · Reason: ${sp.invitation_reason}` : ''}
                            {sp.joined_at ? ` · Joined: ${sp.joined_at.slice(0, 19).replace('T', ' ')}` : ''}
                            {sp.left_at ? ` · Left: ${sp.left_at.slice(0, 19).replace('T', ' ')}` : ''}
                          </p>
                          {sp.contribution && (
                            <p className="mt-1.5 text-zinc-200">{sp.contribution}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {(report.meeting_timeline || detail?.meeting_timeline || []).length > 0 && (
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      Support Departure &amp; AI Takeover Timeline
                    </p>
                    <ul className="space-y-1.5 text-sm">
                      {(report.meeting_timeline || detail?.meeting_timeline || []).map((ev, idx) => (
                        <li key={idx} className="flex flex-wrap items-center justify-between gap-2 text-zinc-200">
                          <span>
                            <span className="mr-2 rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-mono text-zinc-300">
                              {ev.event}
                            </span>
                            {ev.label}
                          </span>
                          <span className="text-xs text-zinc-500">
                            {ev.timestamp ? ev.timestamp.slice(0, 19).replace('T', ' ') : ''}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {/* H. Unanswered Questions */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <h2 className="mb-3 text-lg font-semibold text-white">H. Unanswered Questions</h2>
              {report.unanswered_questions.length === 0 ? (
                <p className="text-sm text-zinc-500">None identified from the conversation.</p>
              ) : (
                <div className="space-y-2">
                  {report.unanswered_questions.map((u, i) => (
                    <div key={i} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-sm">
                      <p className="font-medium text-white">{u.question}</p>
                      <p className="mt-1 text-zinc-300">Context: {u.context}</p>
                      <p className="mt-1 text-xs text-zinc-400">
                        Reason: {u.reason_unresolved} · Suggested action: {u.suggested_followup_action}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* I. Customer Feedback */}
            <section className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-white">I. Customer Feedback</h2>
                <span className="rounded-full border border-zinc-700 bg-zinc-950 px-3 py-0.5 text-xs font-medium text-zinc-300">
                  Status: {(report.customer_feedback_submission?.status || detail?.customer_feedback?.status || 'NOT_SUBMITTED')}
                </span>
              </div>

              {(() => {
                const sub = report.customer_feedback_submission || detail?.customer_feedback;
                if (!sub || sub.status !== 'SUBMITTED') {
                  return (
                    <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-4 text-sm text-zinc-400">
                      Customer did not submit feedback.
                    </div>
                  );
                }
                const ratingCards: [string, number | null][] = [
                  ['Overall experience', sub.overall_rating],
                  ['Demo usefulness', sub.demo_usefulness_rating],
                  ['AI Agent experience', sub.ai_experience_rating],
                ];
                if (sub.support_participated) {
                  ratingCards.push(['Support Person experience', sub.support_experience_rating]);
                }
                return (
                  <div className="space-y-3 rounded-lg border border-emerald-500/20 bg-emerald-950/10 p-4">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {ratingCards.map(([label, val]) => (
                        <div key={label} className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                          <p className="text-xs text-zinc-400">{label}</p>
                          <p className="mt-1 text-base font-semibold text-amber-300">
                            {val !== null ? `${val} / 5 ★` : 'Not rated'}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3 text-sm">
                      <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">What Customer Liked</p>
                        <p className="mt-1 text-zinc-200">{sub.liked_about_demo || 'Not provided'}</p>
                      </div>
                      <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">What Could Be Improved</p>
                        <p className="mt-1 text-zinc-200">{sub.improvement_suggestions || 'Not provided'}</p>
                      </div>
                      <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Additional Comments</p>
                        <p className="mt-1 text-zinc-200">{sub.additional_comments || 'Not provided'}</p>
                      </div>
                    </div>
                    {sub.submitted_at && (
                      <p className="text-xs text-zinc-500">Submitted at: {sub.submitted_at}</p>
                    )}
                  </div>
                );
              })()}

              <div className="grid gap-3 sm:grid-cols-2">
                <ListBlock title="Positive Feedback" items={report.customer_feedback.positive_feedback} emptyText="Not enough information" />
                <ListBlock title="Concerns" items={report.customer_feedback.concerns} emptyText="Not enough information" />
                <ListBlock title="Objections" items={report.customer_feedback.objections} emptyText="Not enough information" />
                <ListBlock title="Feature Requests" items={report.customer_feedback.feature_requests} emptyText="Not enough information" />
              </div>
              <ListBlock title="Complaints" items={report.customer_feedback.complaints} emptyText="Not enough information" />
              <p className="text-sm text-zinc-300">Conversation Feedback Note: {report.customer_feedback.summary_note}</p>
            </section>

            {/* J. Follow-up Actions */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <h2 className="mb-3 text-lg font-semibold text-white">J. Follow-up Actions</h2>
              {report.follow_up_actions.length === 0 ? (
                <p className="text-sm text-zinc-500">Not discussed</p>
              ) : (
                <div className="space-y-2">
                  {report.follow_up_actions.map((a, i) => (
                    <div key={i} className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-white">{a.action_description}</p>
                        <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-xs text-zinc-300">
                          {a.responsible_team} · {a.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">
                        Related: {a.related_item} · Priority: {a.priority}
                        {a.assigned_owner ? ` · Owner: ${a.assigned_owner}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* K. Demonstration Screenshots */}
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-5">
              <h2 className="mb-3 text-lg font-semibold text-white">K. Demonstration Screenshots</h2>
              {report.demonstration_screenshots.length === 0 ? (
                <p className="text-sm text-zinc-500">No demonstration screenshots are available for this meeting.</p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {report.demonstration_screenshots.map((shot, i) => (
                    <div key={shot.id} className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span className="font-semibold text-white">
                          #{i + 1} {shot.feature_name || 'Product Screen'}
                        </span>
                        <span>{shot.category} · {shot.captured_by}</span>
                      </div>
                      <ProtectedShotImage src={shot.image_url} alt={shot.feature_name || 'Screenshot'} />
                      <p className="text-sm text-zinc-300">{shot.description}</p>
                      <p className="text-xs text-zinc-500">
                        {shot.captured_at ? shot.captured_at.slice(0, 19).replace('T', ' ') : ''}
                        {shot.transcript_seq ? ` · Conv #${shot.transcript_seq}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </AdminFrame>
  );
}
