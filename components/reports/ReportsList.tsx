'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import AdminFrame, { Banner, cardClass, fieldClass } from '@/components/AdminFrame';
import { Search } from '@/components/icons';
import {
  adminMeetingTranscript,
  adminReportDetail,
  adminReports,
  downloadMeetingPdf,
  fetchAuthorizedBlob,
  type MeetingReportListItem,
  type MeetingScreenshotItem,
  type ReportScope,
  onboardedProducts,
  type ProductUrl,
  type ReportCommMessage,
  retryMeetingPdf,
  retryMeetingReport,
  type SupportPerson,
  supportPersons,
  teamReportFilters,
} from '@/lib/api';

function StatusPill({ value }: { value: string }) {
  const cls =
    value === 'COMPLETED'
      ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
      : value === 'FAILED'
        ? 'border-red-500/30 bg-red-500/15 text-red-300'
        : value === 'GENERATING'
          ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
          : 'border-zinc-700 bg-zinc-800 text-zinc-300';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${cls}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {value}
    </span>
  );
}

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

  if (failed) return <div className="grid h-44 place-items-center rounded-lg bg-zinc-950 text-xs text-zinc-500">Could not load screenshot</div>;
  if (!blobUrl) return <div className="grid h-44 place-items-center rounded-lg bg-zinc-950 text-xs text-zinc-500">Loading image…</div>;
  return <img src={blobUrl} alt={alt} className="max-h-60 w-full rounded-lg border border-zinc-800 bg-black object-contain" />;
}

export default function ReportsList({ scope = 'admin' }: { scope?: ReportScope }) {
  const isAdmin = scope === 'admin';
  const detailBase = isAdmin ? '/admin/reports' : '/team/reports';
  const [rows, setRows] = useState<MeetingReportListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<Pick<ProductUrl, 'id' | 'name'>[]>([]);
  const [supports, setSupports] = useState<Pick<SupportPerson, 'id' | 'full_name'>[]>([]);

  const [search, setSearch] = useState('');
  const [product, setProduct] = useState('');
  const [customer, setCustomer] = useState('');
  const [status, setStatus] = useState('');
  const [supportPerson, setSupportPerson] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [transcriptModal, setTranscriptModal] = useState<{
    title: string;
    messages: ReportCommMessage[];
  } | null>(null);
  const [shotsModal, setShotsModal] = useState<{
    title: string;
    items: MeetingScreenshotItem[];
  } | null>(null);

  const loadFilters = useCallback(() => {
    const load = isAdmin
      ? Promise.all([onboardedProducts(), supportPersons()])
      : teamReportFilters().then(res => [res.products, res.support_persons] as const);
    load
      .then(([p, s]) => {
        setProducts(p);
        setSupports(s);
      })
      .catch(() => undefined);
  }, [isAdmin]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminReports({
        search,
        product,
        customer,
        status,
        support_person: supportPerson,
        date_from: dateFrom,
        date_to: dateTo,
        page,
        limit: 15,
      }, scope);
      setRows(res.data);
      setTotal(res.total);
      setPages(res.pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load meeting reports');
    } finally {
      setLoading(false);
    }
  }, [customer, dateFrom, dateTo, page, product, scope, search, status, supportPerson]);

  useEffect(() => {
    loadFilters();
  }, [loadFilters]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  async function onDownloadPdf(row: MeetingReportListItem) {
    setError('');
    setBusyId(row.meeting_id);
    try {
      await downloadMeetingPdf(row.meeting_id, row.pdf_file_name, scope);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not download PDF');
    } finally {
      setBusyId('');
    }
  }

  async function onRetryReport(row: MeetingReportListItem) {
    setError('');
    setNotice('');
    setBusyId(row.meeting_id);
    try {
      const res = await retryMeetingReport(row.meeting_id);
      setNotice(
        res.status === 'COMPLETED'
          ? 'Meeting report regenerated cleanly.'
          : res.error_message || `Report status: ${res.status}`,
      );
      await loadReports();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Report retry failed');
    } finally {
      setBusyId('');
    }
  }

  async function onRetryPdf(row: MeetingReportListItem) {
    setError('');
    setNotice('');
    setBusyId(row.meeting_id);
    try {
      const res = await retryMeetingPdf(row.meeting_id);
      setNotice(
        res.pdf_status === 'COMPLETED'
          ? 'PDF generated cleanly.'
          : res.error_message || `PDF status: ${res.pdf_status}`,
      );
      await loadReports();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF retry failed');
    } finally {
      setBusyId('');
    }
  }

  async function openTranscript(row: MeetingReportListItem) {
    setError('');
    try {
      const res = await adminMeetingTranscript(row.meeting_id, scope);
      setTranscriptModal({
        title: `${res.product_name} · ${res.customer_name}`,
        messages: res.messages,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load transcript');
    }
  }

  async function openScreenshots(row: MeetingReportListItem) {
    setError('');
    try {
      const detail = await adminReportDetail(row.meeting_id, scope);
      setShotsModal({
        title: `${detail.product_name} · ${detail.customer_name}`,
        items: detail.screenshots,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load screenshots');
    }
  }

  const ghostBtn =
    'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-white/[.04] px-2 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/20 hover:bg-white/[.08] disabled:opacity-50';
  const filterLabel = 'mb-1 block text-[11px] font-medium uppercase tracking-wider text-zinc-500';

  return (
    <AdminFrame
      scope={scope}
      title="Meeting Reports"
      action={
        <button
          type="button"
          onClick={() => loadReports()}
          className="rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-white/[.08]"
        >
          Refresh
        </button>
      }
    >
      <div className="space-y-5">
        <p className="-mt-3 text-sm text-zinc-400">
          AI-generated demonstration reports, chronological transcripts, Playwright evidence screenshots, and downloadable PDFs.
        </p>

        <Banner kind="err" text={error} />
        <Banner kind="ok" text={notice} />

        {/* Search & Filters */}
        <section className={`${cardClass} grid grid-cols-2 gap-3 p-4 lg:grid-cols-4`}>
          <label className="col-span-2 block">
            <span className={filterLabel}>Search</span>
            <span className="relative block">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                placeholder="Search room, customer, product…"
                className={`${fieldClass} pl-10`}
                value={search}
                onChange={e => {
                  setPage(1);
                  setSearch(e.target.value);
                }}
              />
            </span>
          </label>
          <label className="block">
            <span className={filterLabel}>Product</span>
            <select
              className={fieldClass}
              value={product}
              onChange={e => {
                setPage(1);
                setProduct(e.target.value);
              }}
            >
              <option value="">All products</option>
              {products.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={filterLabel}>Customer</span>
            <input
              placeholder="Filter customer…"
              className={fieldClass}
              value={customer}
              onChange={e => {
                setPage(1);
                setCustomer(e.target.value);
              }}
            />
          </label>
          <label className="block">
            <span className={filterLabel}>Report status</span>
            <select
              className={fieldClass}
              value={status}
              onChange={e => {
                setPage(1);
                setStatus(e.target.value);
              }}
            >
              <option value="">All report statuses</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="GENERATING">GENERATING</option>
              <option value="PENDING">PENDING</option>
              <option value="FAILED">FAILED</option>
            </select>
          </label>
          <label className="block">
            <span className={filterLabel}>Support person</span>
            <select
              className={fieldClass}
              value={supportPerson}
              onChange={e => {
                setPage(1);
                setSupportPerson(e.target.value);
              }}
            >
              <option value="">All support persons</option>
              {supports.map(sp => (
                <option key={sp.id} value={sp.id}>
                  {sp.full_name}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={filterLabel}>From</span>
            <input
              type="date"
              title="Meeting date from"
              className={fieldClass}
              value={dateFrom}
              onChange={e => {
                setPage(1);
                setDateFrom(e.target.value);
              }}
            />
          </label>
          <label className="block">
            <span className={filterLabel}>To</span>
            <input
              type="date"
              title="Meeting date to"
              className={fieldClass}
              value={dateTo}
              onChange={e => {
                setPage(1);
                setDateTo(e.target.value);
              }}
            />
          </label>
        </section>

        {/* Reports Table */}
        <section className={`${cardClass} overflow-x-auto`}>
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="border-b border-white/[.06] text-[11px] uppercase tracking-wider text-zinc-500">
              <tr>
                <th className="px-5 py-3 font-medium">Meeting</th>
                <th className="px-3 py-3 font-medium">Product</th>
                <th className="px-3 py-3 font-medium">Customer</th>
                <th className="px-3 py-3 font-medium">Date &amp; Duration</th>
                <th className="px-3 py-3 font-medium">Support Person</th>
                <th className="px-3 py-3 font-medium">Report</th>
                <th className="px-3 py-3 font-medium">PDF</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-zinc-400">
                    Loading meeting reports…
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-zinc-500">
                    No completed meetings match the current filters.
                  </td>
                </tr>
              )}
              {!loading &&
                rows.map(row => {
                  const isBusy = busyId === row.meeting_id;
                  return (
                    <tr key={row.meeting_id} className="border-b border-white/[.04] align-middle transition last:border-0 hover:bg-white/[.03]">
                      <td className="px-5 py-4">
                        <div className="whitespace-nowrap font-mono text-xs text-zinc-200">{row.room_name}</div>
                        <div className="font-mono text-[11px] text-zinc-500">{row.meeting_id.slice(0, 8)}…</div>
                      </td>
                      <td className="px-3 py-4 font-semibold text-white">{row.product_name}</td>
                      <td className="px-3 py-4">
                        <div className="font-medium text-zinc-100">{row.customer_name}</div>
                        <div className="whitespace-nowrap text-xs text-zinc-500">{row.message_count} msgs · {row.screenshot_count} shots</div>
                      </td>
                      <td className="px-3 py-4">
                        <div className="whitespace-nowrap text-zinc-200">{row.meeting_date || '—'}</div>
                        <div className="text-xs text-zinc-500">{row.duration}</div>
                      </td>
                      <td className="px-3 py-4">
                        {row.support_person_name ? (
                          <span className="text-zinc-200">{row.support_person_name}</span>
                        ) : (
                          <span className="inline-flex whitespace-nowrap rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-200">
                            AI only
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-4">
                        <div className="flex flex-col items-start gap-1">
                          <StatusPill value={row.report_status} />
                          <span className="whitespace-nowrap text-[11px] text-zinc-500">
                            Feedback: {row.feedback_status || 'NOT_SUBMITTED'}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-4">
                        <div className="flex flex-col items-start gap-1">
                          <StatusPill value={row.pdf_status} />
                          <span className="whitespace-nowrap text-[11px] text-zinc-500">
                            {row.pdf_available ? 'Ready to download' : 'Not available'}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="ml-auto grid w-[208px] grid-cols-2 gap-1.5">
                          <Link
                            href={`${detailBase}/${row.meeting_id}`}
                            className="inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 px-2 py-1.5 text-xs font-semibold text-white shadow-md shadow-violet-900/30 transition hover:brightness-110"
                          >
                            View Report
                          </Link>
                          {(isAdmin ? row.pdf_available : row.report_status === 'COMPLETED') ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onDownloadPdf(row)}
                              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
                            >
                              Download PDF
                            </button>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            onClick={() => openTranscript(row)}
                            className={ghostBtn}
                          >
                            Transcript
                          </button>
                          <button
                            type="button"
                            onClick={() => openScreenshots(row)}
                            className={ghostBtn}
                          >
                            Screenshots ({row.screenshot_count})
                          </button>
                          {isAdmin && (row.report_status === 'FAILED' || row.report_status === 'PENDING') && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onRetryReport(row)}
                              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
                            >
                              {isBusy ? 'Working…' : row.report_status === 'PENDING' ? 'Generate' : 'Retry Report'}
                            </button>
                          )}
                          {isAdmin && row.report_status === 'COMPLETED' && row.pdf_status === 'FAILED' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onRetryPdf(row)}
                              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20 disabled:opacity-50"
                            >
                              {isBusy ? 'Working…' : 'Retry PDF'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </section>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-zinc-400">
          <span>
            Showing page <span className="font-medium text-zinc-200">{page}</span> of{' '}
            <span className="font-medium text-zinc-200">{pages}</span> ({total} total ended meetings)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              className="rounded-xl border border-white/10 bg-white/[.03] px-4 py-2 text-sm text-zinc-200 transition hover:bg-white/[.08] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage(p => Math.min(pages, p + 1))}
              className="rounded-xl border border-white/10 bg-white/[.03] px-4 py-2 text-sm text-zinc-200 transition hover:bg-white/[.08] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Transcript Modal */}
      {transcriptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-white/10 bg-[#0d0d18] shadow-2xl shadow-black/60">
            <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-violet-300">Conversation Transcript</p>
                <h3 className="font-semibold text-white">{transcriptModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setTranscriptModal(null)}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/[.08]"
              >
                Close
              </button>
            </div>
            <div className="space-y-2.5 overflow-y-auto p-5 text-sm">
              {transcriptModal.messages.length === 0 ? (
                <p className="text-zinc-500">No conversation messages were recorded.</p>
              ) : (
                transcriptModal.messages.map(m => (
                  <div key={m.seq} className="rounded-xl border border-white/[.06] bg-white/[.03] p-3">
                    <div className="mb-1 flex items-center justify-between text-xs text-zinc-400">
                      <span>
                        <strong className="text-zinc-200">{m.speaker_name}</strong> · {m.speaker_role}
                      </span>
                      <span>#{m.seq}</span>
                    </div>
                    <p className="text-zinc-200">{m.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Screenshots Modal */}
      {shotsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-white/10 bg-[#0d0d18] shadow-2xl shadow-black/60">
            <div className="flex items-center justify-between border-b border-white/[.07] px-5 py-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-violet-300">Demonstration Screenshots</p>
                <h3 className="font-semibold text-white">{shotsModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShotsModal(null)}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-300 transition hover:bg-white/[.08]"
              >
                Close
              </button>
            </div>
            <div className="grid gap-4 overflow-y-auto p-5 sm:grid-cols-2">
              {shotsModal.items.length === 0 ? (
                <p className="col-span-2 text-sm text-zinc-500">No demonstration screenshots are available for this meeting.</p>
              ) : (
                shotsModal.items.map(shot => (
                  <div key={shot.id} className="space-y-2 rounded-xl border border-white/[.06] bg-white/[.03] p-3">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                      <span className="font-semibold text-zinc-200">{shot.feature_name || 'Product Screen'}</span>
                      <span>{shot.category}</span>
                    </div>
                    <ProtectedShotImage src={shot.image_url} alt={shot.feature_name || 'Screenshot'} />
                    <p className="text-xs text-zinc-300">{shot.description}</p>
                    <p className="truncate text-[11px] text-zinc-500">{shot.page_url}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </AdminFrame>
  );
}
