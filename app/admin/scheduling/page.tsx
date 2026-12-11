'use client';

import { useEffect, useState } from 'react';
import AdminFrame, { Banner, cardClass, fieldClass, labelClass } from '@/components/AdminFrame';
import {
  adminCancelBooking,
  adminRescheduleBooking,
  adminRetryBookingEmail,
  adminSchedulingBlocks,
  adminSchedulingBookings,
  adminSchedulingConfig,
  createAdminSchedulingBlock,
  deleteAdminSchedulingBlock,
  schedulingDates,
  schedulingSlots,
  updateAdminSchedulingConfig,
  type AdminBookingItem,
  type AdminBookingOverview,
  type SchedulingBlockItem,
  type SchedulingConfigData,
  type SchedulingSlotItem,
} from '@/lib/api';
import { Calendar, Plus, Search } from '@/components/icons';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STATUS_OPTIONS = ['', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];

export default function AdminSchedulingPage() {
  const [tab, setTab] = useState<'bookings' | 'config' | 'blocks'>('bookings');
  const [banner, setBanner] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Bookings state
  const [overview, setOverview] = useState<AdminBookingOverview>({
    total: 0,
    upcoming: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
    no_show: 0,
  });
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [loadingBookings, setLoadingBookings] = useState(true);
  const [selectedBooking, setSelectedBooking] = useState<AdminBookingItem | null>(null);

  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] = useState<AdminBookingItem | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState<SchedulingSlotItem[]>([]);
  const [rescheduleSlot, setRescheduleSlot] = useState('');
  const [rescheduleDates, setRescheduleDates] = useState<string[]>([]);

  // Config state
  const [cfg, setCfg] = useState<SchedulingConfigData | null>(null);
  const [holidayInput, setHolidayInput] = useState('');
  const [savingCfg, setSavingCfg] = useState(false);

  // Blocks state
  const [blocks, setBlocks] = useState<SchedulingBlockItem[]>([]);
  const [blockTitle, setBlockTitle] = useState('');
  const [blockDate, setBlockDate] = useState('');
  const [blockAllDay, setBlockAllDay] = useState(true);
  const [blockStartAt, setBlockStartAt] = useState('');
  const [blockEndAt, setBlockEndAt] = useState('');

  const loadBookings = async () => {
    setLoadingBookings(true);
    try {
      const res = await adminSchedulingBookings({
        search,
        status: statusFilter,
        date: dateFilter,
      });
      setOverview(res.overview);
      setBookings(res.bookings);
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to load bookings' });
    } finally {
      setLoadingBookings(false);
    }
  };

  const loadConfigAndBlocks = async () => {
    try {
      const [c, b] = await Promise.all([adminSchedulingConfig(), adminSchedulingBlocks()]);
      setCfg(c);
      setBlocks(b.blocks);
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to load scheduling configuration' });
    }
  };

  useEffect(() => {
    loadBookings();
  }, [statusFilter, dateFilter]);

  useEffect(() => {
    loadConfigAndBlocks();
  }, []);

  const handleRetryEmail = async (b: AdminBookingItem) => {
    setBanner(null);
    try {
      const res = await adminRetryBookingEmail(b.id);
      setBanner({
        kind: 'ok',
        text: res.booking.already_sent
          ? `Confirmation email was already sent for ${b.booking_ref}.`
          : `Email delivery retried for ${b.booking_ref} (${res.booking.email_status}).`,
      });
      loadBookings();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Email retry failed' });
    }
  };

  const handleCancelBooking = async (b: AdminBookingItem) => {
    setBanner(null);
    try {
      await adminCancelBooking(b.id, 'Cancelled by administrator');
      setBanner({ kind: 'ok', text: `Cancelled booking ${b.booking_ref}.` });
      if (selectedBooking?.id === b.id) setSelectedBooking(null);
      loadBookings();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Cancel failed' });
    }
  };

  const openReschedule = async (b: AdminBookingItem) => {
    setRescheduleTarget(b);
    setRescheduleSlot('');
    try {
      const d = await schedulingDates(b.customer_timezone || 'UTC');
      const avail = d.dates.filter((x) => x.available).map((x) => x.date);
      setRescheduleDates(avail);
      const first = avail[0] || '';
      setRescheduleDate(first);
      if (first) {
        const s = await schedulingSlots(first, b.customer_timezone || 'UTC');
        setRescheduleSlots(s.slots);
        setRescheduleSlot(s.slots[0]?.start_at || '');
      }
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to load reschedule slots' });
    }
  };

  const handleConfirmReschedule = async () => {
    if (!rescheduleTarget || !rescheduleSlot) return;
    try {
      await adminRescheduleBooking(rescheduleTarget.id, {
        new_start_at: rescheduleSlot,
        new_timezone: rescheduleTarget.customer_timezone,
      });
      setBanner({ kind: 'ok', text: `Rescheduled booking ${rescheduleTarget.booking_ref}.` });
      setRescheduleTarget(null);
      loadBookings();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Reschedule failed' });
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cfg) return;
    setSavingCfg(true);
    setBanner(null);
    try {
      const saved = await updateAdminSchedulingConfig({
        working_days: cfg.working_days,
        work_start_time: cfg.work_start_time,
        work_end_time: cfg.work_end_time,
        timezone: cfg.timezone,
        demo_duration_minutes: cfg.demo_duration_minutes,
        buffer_minutes: cfg.buffer_minutes,
        min_advance_minutes: cfg.min_advance_minutes,
        max_advance_days: cfg.max_advance_days,
        max_concurrent_demos: cfg.max_concurrent_demos,
        early_join_minutes: cfg.early_join_minutes,
        late_join_grace_minutes: cfg.late_join_grace_minutes,
        holidays: cfg.holidays,
        reminder_24h_enabled: cfg.reminder_24h_enabled,
        reminder_10m_enabled: cfg.reminder_10m_enabled,
      });
      setCfg(saved);
      setBanner({ kind: 'ok', text: 'Scheduling rules saved.' });
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to save configuration' });
    } finally {
      setSavingCfg(false);
    }
  };

  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    try {
      await createAdminSchedulingBlock({
        title: blockTitle.trim() || 'Blocked Period',
        block_date: blockDate || null,
        is_all_day: blockAllDay,
        start_at: blockAllDay ? null : blockStartAt || null,
        end_at: blockAllDay ? null : blockEndAt || null,
      });
      setBlockTitle('');
      setBlockDate('');
      setBlockStartAt('');
      setBlockEndAt('');
      setBanner({ kind: 'ok', text: 'Blocked period added.' });
      loadConfigAndBlocks();
    } catch (err) {
      setBanner({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to add block' });
    }
  };

  return (
    <AdminFrame title="Demo Scheduling & Bookings">
      {banner && <Banner kind={banner.kind} text={banner.text} />}

      {/* Overview Stats */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ['Total', overview.total],
          ['Upcoming', overview.upcoming],
          ['In Progress', overview.in_progress],
          ['Completed', overview.completed],
          ['Cancelled', overview.cancelled],
          ['No-Show', overview.no_show],
        ].map(([lbl, val]) => (
          <div key={String(lbl)} className={`${cardClass} p-4`}>
            <div className="text-xs uppercase tracking-wider text-zinc-500">{lbl}</div>
            <div className="mt-1 text-2xl font-semibold text-zinc-900">{val}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        {[
          ['bookings', 'Bookings'],
          ['config', 'Availability Settings'],
          ['blocks', 'Holidays & Blocked Dates'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id as 'bookings' | 'config' | 'blocks')}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === id
                ? 'bg-zinc-900 text-white'
                : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'bookings' && (
        <div className="space-y-4">
          <div className={`${cardClass} flex flex-wrap items-center gap-3 p-4`}>
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') loadBookings();
                }}
                placeholder="Search customer, email, product, or ref..."
                className={`${fieldClass} pl-9`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${fieldClass} w-auto`}
            >
              {STATUS_OPTIONS.map((st) => (
                <option key={st || 'all'} value={st}>
                  {st || 'All Statuses'}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className={`${fieldClass} w-auto`}
            />
            <button
              type="button"
              onClick={loadBookings}
              className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Search
            </button>
          </div>

          <div className={`${cardClass} overflow-x-auto`}>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Scheduled Time</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loadingBookings ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                      Loading bookings...
                    </td>
                  </tr>
                ) : bookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-zinc-500">
                      No matching bookings found.
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-zinc-50/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">{b.booking_ref}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-900">{b.customer_name}</div>
                        <div className="text-xs text-zinc-500">{b.customer_email}</div>
                      </td>
                      <td className="px-4 py-3 text-zinc-700">{b.product_name}</td>
                      <td className="px-4 py-3 text-xs text-zinc-700">
                        <div>{new Date(b.scheduled_start_at).toLocaleString()}</div>
                        <div className="text-zinc-500">
                          {b.customer_timezone} ({b.duration_minutes}m)
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-800">
                          {b.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={
                            b.email_status === 'FAILED'
                              ? 'font-medium text-rose-600'
                              : b.email_status === 'SENT'
                              ? 'text-emerald-700'
                              : 'text-amber-700'
                          }
                        >
                          {b.email_status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedBooking(b)}
                            className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100"
                          >
                            Details
                          </button>
                          {b.email_status !== 'SENT' && b.status !== 'CANCELLED' && (
                            <button
                              type="button"
                              onClick={() => handleRetryEmail(b)}
                              className="rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                            >
                              Retry Email
                            </button>
                          )}
                          {(b.status === 'CONFIRMED' || b.status === 'NO_SHOW') && (
                            <button
                              type="button"
                              onClick={() => openReschedule(b)}
                              className="rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium hover:bg-zinc-100"
                            >
                              Reschedule
                            </button>
                          )}
                          {b.status === 'CONFIRMED' && (
                            <button
                              type="button"
                              onClick={() => handleCancelBooking(b)}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'config' && cfg && (
        <form onSubmit={handleSaveConfig} className={`${cardClass} space-y-5 p-6`}>
          <div>
            <span className={labelClass}>Working Days</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {DAY_NAMES.map((name, idx) => {
                const active = cfg.working_days.includes(idx);
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() =>
                      setCfg({
                        ...cfg,
                        working_days: active
                          ? cfg.working_days.filter((d) => d !== idx)
                          : [...cfg.working_days, idx].sort(),
                      })
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                      active ? 'bg-zinc-900 text-white' : 'border border-zinc-200 bg-white text-zinc-700'
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={labelClass}>Work Start Time (HH:MM)</label>
              <input
                type="text"
                value={cfg.work_start_time}
                onChange={(e) => setCfg({ ...cfg, work_start_time: e.target.value })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Work End Time (HH:MM)</label>
              <input
                type="text"
                value={cfg.work_end_time}
                onChange={(e) => setCfg({ ...cfg, work_end_time: e.target.value })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Operating Time Zone</label>
              <input
                type="text"
                value={cfg.timezone}
                onChange={(e) => setCfg({ ...cfg, timezone: e.target.value })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Demo Duration (min)</label>
              <input
                type="number"
                value={cfg.demo_duration_minutes}
                onChange={(e) => setCfg({ ...cfg, demo_duration_minutes: Number(e.target.value) })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Buffer Between Demos (min)</label>
              <input
                type="number"
                value={cfg.buffer_minutes}
                onChange={(e) => setCfg({ ...cfg, buffer_minutes: Number(e.target.value) })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Max Concurrent Demos</label>
              <input
                type="number"
                value={cfg.max_concurrent_demos}
                onChange={(e) => setCfg({ ...cfg, max_concurrent_demos: Number(e.target.value) })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Min Advance Notice (min)</label>
              <input
                type="number"
                value={cfg.min_advance_minutes}
                onChange={(e) => setCfg({ ...cfg, min_advance_minutes: Number(e.target.value) })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Max Advance Window (days)</label>
              <input
                type="number"
                value={cfg.max_advance_days}
                onChange={(e) => setCfg({ ...cfg, max_advance_days: Number(e.target.value) })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Early Join Window (min)</label>
              <input
                type="number"
                value={cfg.early_join_minutes}
                onChange={(e) => setCfg({ ...cfg, early_join_minutes: Number(e.target.value) })}
                className={fieldClass}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={cfg.reminder_24h_enabled}
                onChange={(e) => setCfg({ ...cfg, reminder_24h_enabled: e.target.checked })}
              />
              <span>Send 24-hour reminder email</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={cfg.reminder_10m_enabled}
                onChange={(e) => setCfg({ ...cfg, reminder_10m_enabled: e.target.checked })}
              />
              <span>Send 10-minute reminder email</span>
            </label>
          </div>

          <div>
            <label className={labelClass}>Configured Holidays</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {cfg.holidays.map((h) => (
                <span
                  key={h}
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3 py-1 text-xs"
                >
                  {h}
                  <button
                    type="button"
                    onClick={() => setCfg({ ...cfg, holidays: cfg.holidays.filter((x) => x !== h) })}
                    className="text-rose-600"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                type="date"
                value={holidayInput}
                onChange={(e) => setHolidayInput(e.target.value)}
                className={`${fieldClass} w-auto`}
              />
              <button
                type="button"
                onClick={() => {
                  if (holidayInput && !cfg.holidays.includes(holidayInput)) {
                    setCfg({ ...cfg, holidays: [...cfg.holidays, holidayInput].sort() });
                    setHolidayInput('');
                  }
                }}
                className="rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium"
              >
                Add Holiday
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingCfg}
            className="rounded-xl bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {savingCfg ? 'Saving...' : 'Save Scheduling Rules'}
          </button>
        </form>
      )}

      {tab === 'blocks' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form onSubmit={handleCreateBlock} className={`${cardClass} space-y-4 p-6`}>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Plus className="h-4 w-4" />
              <span>Block Date or Time Range</span>
            </div>
            <div>
              <label className={labelClass}>Label / Reason</label>
              <input
                type="text"
                required
                value={blockTitle}
                onChange={(e) => setBlockTitle(e.target.value)}
                placeholder="Company Holiday or Maintenance"
                className={fieldClass}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={blockAllDay}
                onChange={(e) => setBlockAllDay(e.target.checked)}
              />
              <span>All-day block</span>
            </label>
            {blockAllDay ? (
              <div>
                <label className={labelClass}>Date</label>
                <input
                  type="date"
                  required
                  value={blockDate}
                  onChange={(e) => setBlockDate(e.target.value)}
                  className={fieldClass}
                />
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Start (ISO UTC)</label>
                  <input
                    type="datetime-local"
                    required
                    value={blockStartAt}
                    onChange={(e) => setBlockStartAt(e.target.value)}
                    className={fieldClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>End (ISO UTC)</label>
                  <input
                    type="datetime-local"
                    required
                    value={blockEndAt}
                    onChange={(e) => setBlockEndAt(e.target.value)}
                    className={fieldClass}
                  />
                </div>
              </div>
            )}
            <button
              type="submit"
              className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Add Blocked Period
            </button>
          </form>

          <div className={`${cardClass} p-6`}>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Calendar className="h-4 w-4" />
              <span>Active Blocked Periods</span>
            </div>
            {blocks.length === 0 ? (
              <p className="mt-4 text-sm text-zinc-500">No blocked dates configured.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {blocks.map((blk) => (
                  <div
                    key={blk.id}
                    className="flex items-center justify-between rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
                  >
                    <div>
                      <div className="font-medium">{blk.title}</div>
                      <div className="text-xs text-zinc-500">
                        {blk.is_all_day
                          ? `All day on ${blk.block_date}`
                          : `${blk.start_at} → ${blk.end_at}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteAdminSchedulingBlock(blk.id);
                        loadConfigAndBlocks();
                      }}
                      className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs text-rose-700 hover:bg-rose-50"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Details Modal */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-w-lg w-full rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Booking {selectedBooking.booking_ref}</h2>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="text-sm text-zinc-500 hover:text-zinc-900"
              >
                Close
              </button>
            </div>
            <dl className="mt-4 grid gap-2 text-sm">
              <div><dt className="text-xs text-zinc-500">Customer</dt><dd>{selectedBooking.customer_name} ({selectedBooking.customer_email})</dd></div>
              {selectedBooking.company_name && <div><dt className="text-xs text-zinc-500">Company</dt><dd>{selectedBooking.company_name}</dd></div>}
              {selectedBooking.phone_number && <div><dt className="text-xs text-zinc-500">Phone</dt><dd>{selectedBooking.phone_number}</dd></div>}
              <div><dt className="text-xs text-zinc-500">Product</dt><dd>{selectedBooking.product_name} {selectedBooking.custom_product_url ? `(${selectedBooking.custom_product_url})` : ''}</dd></div>
              <div><dt className="text-xs text-zinc-500">Requirements</dt><dd>{selectedBooking.requirements || '—'}</dd></div>
              <div><dt className="text-xs text-zinc-500">Email Status</dt><dd>{selectedBooking.email_status} (attempts: {selectedBooking.email_attempts}){selectedBooking.email_error ? ` — ${selectedBooking.email_error}` : ''}</dd></div>
              <div><dt className="text-xs text-zinc-500">Reschedule History</dt><dd>{selectedBooking.reschedule_history.length} change(s)</dd></div>
            </dl>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold">Reschedule {rescheduleTarget.booking_ref}</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Time zone: {rescheduleTarget.customer_timezone}
            </p>
            <div className="mt-4 space-y-3">
              <select
                value={rescheduleDate}
                onChange={async (e) => {
                  const d = e.target.value;
                  setRescheduleDate(d);
                  const s = await schedulingSlots(d, rescheduleTarget.customer_timezone || 'UTC');
                  setRescheduleSlots(s.slots);
                  setRescheduleSlot(s.slots[0]?.start_at || '');
                }}
                className={fieldClass}
              >
                {rescheduleDates.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <select
                value={rescheduleSlot}
                onChange={(e) => setRescheduleSlot(e.target.value)}
                className={fieldClass}
              >
                {rescheduleSlots.map((s) => (
                  <option key={s.start_at} value={s.start_at}>{s.label}</option>
                ))}
              </select>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="rounded-xl border border-zinc-200 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rescheduleSlot}
                onClick={handleConfirmReschedule}
                className="rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                Save New Slot
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminFrame>
  );
}
