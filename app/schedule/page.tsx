'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  availableProducts,
  createDemoBooking,
  schedulingDates,
  schedulingSlots,
  type AvailableProduct,
  type CreatedBookingResponse,
  type SchedulingDateItem,
  type SchedulingSlotItem,
} from '@/lib/api';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle,
  LinkIcon,
  Logo,
  Shield,
  Spark,
} from '@/components/icons';

const COMMON_TIMEZONES = [
  'UTC',
  'Asia/Calcutta',
  'Asia/Kolkata',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

function formatLocalDateTime(iso: string, tz: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toUTCString();
  }
}

const fieldCls =
  'w-full rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-sm text-white placeholder:text-zinc-500 outline-none transition focus:border-violet-500/70 focus:bg-black/45 focus:ring-4 focus:ring-violet-500/15';

export default function ScheduleDemoPage() {
  const [products, setProducts] = useState<AvailableProduct[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productMode, setProductMode] = useState<'registered' | 'custom'>('registered');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [customUrl, setCustomUrl] = useState('');

  const [timezone, setTimezone] = useState('UTC');
  const [dates, setDates] = useState<SchedulingDateItem[]>([]);
  const [demoDuration, setDemoDuration] = useState(30);
  const [datesLoading, setDatesLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState('');

  const [slots, setSlots] = useState<SchedulingSlotItem[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [requirements, setRequirements] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState<CreatedBookingResponse | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState('');

  const timezoneOptions = useMemo(() => {
    const list = [...COMMON_TIMEZONES];
    if (timezone && !list.includes(timezone)) list.unshift(timezone);
    return Array.from(new Set(list));
  }, [timezone]);

  useEffect(() => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) setTimezone(detected);
    } catch {
      // keep UTC
    }
    setIdempotencyKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `bk-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    );
  }, []);

  useEffect(() => {
    let active = true;
    setProductsLoading(true);
    availableProducts({ limit: 100 })
      .then((res) => {
        if (!active) return;
        const list = res.data || [];
        setProducts(list);
        if (list.length > 0) {
          setSelectedProductId(list[0].id);
          setProductMode('registered');
        } else {
          setProductMode('custom');
        }
      })
      .catch(() => {
        if (!active) return;
        setProductMode('custom');
      })
      .finally(() => {
        if (active) setProductsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadDates = async (tz: string) => {
    setDatesLoading(true);
    setError('');
    try {
      const res = await schedulingDates(tz);
      setDates(res.dates);
      setDemoDuration(res.demo_duration_minutes);
      const firstOpen = res.dates.find((d) => d.available)?.date || '';
      setSelectedDate((prev) => {
        if (prev && res.dates.some((d) => d.date === prev && d.available)) return prev;
        return firstOpen;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load available dates.');
    } finally {
      setDatesLoading(false);
    }
  };

  useEffect(() => {
    loadDates(timezone);
  }, [timezone]);

  const loadSlots = async (d: string, tz: string) => {
    if (!d) {
      setSlots([]);
      setSelectedSlot('');
      return;
    }
    setSlotsLoading(true);
    try {
      const res = await schedulingSlots(d, tz);
      setSlots(res.slots);
      setDemoDuration(res.demo_duration_minutes);
      setSelectedSlot((prev) => (res.slots.some((s) => s.start_at === prev) ? prev : res.slots[0]?.start_at || ''));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load time slots.');
      setSlots([]);
      setSelectedSlot('');
    } finally {
      setSlotsLoading(false);
    }
  };

  useEffect(() => {
    loadSlots(selectedDate, timezone);
  }, [selectedDate, timezone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!customerName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!customerEmail.trim()) {
      setError('Please enter your email address so we can send your secure demo access link.');
      return;
    }
    if (productMode === 'registered' && !selectedProductId) {
      setError('Please select a product or switch to Custom Product URL.');
      return;
    }
    if (productMode === 'custom' && !customUrl.trim()) {
      setError('Please enter a product URL.');
      return;
    }
    if (!selectedSlot) {
      setError('Please select an available date and time slot.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createDemoBooking({
        customer_name: customerName.trim(),
        customer_email: customerEmail.trim(),
        customer_timezone: timezone,
        scheduled_start_at: selectedSlot,
        product_id: productMode === 'registered' ? selectedProductId : null,
        custom_product_url: productMode === 'custom' ? customUrl.trim() : null,
        company_name: companyName.trim() || null,
        phone_number: phoneNumber.trim() || null,
        requirements: requirements.trim() || null,
        idempotency_key: idempotencyKey || null,
      });
      setConfirmation(created);
    } catch (err) {
      const status = (err as Error & { status?: number }).status;
      setError(err instanceof Error ? err.message : 'Could not complete your booking.');
      if (status === 409) {
        loadSlots(selectedDate, timezone);
        loadDates(timezone);
        setIdempotencyKey(`bk-${Date.now()}-${Math.random().toString(36).slice(2)}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openDates = dates.filter((d) => d.available);
  const selectedSlotObj = slots.find((s) => s.start_at === selectedSlot);
  const selectedProductObj = products.find((p) => p.id === selectedProductId);

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#07070d] text-zinc-100 lg:h-screen lg:overflow-hidden">
      {/* MetaMate ambient glows */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-violet-600/25 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-48 right-0 h-[520px] w-[620px] rounded-full bg-indigo-600/20 blur-[130px]" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.025)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />

      {/* Compact Header */}
      <header className="relative z-20 shrink-0 border-b border-white/[.08] bg-[#07070d]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5 text-sm font-semibold text-white">
              <Logo className="h-8 w-8 text-base" />
              <span className="text-base font-semibold tracking-tight">MetaMate</span>
            </Link>
            <span className="hidden rounded-full border border-violet-400/25 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-200 sm:inline-block">
              Demo Scheduling
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium">
            <Link
              href="/explore-products"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-3 py-1.5 text-zinc-200 transition hover:bg-white/[.08]"
            >
              <Spark className="h-3.5 w-3.5 text-violet-300" />
              Explore Products
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-1.5 text-white shadow-md shadow-violet-900/30 transition hover:brightness-110"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Start Demo Now
            </Link>
          </div>
        </div>
      </header>

      {/* Main Horizontal Single-Viewport Body */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-4 sm:px-6 lg:overflow-hidden">
        {confirmation ? (
          <section className="mx-auto w-full max-w-2xl rounded-3xl border border-white/[.09] bg-white/[.04] p-6 shadow-2xl shadow-black/60 backdrop-blur-xl sm:p-7">
            <div className="flex items-center gap-3 text-emerald-400">
              <CheckCircle className="h-8 w-8 shrink-0" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  Booking Confirmed
                </p>
                <h1 className="text-2xl font-semibold text-white">Your MetaMate Demo Is Scheduled</h1>
              </div>
            </div>

            <p className="mt-3 text-sm text-zinc-300">
              No account or login is required. Open your personal access link below or directly from your confirmation
              email when it is time for your live walkthrough.
            </p>

            {confirmation.email_status === 'FAILED' && (
              <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                Your booking is saved and confirmed, but confirmation email delivery failed right now. Save your links
                below — an admin can also resend the email from the Admin Portal.
              </div>
            )}

            <div className="mt-5 grid gap-3 rounded-2xl border border-white/10 bg-black/35 p-4 text-sm sm:grid-cols-2">
              <div>
                <span className="text-[11px] uppercase tracking-wider text-zinc-400">Booking Reference</span>
                <p className="font-mono font-semibold text-violet-200">{confirmation.booking_ref}</p>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-zinc-400">Product</span>
                <p className="font-medium text-white">{confirmation.product_name}</p>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-zinc-400">Scheduled Time</span>
                <p className="font-medium text-white">
                  {formatLocalDateTime(confirmation.scheduled_start_at, confirmation.customer_timezone)}
                </p>
              </div>
              <div>
                <span className="text-[11px] uppercase tracking-wider text-zinc-400">Time Zone & Duration</span>
                <p className="font-medium text-white">
                  {confirmation.customer_timezone} · {confirmation.duration_minutes} min
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href={confirmation.join_path}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 hover:brightness-110"
              >
                Open Demo Access Page
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={confirmation.reschedule_path}
                className="rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/[.08]"
              >
                Reschedule
              </Link>
              <Link
                href={confirmation.cancel_path}
                className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-200 hover:bg-rose-500/20"
              >
                Cancel Booking
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/[.08]"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Home
              </Link>
            </div>
          </section>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="w-full rounded-3xl border border-white/[.08] bg-white/[.035] p-5 shadow-2xl shadow-black/60 backdrop-blur-xl lg:p-6"
          >
            {/* Top Horizontal Title + Trust Pill Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[.07] pb-3.5">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-violet-300">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>Schedule a Live Product Demo</span>
                </div>
                <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-white sm:text-2xl">
                  Pick a product, date, and slot — no account required
                </h1>
              </div>

              <div className="flex items-center gap-2 rounded-2xl border border-violet-400/20 bg-violet-500/10 px-3.5 py-2 text-xs text-violet-200">
                <Shield className="h-4 w-4 shrink-0 text-violet-300" />
                <span>Instant email invite · Join {demoDuration} min demo in 1 click</span>
              </div>
            </div>

            {error && (
              <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
                {error}
              </div>
            )}

            {/* Horizontal Split: Left (Product + Schedule), Right (Details + Confirm) */}
            <div className="mt-4 grid gap-5 lg:grid-cols-[1.15fr_1fr] lg:items-start">
              {/* LEFT PANEL: Product, TZ, Date, Horizontal Slots */}
              <div className="space-y-3.5 rounded-2xl border border-white/[.07] bg-white/[.02] p-4">
                {/* Product Mode + Picker */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-medium text-zinc-300">1. Product to Explore *</label>
                    <div className="flex gap-1.5">
                      {products.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setProductMode('registered')}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                            productMode === 'registered'
                              ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white'
                              : 'border border-white/10 bg-white/[.03] text-zinc-300 hover:bg-white/[.07]'
                          }`}
                        >
                          Registered Products
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setProductMode('custom')}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                          productMode === 'custom'
                            ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white'
                            : 'border border-white/10 bg-white/[.03] text-zinc-300 hover:bg-white/[.07]'
                        }`}
                      >
                        <LinkIcon className="h-3 w-3" />
                        Custom URL
                      </button>
                    </div>
                  </div>

                  {productsLoading ? (
                    <p className="mt-1.5 text-xs text-zinc-400">Loading available products...</p>
                  ) : productMode === 'registered' && products.length > 0 ? (
                    <select
                      value={selectedProductId}
                      onChange={(e) => setSelectedProductId(e.target.value)}
                      className={`${fieldCls} mt-1.5`}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id} className="bg-[#0e0e18] text-zinc-100">
                          {p.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="url"
                      placeholder="https://your-product.example.com"
                      value={customUrl}
                      onChange={(e) => setCustomUrl(e.target.value)}
                      className={`${fieldCls} mt-1.5`}
                    />
                  )}
                </div>

                {/* Time Zone & Preferred Date */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300">2. Time Zone *</label>
                    <select
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className={`${fieldCls} mt-1`}
                    >
                      {timezoneOptions.map((tz) => (
                        <option key={tz} value={tz} className="bg-[#0e0e18] text-zinc-100">
                          {tz}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300">
                      3. Preferred Date * ({demoDuration}m)
                    </label>
                    {datesLoading ? (
                      <div className="mt-1 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs text-zinc-400">
                        Checking availability...
                      </div>
                    ) : openDates.length === 0 ? (
                      <div className="mt-1 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                        No open future dates
                      </div>
                    ) : (
                      <select
                        value={selectedDate}
                        onChange={(e) => setSelectedDate(e.target.value)}
                        className={`${fieldCls} mt-1`}
                      >
                        {dates.map((d) => (
                          <option
                            key={d.date}
                            value={d.date}
                            disabled={!d.available}
                            className="bg-[#0e0e18] text-zinc-100 disabled:text-zinc-500"
                          >
                            {d.date} {d.available ? `(${d.slot_count} slots)` : '(Closed)'}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                {/* Horizontal Grid of Available Time Slots (No Vertical Scroll Needed) */}
                <div>
                  <label className="block text-xs font-medium text-zinc-300">
                    4. Available Time Slots * ({timezone})
                  </label>
                  {slotsLoading ? (
                    <p className="mt-1.5 text-xs text-zinc-400">Loading available slots...</p>
                  ) : slots.length === 0 ? (
                    <div className="mt-1.5 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-xs text-zinc-400">
                      No open slots on this date. Pick another date above.
                    </div>
                  ) : (
                    <div className="mt-1.5 grid max-h-40 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                      {slots.map((slot) => {
                        const active = selectedSlot === slot.start_at;
                        return (
                          <button
                            key={slot.start_at}
                            type="button"
                            onClick={() => setSelectedSlot(slot.start_at)}
                            className={`rounded-xl border px-2.5 py-2 text-left transition ${
                              active
                                ? 'border-violet-400/70 bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/40'
                                : 'border-white/10 bg-black/35 text-zinc-200 hover:border-violet-400/40 hover:bg-white/[.05]'
                            }`}
                          >
                            <div className="text-xs font-semibold tabular-nums">{slot.local_start}</div>
                            <div className={`text-[10px] ${active ? 'text-violet-100' : 'text-zinc-400'}`}>
                              {slot.duration_minutes}m · {slot.remaining_capacity} left
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT PANEL: Customer Contact Info + Selection Summary + CTA */}
              <div className="space-y-3 rounded-2xl border border-white/[.07] bg-white/[.02] p-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Priya Sharma"
                      className={`${fieldCls} mt-1`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@company.com"
                      className={`${fieldCls} mt-1`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300">Company (Optional)</label>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Acme Corp"
                      className={`${fieldCls} mt-1`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300">Phone (Optional)</label>
                    <input
                      type="tel"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      placeholder="+1 555 0100"
                      className={`${fieldCls} mt-1`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300">
                    Questions or Focus Areas (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={requirements}
                    onChange={(e) => setRequirements(e.target.value)}
                    placeholder="Specific workflows or features you want MetaMate AI to walk through..."
                    className={`${fieldCls} mt-1 resize-none`}
                  />
                </div>

                {/* Live Selection Pill */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs text-zinc-300">
                  <span className="truncate font-medium text-white">
                    {productMode === 'registered'
                      ? selectedProductObj?.name || 'Select a product'
                      : customUrl.trim() || 'Custom Product URL'}
                  </span>
                  <span className="text-violet-300">
                    {selectedSlotObj ? `${selectedDate} · ${selectedSlotObj.local_start} (${timezone})` : 'Pick a slot'}
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting || !selectedSlot}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? 'Confirming Booking…' : 'Confirm Scheduled Demo'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
