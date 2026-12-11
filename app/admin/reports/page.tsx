'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import AdminFrame, { Banner, fieldClass } from '@/components/AdminFrame';
import {
  adminMeetingTranscript,
  adminReportDetail,
  adminReports,
  downloadMeetingPdf,
  fetchAuthorizedBlob,
  type MeetingReportListItem,
  type MeetingScreenshotItem,
  onboardedProducts,
  type ProductUrl,
  type ReportCommMessage,
  retryMeetingPdf,
  retryMeetingReport,
  type SupportPerson,
  supportPersons,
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
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${cls}`}>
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

export default function AdminReportsPage() {
  const [rows, setRows] = useState<MeetingReportListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<ProductUrl[]>([]);
  const [supports, setSupports] = useState<SupportPerson[]>([]);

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
    Promise.all([onboardedProducts(), supportPersons()])
      .then(([p, s]) => {
        setProducts(p);
        setSupports(s);
      })
      .catch(() => undefined);
  }, []);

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
      });
      setRows(res.data);
      setTotal(res.total);
      setPages(res.pages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load meeting reports');
    } finally {
      setLoading(false);
    }
  }, [customer, dateFrom, dateTo, page, product, search, status, supportPerson]);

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
      await downloadMeetingPdf(row.meeting_id, row.pdf_file_name);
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
      const res = await adminMeetingTranscript(row.meeting_id);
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
      const detail = await adminReportDetail(row.meeting_id);
      setShotsModal({
        title: `${detail.product_name} · ${detail.customer_name}`,
        items: detail.screenshots,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load screenshots');
    }
  }

  return (
    <AdminFrame title="Meeting Reports">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-zinc-400">
              AI-generated demonstration reports, chronological transcripts, Playwright evidence screenshots, and downloadable PDFs.
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadReports()}
            className="rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-sm text-zinc-200 hover:bg-zinc-800"
          >
            Refresh
          </button>
        </div>

        <Banner kind="err" text={error} />
        <Banner kind="ok" text={notice} />

        {/* Search & Filters */}
        <section className="grid gap-3 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 sm:grid-cols-2 lg:grid-cols-6">
          <input
            placeholder="Search room, customer, product…"
            className={fieldClass}
            value={search}
            onChange={e => {
              setPage(1);
              setSearch(e.target.value);
            }}
          />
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
          <input
            placeholder="Filter customer…"
            className={fieldClass}
            value={customer}
            onChange={e => {
              setPage(1);
              setCustomer(e.target.value);
            }}
          />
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
          <div className="flex gap-2">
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
          </div>
        </section>

        {/* Reports Table */}
        <section className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900/40">
          <table className="min-w-full divide-y divide-zinc-800 text-left text-sm">
            <thead className="bg-zinc-900/80 text-xs uppercase tracking-wider text-zinc-400">
              <tr>
                <th className="px-4 py-3">Meeting</th>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Date &amp; Duration</th>
                <th className="px-4 py-3">Support Person</th>
                <th className="px-4 py-3">Report</th>
                <th className="px-4 py-3">PDF</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/80">
              {loading && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-zinc-400">
                    Loading meeting reports…
                  </td>
                </tr>
              )}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-zinc-500">
                    No completed meetings match the current filters.
                  </td>
                </tr>
              )}
              {!loading &&
                rows.map(row => {
                  const isBusy = busyId === row.meeting_id;
                  return (
                    <tr key={row.meeting_id} className="hover:bg-zinc-900/60">
                      <td className="px-4 py-3 font-mono text-xs text-zinc-300">
                        <div>{row.room_name}</div>
                        <div className="text-[11px] text-zinc-500">{row.meeting_id.slice(0, 8)}…</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-white">{row.product_name}</td>
                      <td className="px-4 py-3 text-zinc-200">
                        <div>{row.customer_name}</div>
                        <div className="text-xs text-zinc-500">{row.message_count} msgs · {row.screenshot_count} shots</div>
                      </td>
                      <td className="px-4 py-3 text-zinc-300">
                        <div>{row.meeting_date || '—'}</div>
                        <div className="text-xs text-zinc-500">{row.duration}</div>
                      </td>
                      <td className="px-4 py-3 text-zinc-300">
                        {row.support_person_name || <span className="text-zinc-500">AI only</span>}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <StatusPill value={row.report_status} />
                          <span className="text-[11px] text-zinc-500">
                            Feedback: {row.feedback_status || 'NOT_SUBMITTED'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <StatusPill value={row.pdf_status} />
                          <span className="text-[11px] text-zinc-500">
                            {row.pdf_available ? 'Ready to download' : 'Not available'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Link
                            href={`/admin/reports/${row.meeting_id}`}
                            className="rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-violet-500"
                          >
                            View Report
                          </Link>
                          {row.pdf_available && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onDownloadPdf(row)}
                              className="rounded-lg bg-emerald-600/20 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-600/30 disabled:opacity-50"
                            >
                              Download PDF
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openTranscript(row)}
                            className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
                          >
                            Transcript
                          </button>
                          <button
                            type="button"
                            onClick={() => openScreenshots(row)}
                            className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
                          >
                            Screenshots ({row.screenshot_count})
                          </button>
                          {(row.report_status === 'FAILED' || row.report_status === 'PENDING') && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onRetryReport(row)}
                              className="rounded-lg bg-amber-600/20 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-600/30 disabled:opacity-50"
                            >
                              {isBusy ? 'Working…' : row.report_status === 'PENDING' ? 'Generate' : 'Retry Report'}
                            </button>
                          )}
                          {row.report_status === 'COMPLETED' && row.pdf_status === 'FAILED' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onRetryPdf(row)}
                              className="rounded-lg bg-amber-600/20 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-600/30 disabled:opacity-50"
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
        <div className="flex items-center justify-between text-sm text-zinc-400">
          <span>
            Showing page {page} of {pages} ({total} total ended meetings)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage(p => Math.max(1, p - 1))}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-zinc-200 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage(p => Math.min(pages, p + 1))}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-zinc-200 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Transcript Modal */}
      {transcriptModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-zinc-700 bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
              <div>
                <p className="text-xs uppercase tracking-wider text-violet-300">Conversation Transcript</p>
                <h3 className="font-semibold text-white">{transcriptModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setTranscriptModal(null)}
                className="rounded-lg border border-zinc-700 px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
              >
                Close
              </button>
            </div>
            <div className="space-y-2.5 overflow-y-auto p-5 text-sm">
              {transcriptModal.messages.length === 0 ? (
                <p className="text-zinc-500">No conversation messages were recorded.</p>
              ) : (
                transcriptModal.messages.map(m => (
                  <div key={m.seq} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl border border-zinc-700 bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
              <div>
                <p className="text-xs uppercase tracking-wider text-violet-300">Demonstration Screenshots</p>
                <h3 className="font-semibold text-white">{shotsModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShotsModal(null)}
                className="rounded-lg border border-zinc-700 px-3 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
              >
                Close
              </button>
            </div>
            <div className="grid gap-4 overflow-y-auto p-5 sm:grid-cols-2">
              {shotsModal.items.length === 0 ? (
                <p className="col-span-2 text-sm text-zinc-500">No demonstration screenshots are available for this meeting.</p>
              ) : (
                shotsModal.items.map(shot => (
                  <div key={shot.id} className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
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
