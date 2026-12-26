import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Bike, KeyRound, Phone, Radio, Receipt } from 'lucide-react';
import { useOrders, useTrackedOrder } from '@/lib/query';
import { dateTime, rupees, statusLabel } from '@/lib/format';
import { Badge, Button } from '@/components/ui/primitives';
import { EmptyState, ErrorState, PageLoader } from '@/components/ui/feedback';
import { OrderTracker } from '@/components/order/OrderTracker';
import { statusTone } from '@/lib/format';
import { cn } from '@/lib/cn';
import { PulseRing } from '@/components/motion';

export default function Track() {
  const { id } = useParams<{ id?: string }>();
  const orders = useOrders();
  const tracked = useTrackedOrder(id, true);

  if (!id) {
    const active = (orders.data?.items ?? []).filter((order) => !['DELIVERED', 'CANCELLED'].includes(order.status));
    const past = (orders.data?.items ?? []).filter((order) => ['DELIVERED', 'CANCELLED'].includes(order.status));

    if (orders.isLoading) return <PageLoader label="Finding your live orders…" />;
    if (orders.isError) return <div className="container-page py-16"><ErrorState error={orders.error} onRetry={() => orders.refetch()} /></div>;

    return (
      <div className="container-page py-10">
        <header className="mb-6">
          <p className="eyebrow mb-2">Live tracking</p>
          <h1 className="text-3xl font-extrabold sm:text-4xl">Where is my pizza?</h1>
          <p className="mt-2 max-w-xl text-sm text-muted">
            Pick an active order to follow it from the oven to your door. The tracker refreshes every 5 seconds.
          </p>
        </header>

        {!active.length ? (
          <EmptyState
            icon={<Bike className="mx-auto h-9 w-9 text-muted" />}
            title="Nothing on the road right now"
            description="Once you place an order it will show up here with live status."
            action={
              <Link to="/menu">
                <Button size="sm">Order something</Button>
              </Link>
            }
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {active.map((order) => (
              <li key={order.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold">{order.code}</p>
                    <p className="text-xs text-muted">{order.slotLabel} · {rupees(order.total)}</p>
                  </div>
                  <span className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase', statusTone[order.status])}>
                    {statusLabel(order.status)}
                  </span>
                </div>
                <div className="mt-4">
                  <OrderTracker order={order} compact />
                </div>
                <Link to={`/track/${order.id}`} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                  Live view <ArrowRight className="h-3 w-3" />
                </Link>
              </li>
            ))}
          </ul>
        )}

        {past.length ? (
          <section className="mt-10">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">Recently closed</h2>
            <ul className="divide-y divide-line/60 rounded-2xl border border-line/70">
              {past.slice(0, 5).map((order) => (
                <li key={order.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="font-semibold">{order.code}</span>
                  <span className="text-xs text-muted">{dateTime(order.createdAt)}</span>
                  <Link to={`/orders/${order.id}/confirmation`} className="text-xs font-semibold text-brand hover:underline">
                    Invoice
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    );
  }

  if (tracked.isLoading) return <PageLoader label="Connecting to the kitchen…" />;
  if (tracked.isError || !tracked.data) {
    return <div className="container-page py-16"><ErrorState error={tracked.error} onRetry={() => tracked.refetch()} /></div>;
  }

  const order = tracked.data.order;
  const live = tracked.data.live;

  return (
    <div className="container-page py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1 flex items-center gap-2">
            {live ? (
              <span className="relative flex h-2 w-2">
                <PulseRing />
                <span className="relative h-2 w-2 rounded-full bg-basil" />
              </span>
            ) : null}
            {live ? 'Live · refreshing every 5s' : 'Final status'}
          </p>
          <h1 className="text-3xl font-extrabold">{order.code}</h1>
          <p className="text-sm text-muted">
            {order.fulfilment === 'DELIVERY' ? 'Delivery' : 'Pickup'} · {order.slotLabel} · {rupees(order.total)} ·{' '}
            {order.paymentStatus.replaceAll('_', ' ').toLowerCase()}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to={`/orders/${order.id}/confirmation`}>
            <Button size="sm" variant="outline" leftIcon={<Receipt className="h-3.5 w-3.5" />}>
              Invoice
            </Button>
          </Link>
          <Link to="/orders">
            <Button size="sm" variant="ghost">
              All orders
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <motion.div layout className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">Order journey</h2>
            <span className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase', statusTone[order.status])}>
              {statusLabel(order.status)}
            </span>
          </div>
          <OrderTracker order={order} />
        </motion.div>

        <div className="space-y-4">
          {order.fulfilment === 'DELIVERY' ? (
            <div className="card p-5">
              <h2 className="mb-2 flex items-center gap-2 text-base font-bold">
                <KeyRound className="h-4 w-4 text-brand" /> Delivery PIN
              </h2>
              <p className="text-xs text-muted">
                Share this 4-digit PIN with the rider only when you have the pizza in hand. The server rejects delivery
                without it.
              </p>
              <div className="mt-3 flex gap-2">
                {(order.deliveryPin ?? '••••').split('').map((digit, index) => (
                  <span
                    key={index}
                    className="grid h-12 w-10 place-items-center rounded-xl border border-line bg-raised font-mono text-xl font-bold"
                  >
                    {digit}
                  </span>
                ))}
              </div>
              {order.riderName ? (
                <p className="mt-3 flex items-center gap-2 text-xs text-muted">
                  <Bike className="h-3.5 w-3.5 text-brand" /> Rider: <strong className="text-ink">{order.riderName}</strong>
                </p>
              ) : null}
            </div>
          ) : (
            <div className="card p-5">
              <h2 className="mb-2 flex items-center gap-2 text-base font-bold">
                <Radio className="h-4 w-4 text-brand" /> Pickup counter
              </h2>
              <p className="text-xs text-muted">
                Show your order code at the counter. We are at 12th Main, Indiranagar — call the outlet if you are running
                late.
              </p>
            </div>
          )}

          <div className="card p-5">
            <h2 className="mb-3 text-base font-bold">Need help?</h2>
            <p className="flex items-center gap-2 text-xs text-muted">
              <Phone className="h-3.5 w-3.5 text-brand" /> +91 80 4567 8900 · 11 AM – 11 PM
            </p>
            <p className="mt-2 text-[11px] text-muted">
              You can cancel from the <Link to="/orders" className="font-semibold text-brand hover:underline">orders page</Link>{' '}
              until the kitchen starts preparing.
            </p>
          </div>

          <div className="card p-5">
            <h2 className="mb-2 text-base font-bold">Items</h2>
            <ul className="space-y-2 text-xs">
              {order.items.map((line) => (
                <li key={line.id} className="flex items-center justify-between gap-2">
                  <span className="truncate">
                    {line.quantity} × {line.name}
                  </span>
                  <span className="font-semibold">{rupees(line.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex items-center justify-between border-t border-dashed border-line pt-2 text-sm">
              <span className="font-semibold">Total</span>
              <Badge tone="brand">{rupees(order.total)}</Badge>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
