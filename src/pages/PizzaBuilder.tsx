import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, Info, Plus, ShoppingBag, Sparkles } from 'lucide-react';
import { CRUSTS, MAX_TOPPINGS_PER_PIZZA, SIZES, type CrustId, type SizeId } from '@shared/constants';
import { lineUnitPrice } from '@shared/pricing';
import type { MenuItem, Topping } from '@shared/types';
import { cn } from '@/lib/cn';
import { rupees } from '@/lib/format';
import { useMenu, useMenuItem, useToppings } from '@/lib/query';
import { useCart } from '@/store/cart';
import { useUi } from '@/store/ui';
import { toast } from '@/store/toast';
import { PizzaDiscAnimated } from '@/components/pizza/PizzaVisual2D';
import { MenuCard, Rating, VegDot } from '@/components/menu/MenuCard';
import { useFavoriteToggle } from '@/hooks/useFavorites';
import { Button, Badge, Field, QuantityStepper, Select, Skeleton, Textarea } from '@/components/ui/primitives';
import { ErrorState, PageLoader } from '@/components/ui/feedback';
import { Reveal, flyToCart } from '@/components/motion';

const TOPPING_GROUP_LABELS: Record<Topping['type'], string> = {
  cheese: 'Cheese',
  veg: 'Veggies',
  nonveg: 'Meat',
  sauce: 'Drizzles',
};

function toppingKind(topping: Topping): string {
  if (topping.type === 'nonveg') return 'nonveg';
  if (topping.type === 'cheese') return 'cheese';
  if (topping.type === 'sauce') return 'sauce';
  return 'veg';
}

export default function PizzaBuilder() {
  const { slug } = useParams<{ slug: string }>();

  if (!slug) {
    return <BasePicker />;
  }
  return <Builder key={slug} slug={slug} />;
}

/* ------------------------------------------------------------- base picker */

function BasePicker() {
  const { data, isLoading } = useMenu({ category: 'pizza', pageSize: 12 });

  return (
    <div className="container-page py-10">
      <header className="mb-8 max-w-2xl">
        <p className="eyebrow mb-2">Build your own</p>
        <h1 className="text-3xl font-extrabold sm:text-4xl">Start with a base</h1>
        <p className="mt-2 text-sm text-muted">
          Pick a pizza to customise — change the size, swap the crust, split it half-and-half or stack up to 8 toppings.
        </p>
      </header>

      {isLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-72 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data?.items.map((item, index) => (
            <Reveal key={item.id} delay={index * 0.03}>
              <MenuCard item={item} canFavorite={false} />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- builder */

function Builder({ slug }: { slug: string }) {
  const { data, isLoading, isError, error, refetch } = useMenuItem(slug);
  const { data: toppingsData } = useToppings();
  const { data: pizzaData } = useMenu({ category: 'pizza', pageSize: 24 });
  const addLine = useCart((state) => state.addLine);
  const pulseCart = useUi((state) => state.pulseCart);
  const navigate = useNavigate();
  const favorites = useFavoriteToggle();
  const ctaRef = useRef<HTMLDivElement>(null);

  const [sizeId, setSizeId] = useState<SizeId>('M');
  const [crustId, setCrustId] = useState<CrustId>('classic');
  const [halfSlug, setHalfSlug] = useState<string>('');
  const [selectedToppings, setSelectedToppings] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');

  useEffect(() => {
    setSelectedToppings([]);
    setSizeId('M');
    setCrustId('classic');
    setHalfSlug('');
    setQuantity(1);
    setNote('');
  }, [slug]);

  const item = data?.item;
  const toppings = toppingsData?.items ?? [];
  const pizzas = pizzaData?.items ?? [];
  const halfItem: MenuItem | undefined = pizzas.find((pizza) => pizza.slug === halfSlug);

  const selectedToppingRecords = useMemo(
    () => selectedToppings.map((id) => toppings.find((topping) => topping.id === id)).filter((t): t is Topping => Boolean(t)),
    [selectedToppings, toppings],
  );

  const unitPrice = item
    ? lineUnitPrice({
        category: 'pizza',
        basePrice: item.basePrice,
        halfBasePrice: halfItem?.basePrice ?? null,
        quantity: 1,
        sizeId,
        crustId,
        toppings: selectedToppingRecords.map((topping) => ({ id: topping.id, name: topping.name, price: topping.price })),
      })
    : 0;
  const total = unitPrice * quantity;
  const slices = SIZES[sizeId].slices;

  const previewKinds = useMemo(() => {
    if (!item) return [];
    const kinds = [item.veg ? 'veg' : 'nonveg'];
    if (halfItem) kinds.push(halfItem.veg ? 'veg' : 'basil');
    selectedToppingRecords.forEach((topping) => kinds.push(toppingKind(topping)));
    return kinds.length > 2 ? kinds : [...kinds, 'cheese', 'veg', 'nonveg', 'olive'];
  }, [halfItem, item, selectedToppingRecords]);

  const toggleTopping = (topping: Topping) => {
    if (!topping.available) {
      toast.error('Out of stock', `${topping.name} is unavailable right now.`);
      return;
    }
    setSelectedToppings((current) => {
      if (current.includes(topping.id)) return current.filter((id) => id !== topping.id);
      if (current.length >= MAX_TOPPINGS_PER_PIZZA) {
        toast.info('That is a lot of toppings', `Keep it to ${MAX_TOPPINGS_PER_PIZZA} so the base can hold them.`);
        return current;
      }
      return [...current, topping.id];
    });
  };

  const handleAdd = () => {
    if (!item) return;
    if (!item.available) {
      toast.error('Sold out', 'This pizza is off the menu right now.');
      return;
    }
    addLine({
      menuItemId: item.id,
      slug: item.slug,
      name: item.name,
      image: item.image,
      category: 'pizza',
      basePrice: item.basePrice,
      quantity,
      sizeId,
      crustId,
      halfOfItemId: halfItem?.id ?? null,
      halfName: halfItem?.name ?? null,
      halfBasePrice: halfItem?.basePrice ?? null,
      toppingIds: selectedToppingRecords.map((topping) => topping.id),
      toppingNames: selectedToppingRecords.map((topping) => topping.name),
      toppingPrice: selectedToppingRecords.reduce((sum, topping) => sum + topping.price, 0),
      note: note.trim() ? note.trim() : null,
    });
    flyToCart(ctaRef.current, item.image, item.name);
    pulseCart();
    toast.success(`${item.name} added`, `${SIZES[sizeId].label} · ${CRUSTS[crustId].label}${halfItem ? ` · half ${halfItem.name}` : ''}`);
  };

  if (isLoading) return <PageLoader label="Stretching the dough…" />;
  if (isError || !item) return <div className="container-page py-16"><ErrorState error={error} onRetry={() => refetch()} /></div>;

  const grouped = (Object.keys(TOPPING_GROUP_LABELS) as Topping['type'][]).map((type) => ({
    type,
    label: TOPPING_GROUP_LABELS[type],
    items: toppings.filter((topping) => topping.type === type),
  }));

  return (
    <div className="container-page py-8">
      <button
        type="button"
        onClick={() => navigate('/menu')}
        className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-brand"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to menu
      </button>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_1fr]">
        {/* preview column */}
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="card relative overflow-hidden p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <VegDot veg={item.veg} />
                  <Badge tone="neutral">{SIZES[sizeId].inches}" · {slices} slices</Badge>
                  {halfItem ? <Badge tone="brand">Half &amp; half</Badge> : null}
                </div>
                <h1 className="mt-2 text-2xl font-extrabold leading-tight">{item.name}</h1>
                {halfItem ? (
                  <p className="text-sm font-semibold text-brand">½ {item.name} + ½ {halfItem.name}</p>
                ) : (
                  <p className="text-sm text-muted">{item.description}</p>
                )}
              </div>
              <Rating value={item.rating} count={item.ratingCount} />
            </div>

            <motion.div
              key={`${sizeId}-${crustId}-${halfSlug}-${selectedToppings.length}`}
              initial={{ scale: 0.97, opacity: 0.9 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 22 }}
              className="mx-auto my-2 max-w-[320px]"
            >
              <PizzaDiscAnimated toppingKinds={previewKinds} className="aspect-square" />
            </motion.div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px]">
              {[
                { label: 'Unit price', value: rupees(unitPrice) },
                { label: 'Toppings', value: `${selectedToppings.length}/${MAX_TOPPINGS_PER_PIZZA}` },
                { label: 'Quantity', value: String(quantity) },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border border-line/70 bg-raised/40 px-2 py-2">
                  <p className="text-muted">{stat.label}</p>
                  <p className="text-sm font-bold">{stat.value}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 hidden items-center justify-between gap-3 rounded-2xl border border-line/70 bg-surface/60 p-3 lg:flex" ref={ctaRef}>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-muted">Total</p>
              <p className="text-xl font-extrabold" data-testid="builder-total">
                {rupees(total)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <QuantityStepper value={quantity} onChange={setQuantity} />
              <Button onClick={handleAdd} disabled={!item.available} leftIcon={<ShoppingBag className="h-4 w-4" />}>
                Add to cart
              </Button>
            </div>
          </div>
        </div>

        {/* options column */}
        <div className="space-y-6">
          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">1 · Pick your size</h2>
              <span className="text-xs text-muted">Price adjusts automatically</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(SIZES) as SizeId[]).map((size) => {
                const option = SIZES[size];
                const price = lineUnitPrice({
                  category: 'pizza',
                  basePrice: item.basePrice,
                  halfBasePrice: halfItem?.basePrice ?? null,
                  quantity: 1,
                  sizeId: size,
                  crustId,
                  toppings: selectedToppingRecords.map((topping) => ({ id: topping.id, name: topping.name, price: topping.price })),
                });
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSizeId(size)}
                    className={cn(
                      'relative rounded-2xl border px-2 py-3 text-center transition',
                      sizeId === size
                        ? 'border-brand bg-brand/10 text-brand shadow-[0_0_0_1px_rgb(var(--brand)/0.4)]'
                        : 'border-line hover:border-brand/40',
                    )}
                    aria-pressed={sizeId === size}
                  >
                    {sizeId === size ? <Check className="absolute right-2 top-2 h-3.5 w-3.5" /> : null}
                    <p className="text-sm font-bold">{option.label}</p>
                    <p className="text-[11px] text-muted">{option.inches}" · {option.slices} slices</p>
                    <p className="mt-1 text-xs font-semibold">{rupees(price)}</p>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 text-base font-bold">2 · Choose a crust</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {(Object.keys(CRUSTS) as CrustId[]).map((crust) => {
                const option = CRUSTS[crust];
                return (
                  <button
                    key={crust}
                    type="button"
                    onClick={() => setCrustId(crust)}
                    aria-pressed={crustId === crust}
                    className={cn(
                      'flex items-start justify-between gap-2 rounded-2xl border px-3 py-2.5 text-left transition',
                      crustId === crust ? 'border-brand bg-brand/10' : 'border-line hover:border-brand/40',
                    )}
                  >
                    <span>
                      <span className="block text-sm font-semibold">{option.label}</span>
                      <span className="block text-[11px] text-muted">{option.note}</span>
                    </span>
                    <span className="whitespace-nowrap text-xs font-semibold text-brand">
                      {option.priceDelta === 0 ? 'Included' : `+${rupees(option.priceDelta)}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">3 · Half &amp; half (optional)</h2>
              {halfItem ? (
                <Button variant="ghost" size="sm" onClick={() => setHalfSlug('')}>
                  Make it a full pie
                </Button>
              ) : null}
            </div>
            <p className="mb-3 text-xs text-muted">
              Split the pie between two bases — we average the base prices so you never pay for two full pizzas.
            </p>
            <Field label="Second half" htmlFor="half">
              <Select id="half" value={halfSlug} onChange={(event) => setHalfSlug(event.target.value)}>
                <option value="">No second half (classic)</option>
                {pizzas
                  .filter((pizza) => pizza.id !== item.id)
                  .map((pizza) => (
                    <option key={pizza.id} value={pizza.slug} disabled={!pizza.available}>
                      {pizza.name} · {rupees(pizza.basePrice)}
                      {pizza.available ? '' : ' (sold out)'}
                    </option>
                  ))}
              </Select>
            </Field>
          </section>

          <section className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">4 · Stack your toppings</h2>
              <Badge tone={selectedToppings.length ? 'brand' : 'neutral'}>
                {selectedToppings.length}/{MAX_TOPPINGS_PER_PIZZA} selected
              </Badge>
            </div>
            <div className="space-y-4">
              {grouped.map((group) => (
                <div key={group.type}>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">{group.label}</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {group.items.map((topping) => {
                      const active = selectedToppings.includes(topping.id);
                      const disabled = !topping.available;
                      return (
                        <motion.button
                          key={topping.id}
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => toggleTopping(topping)}
                          disabled={disabled}
                          aria-pressed={active}
                          className={cn(
                            'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition',
                            active ? 'border-brand bg-brand/10' : 'border-line hover:border-brand/40',
                            disabled && 'cursor-not-allowed opacity-50',
                          )}
                        >
                          <span className="flex items-center gap-2">
                            <span
                              className={cn(
                                'grid h-4 w-4 place-items-center rounded-[5px] border',
                                active ? 'border-brand bg-brand text-white' : 'border-line',
                              )}
                            >
                              {active ? <Check className="h-3 w-3" /> : null}
                            </span>
                            <span className="font-medium">{topping.name}</span>
                          </span>
                          <span className="flex items-center gap-2 text-xs">
                            {disabled ? <span className="text-danger">sold out</span> : null}
                            <span className="font-semibold">+{rupees(topping.price)}</span>
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              ))}
              {!toppings.length ? <Skeleton className="h-20 w-full" /> : null}
            </div>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 text-base font-bold">5 · Anything else?</h2>
            <Field label="Kitchen note (optional)" htmlFor="note" hint="Allergies, extra chilli flakes, no onion — we read these.">
              <Textarea
                id="note"
                value={note}
                maxLength={140}
                onChange={(event) => setNote(event.target.value)}
                placeholder="e.g. extra crispy, cut into 8 slices"
              />
            </Field>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">Quantity</span>
                <QuantityStepper value={quantity} onChange={setQuantity} />
              </div>
              <p className="text-sm">
                <span className="text-muted">Unit {rupees(unitPrice)} · </span>
                <span className="text-lg font-extrabold">{rupees(total)}</span>
              </p>
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={handleAdd} disabled={!item.available} leftIcon={<Plus className="h-4 w-4" />}>
              Add to cart · {rupees(total)}
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => {
                handleAdd();
                navigate('/checkout');
              }}
              rightIcon={<ArrowRight className="h-4 w-4" />}
              disabled={!item.available}
            >
              Add &amp; checkout
            </Button>
            {favorites.canFavorite ? (
              <Button variant="ghost" onClick={() => favorites.toggle(item)}>
                {favorites.isFavorite(item.id) ? '♥ Saved' : '♡ Save to favourites'}
              </Button>
            ) : null}
          </div>

          <p className="flex items-start gap-2 text-[11px] text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            Displayed prices are an estimate. The server recalculates every line, coupon, GST and delivery fee before
            payment — you always see the final amount on the checkout screen.
          </p>
        </div>
      </div>

      {/* related */}
      {data?.related.length ? (
        <section className="mt-14">
          <h2 className="mb-4 flex items-center gap-2 text-lg font-bold">
            <Sparkles className="h-4 w-4 text-brand" /> You might also like
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {data.related.map((related) => (
              <MenuCard key={related.id} item={related} canFavorite={favorites.canFavorite} />
            ))}
          </div>
        </section>
      ) : null}

      {/* mobile sticky bar */}
      <div className="fixed inset-x-0 bottom-[62px] z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted">{quantity} × {SIZES[sizeId].label}</p>
            <p className="text-lg font-extrabold">{rupees(total)}</p>
          </div>
          <Button onClick={handleAdd} disabled={!item.available} leftIcon={<ShoppingBag className="h-4 w-4" />}>
            Add to cart
          </Button>
        </div>
      </div>

      <AnimatePresence>
        {selectedToppings.length === 0 ? null : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="pointer-events-none fixed left-1/2 top-20 z-20 hidden -translate-x-1/2 lg:block"
          >
            <div className="rounded-full border border-line bg-surface/90 px-4 py-2 text-xs font-semibold shadow-soft backdrop-blur">
              {selectedToppingRecords.map((topping) => topping.name).join(' · ')}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
