import { useRef, useState, type MouseEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Flame, Heart, Plus, Sliders, Star, Timer } from 'lucide-react';
import type { MenuItem } from '@shared/types';
import { cn } from '@/lib/cn';
import { rupees } from '@/lib/format';
import { useCart } from '@/store/cart';
import { useUi } from '@/store/ui';
import { toast } from '@/store/toast';
import { TiltCard, HeartBurst, flyToCart } from '@/components/motion';
import { Badge } from '@/components/ui/primitives';

export function VegDot({ veg, className }: { veg: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-4 w-4 items-center justify-center rounded-[4px] border',
        veg ? 'border-basil/70' : 'border-danger/70',
        className,
      )}
      title={veg ? 'Vegetarian' : 'Contains chicken'}
      aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', veg ? 'bg-basil' : 'bg-danger')} />
    </span>
  );
}

export function SpiceLevel({ level }: { level: number }) {
  if (!level) return null;
  return (
    <span className="inline-flex items-center gap-0.5" title={`Spice level ${level}/3`} aria-label={`Spice level ${level} of 3`}>
      {Array.from({ length: level }).map((_, index) => (
        <Flame key={index} className="h-3 w-3 text-danger" />
      ))}
    </span>
  );
}

export function Rating({ value, count, className }: { value: number; count?: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-semibold text-accent', className)}>
      <Star className="h-3.5 w-3.5 fill-current" />
      {value.toFixed(1)}
      {count ? <span className="font-normal text-muted">({count})</span> : null}
    </span>
  );
}

export function MenuCard({
  item,
  isFavorite = false,
  onToggleFavorite,
  onQuickAdd,
  canFavorite = true,
}: {
  item: MenuItem;
  isFavorite?: boolean;
  onToggleFavorite?: (item: MenuItem) => void;
  onQuickAdd?: (item: MenuItem) => void;
  canFavorite?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [burst, setBurst] = useState(false);
  const addLine = useCart((state) => state.addLine);
  const pulseCart = useUi((state) => state.pulseCart);
  const navigate = useNavigate();
  const isPizza = item.category === 'pizza';

  const handleAdd = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!item.available) {
      toast.error('Sold out', `${item.name} is off the menu for now.`);
      return;
    }
    if (isPizza) {
      navigate(`/build/${item.slug}`);
      return;
    }
    addLine({
      menuItemId: item.id,
      slug: item.slug,
      name: item.name,
      image: item.image,
      category: item.category,
      basePrice: item.basePrice,
      quantity: 1,
      sizeId: null,
      crustId: null,
      halfOfItemId: null,
      halfName: null,
      halfBasePrice: null,
      toppingIds: [],
      toppingNames: [],
      toppingPrice: 0,
      note: null,
    });
    onQuickAdd?.(item);
    flyToCart(cardRef.current, item.image, item.name);
    pulseCart();
    toast.success(`${item.name} added`, 'Nice pick — your cart is up to date.');
  };

  const handleFavorite = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!canFavorite) {
      navigate('/login?next=/menu');
      return;
    }
    setBurst(true);
    window.setTimeout(() => setBurst(false), 650);
    onToggleFavorite?.(item);
  };

  return (
    <TiltCard className="group h-full">
      <div
        ref={cardRef}
        className={cn(
          'card flex h-full flex-col overflow-hidden transition-shadow duration-300 group-hover:shadow-lift',
          !item.available && 'opacity-80',
        )}
        data-testid={`menu-card-${item.slug}`}
      >
        <Link to={`/build/${item.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-raised">
          <img
            src={item.image}
            alt={item.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.07]"
          />
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 to-transparent" />

          <div className="absolute left-3 top-3 flex items-center gap-1.5">
            <VegDot veg={item.veg} className="bg-surface/90" />
            <SpiceLevel level={item.spicy} />
            {item.tags.includes('bestseller') ? <Badge tone="brand">Bestseller</Badge> : null}
            {!item.available ? <Badge tone="danger">Sold out</Badge> : null}
          </div>

          <button
            type="button"
            onClick={handleFavorite}
            aria-label={isFavorite ? `Remove ${item.name} from favourites` : `Save ${item.name} to favourites`}
            aria-pressed={isFavorite}
            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-surface/85 backdrop-blur transition hover:scale-105"
          >
            <Heart
              className={cn('h-4 w-4 transition', isFavorite ? 'fill-danger text-danger' : 'text-muted')}
              strokeWidth={2.2}
            />
            <HeartBurst active={burst} />
          </button>

          <div className="absolute bottom-3 left-3 flex items-center gap-2">
            <Rating value={item.rating} count={item.ratingCount} className="rounded-full bg-surface/85 px-2 py-1 backdrop-blur" />
            <span className="inline-flex items-center gap-1 rounded-full bg-surface/85 px-2 py-1 text-[11px] font-medium text-muted backdrop-blur">
              <Timer className="h-3 w-3" /> 18 min
            </span>
          </div>
        </Link>

        <div className="flex flex-1 flex-col gap-2 p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-base font-bold leading-tight">
              <Link to={`/build/${item.slug}`} className="hover:text-brand">
                {item.name}
              </Link>
            </h3>
            <span className="whitespace-nowrap text-sm font-bold">{rupees(item.basePrice)}</span>
          </div>
          <p className="line-clamp-2 text-xs leading-relaxed text-muted">{item.description}</p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-2">
            <span className="text-[11px] text-muted">
              {item.calories} kcal · {item.stock > 0 ? `${item.stock} left` : 'sold out'}
            </span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={handleAdd}
              disabled={!item.available}
              className={cn(
                'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition',
                item.available
                  ? 'gradient-brand text-white shadow-[0_8px_20px_-10px_rgb(var(--brand)/0.9)] hover:brightness-105'
                  : 'cursor-not-allowed bg-raised text-muted',
              )}
            >
              {isPizza ? <Sliders className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {isPizza ? 'Customise' : 'Add'}
            </motion.button>
          </div>
        </div>
      </div>
    </TiltCard>
  );
}
