'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Logo, Monitor, Spark, UserPlus } from '@/components/icons';
import { type AvailableProduct, availableProducts, startDemo } from '@/lib/api';

type ProspectContext = { name: string; email: string; company: string; interest: string };

const EMPTY_PROSPECT: ProspectContext = { name: '', email: '', company: '', interest: '' };

const INTEREST_CHIPS = ['Quick overview', 'Key features', 'Reports & analytics', 'Pricing & plans'];

const fieldCls =
  'w-full rounded-xl border border-white/10 bg-white/[.04] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none transition focus:border-violet-500/70 focus:bg-white/[.07] focus:ring-4 focus:ring-violet-500/15';

function readSavedProspect(): ProspectContext {
  if (typeof window === 'undefined') return EMPTY_PROSPECT;
  try {
    const raw = sessionStorage.getItem('mm-prospect');
    if (!raw) return EMPTY_PROSPECT;
    const parsed = JSON.parse(raw) as Partial<ProspectContext>;
    return {
      name: parsed.name || '',
      email: parsed.email || '',
      company: parsed.company || '',
      interest: parsed.interest || '',
    };
  } catch {
    return EMPTY_PROSPECT;
  }
}

export default function ExploreProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<AvailableProduct[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startingProduct, setStartingProduct] = useState<AvailableProduct | null>(null);
  const [promptProduct, setPromptProduct] = useState<AvailableProduct | null>(null);
  const [prospect, setProspect] = useState<ProspectContext>(EMPTY_PROSPECT);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setProspect(readSavedProspect());
  }, []);

  useEffect(() => {
    if (!promptProduct) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPromptProduct(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [promptProduct]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await availableProducts({
        search: debouncedSearch,
        category: selectedCategory,
        page: 1,
        limit: 24,
      });
      setProducts(res.data || []);
      setTotal(res.total || 0);
      setCategories(res.categories || []);
    } catch (err) {
      setError(
        err instanceof Error && err.message.startsWith('Failed to fetch')
          ? 'Cannot reach the MetaMate server. Is the backend running?'
          : err instanceof Error
            ? err.message
            : 'Could not load available products.',
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, selectedCategory]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  async function launchProductDemo(product: AvailableProduct, info: ProspectContext) {
    if (startingProduct) return;
    setStartingProduct(product);
    setError('');
    try {
      const join = await startDemo({
        name: info.name.trim() || 'Guest',
        email: info.email.trim(),
        company: info.company.trim(),
        interest: info.interest.trim(),
        product_id: product.id,
      });
      const payload = { ...join, product_name: join.product_name || product.name };
      sessionStorage.setItem(`mm-join-${join.room}`, JSON.stringify(payload));
      router.push(`/call/${join.room}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the demo. Please try again.');
      setStartingProduct(null);
    }
  }

  function handleSelectProduct(product: AvailableProduct) {
    if (startingProduct) return;
    if (prospect.name.trim()) {
      launchProductDemo(product, prospect);
      return;
    }
    setPromptProduct(product);
  }

  function onPromptSubmit(e: FormEvent) {
    e.preventDefault();
    if (!promptProduct || !prospect.name.trim() || startingProduct) return;
    try {
      sessionStorage.setItem('mm-prospect', JSON.stringify(prospect));
    } catch {
      // ignore storage errors
    }
    const target = promptProduct;
    setPromptProduct(null);
    launchProductDemo(target, prospect);
  }

  return (
    <div className="min-h-screen bg-[#07070d] text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/[.08] bg-[#07070d]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5 focus:outline-none focus:ring-2 focus:ring-violet-500 rounded-xl">
              <Logo className="h-9 w-9 text-base" />
              <span className="text-lg font-semibold tracking-tight text-white">MetaMate</span>
            </Link>
            <span className="hidden rounded-full border border-violet-400/25 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-200 sm:inline-block">
              Product Gallery
            </span>
          </div>

          <div className="order-3 w-full sm:order-2 sm:max-w-md sm:flex-1">
            <label htmlFor="product-search" className="sr-only">
              Search products
            </label>
            <input
              id="product-search"
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search products by name or description…"
              className="w-full rounded-full border border-white/10 bg-white/[.04] px-4 py-2 text-sm text-white placeholder:text-zinc-500 outline-none transition focus:border-violet-500/70 focus:bg-white/[.07] focus:ring-4 focus:ring-violet-500/15"
            />
          </div>

          <div className="order-2 sm:order-3">
            <Link
              href="/"
              className="group inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3.5 py-2 text-sm font-medium text-zinc-200 transition hover:bg-white/[.09]"
            >
              <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" />
              Back to Home
            </Link>
          </div>
        </div>

        {categories.length > 0 && (
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 pb-3 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setSelectedCategory('')}
              className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-medium transition ${
                selectedCategory === ''
                  ? 'bg-violet-600 text-white'
                  : 'border border-white/10 bg-white/[.04] text-zinc-300 hover:bg-white/[.08]'
              }`}
            >
              All
            </button>
            {categories.map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat === selectedCategory ? '' : cat)}
                className={`shrink-0 rounded-full px-3.5 py-1 text-xs font-medium transition ${
                  selectedCategory === cat
                    ? 'bg-violet-600 text-white'
                    : 'border border-white/10 bg-white/[.04] text-zinc-300 hover:bg-white/[.08]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Explore Our Products</h1>
            <p className="mt-1 text-sm text-zinc-400">
              Pick any product to launch an interactive, live AI-guided demo right away.
            </p>
          </div>
          {!loading && !error && (
            <p className="text-xs text-zinc-500">
              {total} {total === 1 ? 'product' : 'products'} available
            </p>
          )}
        </div>

        {/* Preparing Banner */}
        {startingProduct && (
          <div
            role="status"
            aria-live="polite"
            className="mb-6 flex items-center gap-3 rounded-2xl border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-sm text-violet-100"
          >
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-violet-300/40 border-t-violet-200" />
            <span>Preparing your live demo for <strong>{startingProduct.name}</strong>…</span>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-red-500/25 bg-red-500/10 px-5 py-4">
            <div>
              <p className="font-medium text-red-200">Unable to load products</p>
              <p className="text-sm text-red-300/90">{error}</p>
            </div>
            <button
              type="button"
              onClick={loadProducts}
              className="rounded-xl bg-red-500/20 px-4 py-2 text-sm font-medium text-red-100 transition hover:bg-red-500/30"
            >
              Retry
            </button>
          </div>
        )}

        {/* Loading Skeletons */}
        {loading ? (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="overflow-hidden rounded-2xl border border-white/[.07] bg-white/[.03] animate-pulse">
                <div className="aspect-video w-full bg-white/[.06]" />
                <div className="space-y-3 p-4">
                  <div className="h-4 w-2/3 rounded bg-white/[.08]" />
                  <div className="h-3 w-full rounded bg-white/[.05]" />
                  <div className="h-3 w-4/5 rounded bg-white/[.05]" />
                  <div className="h-9 w-full rounded-xl bg-white/[.07]" />
                </div>
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-3xl border border-white/[.08] bg-white/[.025] px-6 py-16 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-violet-500/15 text-violet-300">
              <Monitor className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-white">No active products found</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
              {debouncedSearch || selectedCategory
                ? 'Try clearing your search or category filter, or enter a product URL directly on the home page.'
                : 'No products are currently active in MetaMate. You can still enter a product URL on the home page.'}
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              {(debouncedSearch || selectedCategory) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setSelectedCategory('');
                  }}
                  className="rounded-xl border border-white/10 bg-white/[.05] px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-white/[.1]"
                >
                  Clear filters
                </button>
              )}
              <Link
                href="/"
                className="rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:brightness-110"
              >
                Back to Home
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map(product => {
              const isStarting = startingProduct?.id === product.id;
              const showImage = Boolean(product.thumbnailUrl) && !brokenThumbs[product.id];
              return (
                <article
                  key={product.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-white/[.08] bg-white/[.03] transition duration-200 hover:-translate-y-0.5 hover:border-violet-500/40 hover:bg-white/[.05] hover:shadow-xl hover:shadow-violet-950/30"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectProduct(product)}
                    disabled={Boolean(startingProduct)}
                    aria-label={`Watch demo for ${product.name}`}
                    className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-[#1d1447] via-[#2f1e78] to-[#121324] text-left focus:outline-none focus:ring-2 focus:ring-inset focus:ring-violet-400"
                  >
                    {showImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.thumbnailUrl}
                        alt={product.name}
                        onError={() => setBrokenThumbs(prev => ({ ...prev, [product.id]: true }))}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
                        <div className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-violet-200">
                          <Monitor className="h-6 w-6" />
                        </div>
                        <span className="line-clamp-1 text-xs font-medium text-violet-200/80">{product.name}</span>
                      </div>
                    )}
                    {product.category && (
                      <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-black/65 px-2.5 py-0.5 text-[11px] font-medium text-zinc-100 backdrop-blur">
                        {product.category}
                      </span>
                    )}
                    <span className="absolute bottom-3 right-3 rounded-md bg-black/70 px-2 py-0.5 text-[11px] font-medium text-zinc-200 backdrop-blur">
                      Live AI Demo
                    </span>
                  </button>

                  <div className="flex flex-1 flex-col p-4">
                    <h2 className="line-clamp-1 text-base font-semibold text-white">{product.name}</h2>
                    <p className="mt-1.5 line-clamp-2 flex-1 text-sm leading-relaxed text-zinc-400">
                      {product.description || 'Interactive live walkthrough of the real product.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleSelectProduct(product)}
                      disabled={Boolean(startingProduct)}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isStarting ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      ) : (
                        <Spark className="h-4 w-4" />
                      )}
                      {isStarting ? 'Starting Demo…' : 'Watch Demo'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Start-demo modal (never asks for URL or product login) */}
      {promptProduct && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="start-selected-demo-title"
          onClick={e => {
            if (e.target === e.currentTarget) setPromptProduct(null);
          }}
          className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/75 px-4 py-6 backdrop-blur-md"
        >
          <form
            onSubmit={onPromptSubmit}
            className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-white/10 bg-[#0d0d18] shadow-2xl shadow-violet-950/40"
          >
            <div className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-violet-600/25 blur-[90px]" />

            <div className="relative flex items-center gap-4 border-b border-white/[.07] px-6 py-5">
              <div className="h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-[#1d1447] via-[#2f1e78] to-[#121324]">
                {promptProduct.thumbnailUrl && !brokenThumbs[promptProduct.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={promptProduct.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full w-full place-items-center text-violet-200">
                    <Monitor className="h-6 w-6" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                    Live AI demo
                  </span>
                  {promptProduct.category && (
                    <span className="rounded-full border border-white/10 bg-white/[.05] px-2 py-0.5 text-[11px] text-zinc-300">
                      {promptProduct.category}
                    </span>
                  )}
                </div>
                <h2 id="start-selected-demo-title" className="mt-1 truncate text-xl font-semibold text-white">
                  Start your {promptProduct.name} demo
                </h2>
                <p className="text-sm text-zinc-400">MetaMate will greet you by name and tailor the walkthrough.</p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPromptProduct(null)}
                className="grid h-9 w-9 shrink-0 place-items-center self-start rounded-full text-zinc-400 transition hover:bg-white/[.08] hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="relative grid gap-4 px-6 py-5 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Your name <span className="text-violet-300">*</span>
                </span>
                <input
                  autoFocus
                  required
                  value={prospect.name}
                  onChange={e => setProspect({ ...prospect, name: e.target.value })}
                  placeholder="e.g. Priya Sharma"
                  className={fieldCls}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">Work email</span>
                <input
                  type="email"
                  value={prospect.email}
                  onChange={e => setProspect({ ...prospect, email: e.target.value })}
                  placeholder="you@company.com"
                  className={fieldCls}
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">Company</span>
                <input
                  value={prospect.company}
                  onChange={e => setProspect({ ...prospect, company: e.target.value })}
                  placeholder="Your company"
                  className={fieldCls}
                />
              </label>
              <div className="sm:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-zinc-300">What would you like to see?</span>
                <textarea
                  rows={2}
                  value={prospect.interest}
                  onChange={e => setProspect({ ...prospect, interest: e.target.value })}
                  placeholder="e.g. How leave approvals work for managers"
                  className={`${fieldCls} resize-none`}
                />
                <div className="mt-2 flex flex-wrap gap-2">
                  {INTEREST_CHIPS.map(chip => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setProspect({ ...prospect, interest: chip })}
                      className={`rounded-full border px-3 py-1 text-xs transition ${
                        prospect.interest === chip
                          ? 'border-violet-400/60 bg-violet-500/20 text-violet-100'
                          : 'border-white/10 bg-white/[.04] text-zinc-300 hover:border-white/20 hover:bg-white/[.08]'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative grid grid-cols-3 gap-3 px-6 pb-5">
              {[
                { icon: <Monitor className="h-4 w-4" />, title: 'Live screen share', text: 'The real product, not slides' },
                { icon: <Spark className="h-4 w-4" />, title: 'Ask anything', text: 'Talk or type during the demo' },
                { icon: <UserPlus className="h-4 w-4" />, title: 'Human on demand', text: 'Bring in our team anytime' },
              ].map(step => (
                <div key={step.title} className="rounded-xl border border-white/[.07] bg-white/[.025] p-3">
                  <div className="grid h-7 w-7 place-items-center rounded-lg bg-violet-500/15 text-violet-300">{step.icon}</div>
                  <p className="mt-2 text-xs font-semibold text-zinc-100">{step.title}</p>
                  <p className="text-[11px] leading-snug text-zinc-500">{step.text}</p>
                </div>
              ))}
            </div>

            <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-white/[.07] bg-white/[.02] px-6 py-4">
              <p className="text-xs text-zinc-500">Allow microphone access when your browser asks.</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setPromptProduct(null)}
                  className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-zinc-300 transition hover:bg-white/[.06]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!prospect.name.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-900/40 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Spark className="h-4 w-4" />
                  Start live demo
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
