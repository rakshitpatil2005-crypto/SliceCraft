import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Filter, Leaf, Search, SlidersHorizontal, X } from 'lucide-react';
import type { MenuQuery } from '@shared/types';
import { cn } from '@/lib/cn';
import { useMenu } from '@/lib/query';
import { useFavoriteToggle } from '@/hooks/useFavorites';
import { MenuCard } from '@/components/menu/MenuCard';
import { Button, Field, Input, Select, Badge } from '@/components/ui/primitives';
import { CardGridSkeleton, EmptyState, ErrorState } from '@/components/ui/feedback';
import { Reveal } from '@/components/motion';

const SORTS: { value: NonNullable<MenuQuery['sort']>; label: string }[] = [
  { value: 'popular', label: 'Most popular' },
  { value: 'rating', label: 'Top rated' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
];

export default function Menu() {
  const [params, setParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(params.get('search') ?? '');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const favorites = useFavoriteToggle();

  const category = params.get('category') ?? 'all';
  const diet = (params.get('diet') as MenuQuery['diet']) ?? 'all';
  const sort = (params.get('sort') as MenuQuery['sort']) ?? 'popular';
  const page = Number(params.get('page') ?? 1);
  const maxPrice = Number(params.get('maxPrice') ?? 0);

  useEffect(() => {
    if (params.get('focus') === 'search') {
      document.getElementById('menu-search')?.focus();
    }
  }, [params]);

  // debounce typing -> URL
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const current = params.get('search') ?? '';
      if (current === searchInput) return;
      const next = new URLSearchParams(params);
      if (searchInput) next.set('search', searchInput);
      else next.delete('search');
      next.set('page', '1');
      setParams(next, { replace: true });
    }, 320);
    return () => window.clearTimeout(timer);
  }, [searchInput, params, setParams]);

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value === null || value === '' || value === 'all') next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.set('page', '1');
    setParams(next, { replace: true });
  };

  const query = useMemo(
    () => ({
      search: params.get('search') ?? undefined,
      category: category as MenuQuery['category'],
      diet,
      sort,
      page,
      pageSize: 9,
      maxPrice: maxPrice || undefined,
    }),
    [category, diet, maxPrice, page, params, sort],
  );

  const { data, isLoading, isError, error, refetch, isFetching } = useMenu(query);

  const activeFilters =
    Number(Boolean(params.get('search'))) + Number(category !== 'all') + Number(diet !== 'all') + Number(Boolean(maxPrice));

  return (
    <div className="container-page py-8 sm:py-12">
      <header className="mb-8">
        <p className="eyebrow mb-2">The full menu</p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold sm:text-4xl">Pick your pie</h1>
            <p className="mt-2 max-w-xl text-sm text-muted">
              {data ? `${data.total} items on the menu` : 'Loading the menu'} · every pizza is customisable and priced
              server-side at checkout.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="lg:hidden"
              leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
              onClick={() => setFiltersOpen((open) => !open)}
            >
              Filters {activeFilters ? `(${activeFilters})` : ''}
            </Button>
            {activeFilters ? (
              <Button variant="ghost" size="sm" leftIcon={<X className="h-3.5 w-3.5" />} onClick={() => setParams(new URLSearchParams())}>
                Clear
              </Button>
            ) : null}
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <aside className={cn('space-y-5', filtersOpen ? 'block' : 'hidden lg:block')}>
          <div className="card p-4">
            <Field label="Search" htmlFor="menu-search">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input
                  id="menu-search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search paneer, truffle, wings…"
                  className="pl-9"
                />
              </div>
            </Field>

            <div className="mt-4">
              <p className="label">Category</p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => updateParam('category', null)}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                    category === 'all' ? 'border-brand/40 bg-brand/15 text-brand' : 'border-line text-muted hover:border-brand/30',
                  )}
                >
                  All
                </button>
                {data?.categories.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => updateParam('category', entry.id)}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-xs font-semibold transition',
                      category === entry.id
                        ? 'border-brand/40 bg-brand/15 text-brand'
                        : 'border-line text-muted hover:border-brand/30',
                    )}
                  >
                    {entry.label} <span className="opacity-60">{entry.count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <p className="label">Diet</p>
              <div className="flex gap-1.5">
                {(['all', 'veg', 'nonveg'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => updateParam('diet', option)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold capitalize transition',
                      diet === option ? 'border-basil/50 bg-basil/15 text-basil' : 'border-line text-muted hover:border-basil/30',
                    )}
                  >
                    {option === 'veg' ? <Leaf className="h-3 w-3" /> : null}
                    {option === 'all' ? 'All' : option === 'veg' ? 'Veg' : 'Non-veg'}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <Field label="Sort by" htmlFor="sort">
                <Select id="sort" value={sort} onChange={(event) => updateParam('sort', event.target.value)}>
                  {SORTS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="mt-4">
              <label htmlFor="maxPrice" className="label flex items-center justify-between">
                <span>Max price</span>
                <span className="font-bold text-ink">{maxPrice ? `₹${maxPrice}` : 'Any'}</span>
              </label>
              <input
                id="maxPrice"
                type="range"
                min={99}
                max={600}
                step={10}
                value={maxPrice || 600}
                onChange={(event) => updateParam('maxPrice', event.target.value === '600' ? null : event.target.value)}
                className="w-full accent-[rgb(var(--brand))]"
              />
            </div>
          </div>

          <div className="card p-4 text-xs text-muted">
            <p className="mb-1 flex items-center gap-1.5 font-semibold text-ink">
              <Filter className="h-3.5 w-3.5 text-brand" /> Good to know
            </p>
            Pizzas are priced from the base price, then adjusted for size and crust. Final prices (including GST and
            delivery) are calculated by the server at checkout.
          </div>
        </aside>

        <section>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {params.get('search') ? (
              <Badge tone="neutral">“{params.get('search')}”</Badge>
            ) : null}
            {category !== 'all' ? <Badge tone="brand">{category}</Badge> : null}
            {diet !== 'all' ? <Badge tone="basil">{diet === 'veg' ? 'veg only' : 'non-veg only'}</Badge> : null}
            {maxPrice ? <Badge tone="accent">under ₹{maxPrice}</Badge> : null}
            {isFetching && !isLoading ? <span className="text-xs text-muted">updating…</span> : null}
          </div>

          {isError ? (
            <ErrorState error={error} onRetry={() => refetch()} />
          ) : isLoading ? (
            <CardGridSkeleton count={6} />
          ) : data && data.items.length === 0 ? (
            <EmptyState
              icon={<Search className="mx-auto h-8 w-8 text-muted" />}
              title="Nothing matches those filters"
              description="Try clearing the search or widening the price range."
              action={
                <Button size="sm" onClick={() => setParams(new URLSearchParams())}>
                  Reset filters
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {data?.items.map((item, index) => (
                  <Reveal key={item.id} delay={Math.min(index * 0.03, 0.2)}>
                    <MenuCard
                      item={item}
                      isFavorite={favorites.isFavorite(item.id)}
                      canFavorite={favorites.canFavorite}
                      onToggleFavorite={favorites.toggle}
                    />
                  </Reveal>
                ))}
              </div>

              {data && data.totalPages > 1 ? (
                <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Pagination">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page <= 1}
                    onClick={() => updateParam('page', String(data.page - 1))}
                    leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                  >
                    Prev
                  </Button>
                  {Array.from({ length: data.totalPages }).map((_, index) => {
                    const pageNumber = index + 1;
                    return (
                      <motion.button
                        key={pageNumber}
                        type="button"
                        whileTap={{ scale: 0.94 }}
                        onClick={() => updateParam('page', String(pageNumber))}
                        aria-current={data.page === pageNumber ? 'page' : undefined}
                        className={cn(
                          'h-9 w-9 rounded-full text-sm font-semibold transition',
                          data.page === pageNumber ? 'gradient-brand text-white' : 'border border-line text-muted hover:text-ink',
                        )}
                      >
                        {pageNumber}
                      </motion.button>
                    );
                  })}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={data.page >= data.totalPages}
                    onClick={() => updateParam('page', String(data.page + 1))}
                    rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                  >
                    Next
                  </Button>
                </nav>
              ) : null}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
