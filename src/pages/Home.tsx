import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import gsap from 'gsap';
import { ArrowRight, BadgeIndianRupee, ChefHat, Clock, Gift, Pizza, Sparkles, Star, Truck } from 'lucide-react';
import { FREE_DELIVERY_THRESHOLD } from '@shared/constants';
import { useMenu, useRecommended, useReviews, useMe } from '@/lib/query';
import { useFavoriteToggle } from '@/hooks/useFavorites';
import { useCart, useCartCount } from '@/store/cart';
import { useUi } from '@/store/ui';
import { toast } from '@/store/toast';
import { rupees, relativeTime } from '@/lib/format';
import { PizzaHero } from '@/components/pizza/PizzaHero';
import { PizzaDiscAnimated } from '@/components/pizza/PizzaVisual2D';
import { MenuCard } from '@/components/menu/MenuCard';
import { Button, Badge, SectionHeading, Skeleton } from '@/components/ui/primitives';
import { CardGridSkeleton } from '@/components/ui/feedback';
import { Reveal, TiltCard, flyToCart } from '@/components/motion';

const STATS = [
  { icon: Star, value: '4.8/5', label: '2,400+ ratings' },
  { icon: Clock, value: '18 min', label: 'Average delivery' },
  { icon: Pizza, value: '22', label: 'Crafted items' },
  { icon: BadgeIndianRupee, value: '₹99', label: `Free delivery over ₹${FREE_DELIVERY_THRESHOLD}` },
];

const RIBBON = [
  'Stone-baked at 480°C',
  'Half & half',
  'Cheese burst rim',
  'Slow-fermented 48h dough',
  'Farmhouse veggies',
  'Peri peri chicken',
  'Live order tracking',
  'Loyalty slices',
];

export default function Home() {
  const { data: menu, isLoading } = useMenu({ pageSize: 6, sort: 'popular' });
  const { data: recommended } = useRecommended();
  const { data: reviews } = useReviews();
  const { data: me } = useMe();
  const favorites = useFavoriteToggle();
  const addLine = useCart((state) => state.addLine);
  const pulseCart = useUi((state) => state.pulseCart);
  const count = useCartCount();
  const reduced = useReducedMotion();
  const heroRef = useRef<HTMLDivElement>(null);
  const ribbonRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) return;
    const context = gsap.context(() => {
      gsap.from('[data-hero-line]', {
        yPercent: 110,
        opacity: 0,
        duration: 0.9,
        stagger: 0.09,
        ease: 'power4.out',
        delay: 0.15,
      });
      gsap.from('[data-hero-meta]', { opacity: 0, y: 18, duration: 0.7, delay: 0.6, stagger: 0.08 });
      if (ribbonRef.current) {
        gsap.to(ribbonRef.current, {
          xPercent: -50,
          duration: 26,
          ease: 'none',
          repeat: -1,
        });
      }
    }, heroRef);
    return () => context.revert();
  }, [reduced]);

  return (
    <div ref={heroRef}>
      {/* ---------------------------------------------------------- hero */}
      <section className="relative overflow-hidden pb-10 pt-10 sm:pt-16">
        <div className="container-page grid items-center gap-10 lg:grid-cols-2">
          <div>
            <motion.div
              data-hero-meta
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-xs font-medium text-muted backdrop-blur"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-basil opacity-70" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-basil" />
              </span>
              Kitchen is open · delivering in Indiranagar
            </motion.div>

            <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">
              <span className="block overflow-hidden">
                <span data-hero-line className="block">
                  Craft your slice.
                </span>
              </span>
              <span className="block overflow-hidden">
                <span data-hero-line className="block text-gradient">
                  Half and half,
                </span>
              </span>
              <span className="block overflow-hidden">
                <span data-hero-line className="block">
                  or all yours.
                </span>
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted sm:text-base" data-hero-meta>
              Design a pizza from 4 crusts, 3 sizes and 15 toppings, split it half-and-half, then follow your order
              live from the oven to your door. Loyalty points on every rupee.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3" data-hero-meta>
              <Link to="/menu">
                <Button size="lg" rightIcon={<ArrowRight className="h-4 w-4" />}>
                  Browse the menu
                </Button>
              </Link>
              <Link to="/build">
                <Button size="lg" variant="outline" leftIcon={<Sparkles className="h-4 w-4" />}>
                  Build your own
                </Button>
              </Link>
              {count > 0 ? (
                <span className="chip">
                  {count} item{count > 1 ? 's' : ''} in cart
                </span>
              ) : null}
            </div>

            <dl className="mt-9 grid grid-cols-2 gap-4 sm:grid-cols-4" data-hero-meta>
              {STATS.map((stat) => (
                <div key={stat.label} className="rounded-2xl border border-line/70 bg-surface/60 px-3 py-3 backdrop-blur">
                  <stat.icon className="mb-1.5 h-4 w-4 text-brand" />
                  <dt className="text-sm font-bold">{stat.value}</dt>
                  <dd className="text-[11px] leading-tight text-muted">{stat.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <PizzaHero />
        </div>
      </section>

      {/* -------------------------------------------------------- ribbon */}
      <section aria-hidden className="relative overflow-hidden border-y border-line/60 bg-raised/40 py-3">
        <div ref={ribbonRef} className="flex w-max gap-8 whitespace-nowrap">
          {[...RIBBON, ...RIBBON].map((entry, index) => (
            <span key={`${entry}-${index}`} className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" />
              {entry}
            </span>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------ featured */}
      <section className="container-page pt-14">
        <Reveal>
          <SectionHeading
            eyebrow="Crowd favourites"
            title="The pies people keep reordering"
            description="Ranked by what our regulars actually order. Every pizza can be customised — size, crust, half-and-half, toppings."
            action={
              <Link to="/menu">
                <Button variant="outline" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                  Full menu
                </Button>
              </Link>
            }
          />
        </Reveal>

        <div className="mt-6">
          {isLoading ? (
            <CardGridSkeleton count={6} />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {menu?.items.map((item, index) => (
                <Reveal key={item.id} delay={index * 0.04}>
                  <MenuCard
                    item={item}
                    isFavorite={favorites.isFavorite(item.id)}
                    canFavorite={favorites.canFavorite}
                    onToggleFavorite={favorites.toggle}
                    onQuickAdd={() => pulseCart()}
                  />
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* --------------------------------------------------- build promo */}
      <section className="container-page pt-16">
        <CardPromo
          onAddQuick={() => {
            if (!menu?.items.length) return;
            const first = menu.items[0];
            addLine({
              menuItemId: first.id,
              slug: first.slug,
              name: first.name,
              image: first.image,
              category: first.category,
              basePrice: first.basePrice,
              quantity: 1,
              sizeId: first.category === 'pizza' ? 'M' : null,
              crustId: first.category === 'pizza' ? 'classic' : null,
              halfOfItemId: null,
              halfName: null,
              halfBasePrice: null,
              toppingIds: [],
              toppingNames: [],
              toppingPrice: 0,
              note: null,
            });
            flyToCart(null, first.image);
            pulseCart();
            toast.success('Added to cart', `${first.name} · medium · classic crust`);
          }}
        />
      </section>

      {/* ------------------------------------------------ recommendations */}
      <section className="container-page pt-16">
        <Reveal>
          <SectionHeading
            eyebrow={me?.user ? 'Made for you' : 'Top rated'}
            title={recommended?.reason ?? 'Picked for your next craving'}
            description={
              me?.user
                ? 'We look at what you ordered before and surface the pies and sides closest to your taste.'
                : 'Sign in and these get personal — we rank from your own order history.'
            }
          />
        </Reveal>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recommended
            ? recommended.items.slice(0, 6).map((item, index) => (
                <Reveal key={item.id} delay={index * 0.04}>
                  <Link
                    to={`/build/${item.slug}`}
                    className="group flex items-center gap-3 rounded-2xl border border-line/80 bg-surface/60 p-3 transition hover:border-brand/40 hover:bg-surface"
                  >
                    <img src={item.image} alt="" className="h-16 w-16 rounded-xl object-cover" loading="lazy" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold group-hover:text-brand">{item.name}</p>
                      <p className="text-xs text-muted">
                        {rupees(item.basePrice)} · {item.category}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand" />
                  </Link>
                </Reveal>
              ))
            : Array.from({ length: 6 }).map((_, index) => <Skeleton key={index} className="h-24 w-full" />)}
        </div>
      </section>

      {/* ------------------------------------------------------- loyalty */}
      <section className="container-page pt-16">
        <Reveal>
          <div className="relative overflow-hidden rounded-4xl border border-line/70 bg-surface/70 p-6 sm:p-10">
            <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-brand/15 blur-3xl" aria-hidden />
            <div className="relative grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-center">
              <div>
                <Badge tone="accent">SliceCraft rewards</Badge>
                <h2 className="mt-3 text-2xl font-bold sm:text-3xl">Earn a point for every ₹10. Redeem for free pizza.</h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
                  Points land the moment a rider confirms delivery with your PIN. Redeem up to 30% of any bill at
                  checkout — no minimum, no expiry.
                </p>
                <div className="mt-5 flex flex-wrap gap-3 text-xs">
                  <span className="chip">
                    <Gift className="h-3.5 w-3.5 text-brand" /> 1 point = ₹0.50
                  </span>
                  <span className="chip">
                    <Truck className="h-3.5 w-3.5 text-brand" /> Free delivery over ₹{FREE_DELIVERY_THRESHOLD}
                  </span>
                  <span className="chip">
                    <Star className="h-3.5 w-3.5 text-accent" /> Rate every delivered order
                  </span>
                </div>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to={me?.user ? '/orders' : '/signup'}>
                    <Button>{me?.user ? 'See my points' : 'Create an account'}</Button>
                  </Link>
                  {me?.user ? (
                    <span className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-2 text-sm">
                      <Gift className="h-4 w-4 text-accent" />
                      <strong>{me.user.loyaltyPoints}</strong> points available
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: 'Order', icon: Pizza },
                  { label: 'Earn', icon: Gift },
                  { label: 'Redeem', icon: BadgeIndianRupee },
                ].map((step, index) => (
                  <div key={step.label} className="rounded-2xl border border-line/70 bg-raised/50 p-4 text-center">
                    <step.icon className="mx-auto mb-2 h-5 w-5 text-brand" />
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted">Step {index + 1}</p>
                    <p className="text-sm font-bold">{step.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* ------------------------------------------------------- reviews */}
      <section className="container-page pt-16">
        <Reveal>
          <SectionHeading eyebrow="Real reviews" title="What customers said after the last slice" />
        </Reveal>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(reviews?.items ?? []).slice(0, 6).map((review, index) => (
            <Reveal key={`${review.orderId}-${index}`} delay={index * 0.05}>
              <TiltCard intensity={5} className="h-full">
                <figure className="card h-full p-5">
                  <div className="mb-2 flex items-center gap-1 text-accent">
                    {Array.from({ length: 5 }).map((_, starIndex) => (
                      <Star key={starIndex} className={starIndex < review.stars ? 'h-3.5 w-3.5 fill-current' : 'h-3.5 w-3.5 opacity-25'} />
                    ))}
                  </div>
                  <blockquote className="text-sm leading-relaxed text-ink/90">
                    “{review.comment ?? 'Loved it — will order again.'}”
                  </blockquote>
                  <figcaption className="mt-4 flex items-center justify-between text-xs text-muted">
                    <span className="font-semibold text-ink">{review.customerName}</span>
                    <span>{relativeTime(review.createdAt)}</span>
                  </figcaption>
                </figure>
              </TiltCard>
            </Reveal>
          ))}
          {!reviews?.items.length ? (
            <p className="text-sm text-muted">No reviews yet — delivered orders can be rated from the orders page.</p>
          ) : null}
        </div>
      </section>

      {/* ----------------------------------------------------- final CTA */}
      <section className="container-page pt-16">
        <Reveal>
          <div className="relative overflow-hidden rounded-4xl gradient-brand px-6 py-12 text-center text-white sm:px-12">
            <div className="absolute inset-0 bg-grain opacity-20" aria-hidden />
            <ChefHat className="mx-auto mb-4 h-8 w-8" />
            <h2 className="text-2xl font-extrabold sm:text-4xl">Hungry yet? The oven is at 480°C.</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-white/85">
              Build a half-and-half pie in under a minute, pay with UPI in test mode, and watch the tracker update live.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link to="/build">
                <Button size="lg" className="bg-white text-brand hover:bg-white/90">
                  Start building
                </Button>
              </Link>
              <Link to="/menu">
                <Button size="lg" variant="outline" className="border-white/50 text-white hover:border-white hover:text-white">
                  Browse menu
                </Button>
              </Link>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}

function CardPromo({ onAddQuick }: { onAddQuick: () => void }) {
  const reduced = useReducedMotion();
  return (
    <Reveal>
      <div className="grid items-center gap-8 rounded-4xl border border-line/70 bg-surface/60 p-6 sm:p-10 lg:grid-cols-2">
        <div className="relative mx-auto max-w-sm">
          <motion.div
            animate={reduced ? undefined : { y: [0, -10, 0] }}
            transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
          >
            <PizzaDiscAnimated toppingKinds={['nonveg', 'veg', 'cheese', 'basil', 'olive', 'veg', 'nonveg', 'cheese']} className="aspect-square" />
          </motion.div>
          <div className="absolute inset-x-8 -bottom-3 h-6 rounded-full bg-black/25 blur-xl" aria-hidden />
        </div>
        <div>
          <Badge tone="brand">Build your own</Badge>
          <h2 className="mt-3 text-2xl font-bold sm:text-3xl">Two halves. One pie. Zero compromises.</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Pick a base for each half, add toppings that drop straight onto the preview, and watch the price update as
            you go. The server re-prices everything before you pay — no surprises.
          </p>
          <ol className="mt-5 space-y-2 text-sm">
            {[
              'Choose size and crust (cheese burst is worth it)',
              'Split it half-and-half or keep it classic',
              'Stack up to 8 toppings, then pick a slot',
            ].map((step, index) => (
              <li key={step} className="flex items-start gap-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand/15 text-xs font-bold text-brand">
                  {index + 1}
                </span>
                <span className="text-muted">{step}</span>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/build">
              <Button rightIcon={<ArrowRight className="h-4 w-4" />}>Open the builder</Button>
            </Link>
            <Button variant="ghost" onClick={onAddQuick}>
              Add a quick favourite
            </Button>
          </div>
        </div>
      </div>
    </Reveal>
  );
}
