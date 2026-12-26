import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Bike, CreditCard, Receipt, RefreshCw, Star, XCircle } from 'lucide-react';
import type { OrderDTO } from '@shared/types';
import type { OrderStatus } from '@shared/constants';
import { canCancel } from '@shared/orderState';
import { cn } from '@/lib/cn';
import { api, errorMessage } from '@/lib/api';
import { queryKeys, useMe, useOrders } from '@/lib/query';
import { queryClient } from '@/lib/query';
import { useCart } from '@/store/cart';
import { useUi } from '@/store/ui';
import { toast } from '@/store/toast';
import { dateTime, describeOrderLine, rupees, statusLabel, statusTone } from '@/lib/format';
import { Badge, Button, Field, Textarea } from '@/components/ui/primitives';
import { EmptyState, ErrorState, InlineError, PageLoader } from '@/components/ui/feedback';
import { Modal } from '@/components/ui/Modal';
import { PaymentDialog } from '@/components/checkout/PaymentDialog';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'DELIVERED', label: 'Delivered' },
  { id: 'CANCELLED', label: 'Cancelled' },
] as const;

export default function Orders() {
  const { data: me } = useMe();
  const user = me?.user ?? null;
  const orders = useOrders(Boolean(user));
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all');
  const [cancelTarget, setCancelTarget] = useState<OrderDTO | null>(null);
  const [ratingTarget, setRatingTarget] = useState<OrderDTO | null>(null);
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [payTarget, setPayTarget] = useState<OrderDTO | null>(null);
  const navigate = useNavigate();
  const addLine = useCart((state) => state.addLine);
  const setCartOpen = useUi((state) => state.setCartOpen);
  const pulseCart = useUi((state) => state.pulseCart);

  const items = orders.data?.items ?? [];
  const filtered = useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'active') return items.filter((order) => !['DELIVERED', 'CANCELLED'].includes(order.status));
    return items.filter((order) => order.status === (filter as OrderStatus));
  }, [filter, items]);

  if (!user) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<Receipt className="mx-auto h-9 w-9 text-muted" />}
          title="Sign in to see your orders"
          description="Your history, reorders and invoices live behind a (free) account."
          action={
            <Link to="/login?next=/orders">
              <Button>Sign in</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const cancelOrder = async () => {
    if (!cancelTarget) return;
    setBusy(cancelTarget.id);
    setError(null);
    try {
      await api(`/orders/${cancelTarget.id}/cancel`, { method: 'POST', body: { reason: 'Cancelled by customer' } });
      toast.success('Order cancelled', 'Stock, coupon and points have been released.');
      setCancelTarget(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.orders });
      queryClient.invalidateQueries({ queryKey: queryKeys.me });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const submitRating = async () => {
    if (!ratingTarget) return;
    setBusy(ratingTarget.id);
    setError(null);
    try {
      await api(`/orders/${ratingTarget.id}/rating`, { method: 'POST', body: { stars, comment } });
      toast.success('Thanks for the rating', `${stars}/5 stars recorded.`);
      setRatingTarget(null);
      setComment('');
      queryClient.invalidateQueries({ queryKey: queryKeys.orders });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const reorder = async (order: OrderDTO) => {
    setBusy(order.id);
    try {
      const response = await api<{ items: { menuItemId: string; quantity: number; sizeId?: string; crustId?: string; toppingIds: string[]; note?: string | null }[]; skipped: string[] }>(
        `/orders/${order.id}/reorder`,
        { method: 'POST' },
      );
      const menu = await api<{ items: { id: string; slug: string; name: string; image: string; category: 'pizza' | 'sides' | 'drinks' | 'dessert'; basePrice: number }[] }>('/menu?pageSize=48');
      const byId = new Map(menu.items.map((item) => [item.id, item]));
      let added = 0;
      response.items.forEach((line) => {
        const item = byId.get(line.menuItemId);
        if (!item) return;
        const toppings = order.items.find((entry) => entry.menuItemId === line.menuItemId)?.toppings ?? [];
        addLine({
          menuItemId: item.id,
          slug: item.slug,
          name: item.name,
          image: item.image,
          category: item.category,
          basePrice: item.basePrice,
          quantity: line.quantity,
          sizeId: (line.sizeId as 'S' | 'M' | 'L' | undefined) ?? null,
          crustId: (line.crustId as 'classic' | 'thin' | 'cheeseburst' | 'wheat' | undefined) ?? null,
          halfOfItemId: null,
          halfName: null,
          halfBasePrice: null,
          toppingIds: line.toppingIds,
          toppingNames: toppings.map((topping) => topping.name),
          toppingPrice: toppings.reduce((sum, topping) => sum + topping.price, 0),
          note: line.note ?? null,
        });
        added += 1;
      });
      pulseCart();
      setCartOpen(true);
      toast.success(
        added ? `Added ${added} item${added > 1 ? 's' : ''} to your cart` : 'Nothing could be reordered',
        response.skipped.length ? `Sold out: ${response.skipped.join(', ')}` : 'Review your cart and check out.',
      );
    } catch (caught) {
      toast.error('Could not reorder', errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="container-page py-10">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">Your history</p>
          <h1 className="text-3xl font-extrabold">Orders</h1>
          <p className="mt-1 text-sm text-muted">
            {items.length} order{items.length === 1 ? '' : 's'} · {user.loyaltyPoints} loyalty points
          </p>
        </div>
        <Link to="/menu">
          <Button variant="outline" size="sm" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
            Order again
          </Button>
        </Link>
      </header>

      <div className="mb-5 flex flex-wrap gap-1.5">
        {FILTERS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setFilter(option.id)}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition',
              filter === option.id ? 'border-brand/40 bg-brand/15 text-brand' : 'border-line text-muted hover:text-ink',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {orders.isLoading ? (
        <PageLoader label="Fetching your orders…" />
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Receipt className="mx-auto h-9 w-9 text-muted" />}
          title="No orders here yet"
          description={filter === 'all' ? 'Your first pizza is one tap away.' : 'Try a different filter.'}
          action={
            <Link to="/menu">
              <Button size="sm">Browse the menu</Button>
            </Link>
          }
        />
      ) : (
        <ul className="space-y-4">
          <AnimatePresence initial={false}>
            {filtered.map((order) => (
              <motion.li
                key={order.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="card p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link to={`/orders/${order.id}/confirmation`} className="text-base font-bold hover:text-brand">
                        {order.code}
                      </Link>
                      <span className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase', statusTone[order.status])}>
                        {statusLabel(order.status)}
                      </span>
                      <Badge tone={order.paymentStatus === 'PAID' ? 'basil' : order.paymentStatus === 'FAILED' ? 'danger' : 'neutral'}>
                        {order.paymentStatus.replaceAll('_', ' ').toLowerCase()}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {dateTime(order.createdAt)} · {order.fulfilment === 'DELIVERY' ? 'Delivery' : 'Pickup'} · {order.slotLabel}
                    </p>
                  </div>
                  <p className="text-lg font-extrabold">{rupees(order.total)}</p>
                </div>

                <ul className="mt-3 space-y-1 border-t border-line/60 pt-3 text-xs">
                  {order.items.slice(0, 3).map((line) => (
                    <li key={line.id} className="flex items-center justify-between gap-3">
                      <span className="truncate text-muted">
                        {line.quantity} × <span className="font-medium text-ink">{line.name}</span>
                        {describeOrderLine(line) ? ` · ${describeOrderLine(line)}` : ''}
                      </span>
                      <span className="shrink-0 font-semibold">{rupees(line.lineTotal)}</span>
                    </li>
                  ))}
                  {order.items.length > 3 ? (
                    <li className="text-muted">+{order.items.length - 3} more item(s)</li>
                  ) : null}
                </ul>

                {order.rating ? (
                  <p className="mt-3 inline-flex items-center gap-1 text-xs text-accent">
                    <Star className="h-3.5 w-3.5 fill-current" /> You rated {order.rating}/5
                    {order.review ? <span className="text-muted">· “{order.review}”</span> : null}
                  </p>
                ) : null}

                <div className="mt-4 flex flex-wrap gap-2">
                  {!['DELIVERED', 'CANCELLED'].includes(order.status) ? (
                    <Link to={`/track/${order.id}`}>
                      <Button size="sm" leftIcon={<Bike className="h-3.5 w-3.5" />}>
                        Track
                      </Button>
                    </Link>
                  ) : null}
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={busy === order.id}
                    onClick={() => reorder(order)}
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  >
                    Reorder
                  </Button>
                  <Link to={`/orders/${order.id}/confirmation`}>
                    <Button size="sm" variant="ghost" leftIcon={<Receipt className="h-3.5 w-3.5" />}>
                      Invoice
                    </Button>
                  </Link>
                  {order.status === 'DELIVERED' && !order.rating ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setRatingTarget(order);
                        setStars(5);
                        setComment('');
                      }}
                      leftIcon={<Star className="h-3.5 w-3.5" />}
                    >
                      Rate
                    </Button>
                  ) : null}
                  {canCancel(order.status) ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setCancelTarget(order)}
                      leftIcon={<XCircle className="h-3.5 w-3.5" />}
                      className="text-danger hover:bg-danger/10"
                    >
                      Cancel
                    </Button>
                  ) : null}
                  {order.paymentStatus !== 'PAID' && order.paymentMethod !== 'COD' && order.status === 'PLACED' ? (
                    <Button size="sm" variant="outline" onClick={() => setPayTarget(order)} leftIcon={<CreditCard className="h-3.5 w-3.5" />}>
                      Complete payment
                    </Button>
                  ) : null}
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <Modal open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} title="Cancel this order?" size="sm">
        <p className="text-sm text-muted">
          {cancelTarget?.code} will be cancelled and stock released. Free cancellation is only possible before the
          kitchen starts preparing.
        </p>
        {error ? <div className="mt-3"><InlineError>{error}</InlineError></div> : null}
        <div className="mt-4 flex gap-2">
          <Button variant="danger" loading={busy === cancelTarget?.id} onClick={cancelOrder}>
            Yes, cancel order
          </Button>
          <Button variant="ghost" onClick={() => setCancelTarget(null)}>
            Keep it
          </Button>
        </div>
      </Modal>

      <Modal open={Boolean(ratingTarget)} onClose={() => setRatingTarget(null)} title="How was your order?" size="sm">
        <p className="text-xs text-muted">{ratingTarget?.code}</p>
        <div className="my-4 flex justify-center gap-2">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setStars(value)}
              aria-label={`${value} star${value > 1 ? 's' : ''}`}
              className="transition hover:scale-110"
            >
              <Star className={cn('h-8 w-8', value <= stars ? 'fill-accent text-accent' : 'text-line')} />
            </button>
          ))}
        </div>
        <Field label="Anything to add? (optional)" htmlFor="review">
          <Textarea id="review" value={comment} onChange={(event) => setComment(event.target.value)} maxLength={280} placeholder="Crust was perfect, delivery was quick…" />
        </Field>
        {error ? <div className="mt-3"><InlineError>{error}</InlineError></div> : null}
        <div className="mt-4 flex gap-2">
          <Button loading={busy === ratingTarget?.id} onClick={submitRating}>
            Submit rating
          </Button>
          <Button variant="ghost" onClick={() => setRatingTarget(null)}>
            Not now
          </Button>
        </div>
      </Modal>

      <PaymentDialog
        open={Boolean(payTarget)}
        order={payTarget}
        onClose={() => setPayTarget(null)}
        onPaid={(order) => {
          setPayTarget(null);
          queryClient.invalidateQueries({ queryKey: queryKeys.orders });
          toast.success('Payment captured', order.code);
          navigate(`/orders/${order.id}/confirmation`);
        }}
      />
    </div>
  );
}
