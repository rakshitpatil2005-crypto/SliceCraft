import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Bike, KeyRound, MapPin, PackageCheck, Phone, RefreshCw } from 'lucide-react';
import type { OrderDTO } from '@shared/types';
import { cn } from '@/lib/cn';
import { api, errorMessage } from '@/lib/api';
import { queryKeys, queryClient, useMe, useStaffOrders } from '@/lib/query';
import { toast } from '@/store/toast';
import { relativeTime, rupees } from '@/lib/format';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { EmptyState, ErrorState, InlineError, PageLoader } from '@/components/ui/feedback';

/** Development-only credential hint: production staff passwords live in the environment. */
const SIGN_IN_HINT = import.meta.env.DEV
  ? 'Sign in with the rider account (rider@slicecraft.dev / Rider1234).'
  : 'Sign in with a rider account. Staff credentials are managed in the deployment environment.';

export default function Rider() {
  const { data: me } = useMe();
  const user = me?.user ?? null;
  const isRider = user?.role === 'RIDER' || user?.role === 'ADMIN';
  const orders = useStaffOrders('rider', isRider);
  const [pins, setPins] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { available, mine } = useMemo(() => {
    const items = orders.data?.items ?? [];
    return {
      available: items.filter((order) => order.status === 'READY'),
      mine: items.filter(
        (order) => order.status === 'OUT_FOR_DELIVERY' && (!order.riderName || order.riderName === user?.name || user?.role === 'ADMIN'),
      ),
    };
  }, [orders.data, user?.name, user?.role]);

  if (!user) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<Bike className="mx-auto h-9 w-9 text-muted" />}
          title="Rider access only"
          description={SIGN_IN_HINT}
          action={
            <Link to="/login?next=/rider">
              <Button>Sign in</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (!isRider) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<Bike className="mx-auto h-9 w-9 text-muted" />}
          title="This queue is for riders"
          description={`You are signed in as ${user.role.toLowerCase()}.`}
          action={
            <Link to="/menu">
              <Button size="sm">Back to the menu</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const claim = async (order: OrderDTO) => {
    setBusy(order.id);
    setError(null);
    try {
      await api(`/staff/orders/${order.id}/claim`, { method: 'POST' });
      toast.success('Order claimed', `${order.code} is yours. Ride safe.`);
      queryClient.invalidateQueries({ queryKey: queryKeys.staffOrders('rider') });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const deliver = async (order: OrderDTO) => {
    const pin = pins[order.id] ?? '';
    if (pin.length !== 4) {
      setError('Enter the 4-digit PIN from the customer');
      return;
    }
    setBusy(order.id);
    setError(null);
    try {
      await api(`/staff/orders/${order.id}/deliver`, { method: 'POST', body: { pin } });
      toast.success('Delivery confirmed', `${order.code} closed. Points credited to the customer.`);
      queryClient.invalidateQueries({ queryKey: queryKeys.staffOrders('rider') });
      setPins((current) => ({ ...current, [order.id]: '' }));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="container-page py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1 flex items-center gap-2">
            <Bike className="h-3.5 w-3.5" /> Rider queue
          </p>
          <h1 className="text-3xl font-extrabold">Deliveries</h1>
          <p className="mt-1 text-sm text-muted">
            {available.length} ready for pickup · {mine.length} on your bike
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => orders.refetch()} leftIcon={<RefreshCw className={cn('h-3.5 w-3.5', orders.isFetching && 'animate-spin')} />}>
          Refresh
        </Button>
      </header>

      {error ? <div className="mb-4"><InlineError>{error}</InlineError></div> : null}

      {orders.isLoading ? (
        <PageLoader label="Checking the counter…" />
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
              <PackageCheck className="h-4 w-4 text-brand" /> Ready at the counter
            </h2>
            <div className="space-y-3">
              {available.length === 0 ? (
                <EmptyState title="No orders waiting" description="The kitchen will mark pies ready as they come out." className="py-10" />
              ) : null}
              {available.map((order) => (
                <motion.article key={order.id} data-testid={`order-${order.id}`} layout className="card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold">{order.code}</p>
                      <p className="text-[11px] text-muted">
                        {relativeTime(order.createdAt)} · {order.items.reduce((sum, line) => sum + line.quantity, 0)} items · {rupees(order.total)}
                      </p>
                    </div>
                    <Badge tone={order.paymentStatus === 'PAID' ? 'basil' : 'neutral'}>
                      {order.paymentStatus === 'PAID' ? 'paid' : 'collect cash'}
                    </Badge>
                  </div>
                  <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                    {order.address
                      ? `${order.address.house}, ${order.address.area}, ${order.address.city} ${order.address.pincode}`
                      : 'Pickup at the counter'}
                  </p>
                  {order.deliveryPin ? (
                    <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                      <KeyRound className="h-3 w-3" /> Customer PIN: <strong className="text-ink">{order.deliveryPin}</strong>
                    </p>
                  ) : null}
                  <Button size="sm" className="mt-3" loading={busy === order.id} onClick={() => claim(order)} leftIcon={<Bike className="h-3.5 w-3.5" />}>
                    Claim &amp; start delivery
                  </Button>
                </motion.article>
              ))}
            </div>
          </section>

          <section>
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-muted">
              <Bike className="h-4 w-4 text-basil" /> On the way
            </h2>
            <div className="space-y-3">
              {mine.length === 0 ? (
                <EmptyState title="Nothing on your bike" description="Claim a ready order to start a delivery." className="py-10" />
              ) : null}
              {mine.map((order) => (
                <motion.article key={order.id} data-testid={`order-${order.id}`} layout className="card border-basil/30 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold">{order.code}</p>
                      <p className="text-[11px] text-muted">{relativeTime(order.createdAt)} · {order.address?.area ?? 'Pickup'}</p>
                    </div>
                    <Badge tone="basil">out for delivery</Badge>
                  </div>
                  <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                    {order.address
                      ? `${order.address.house}, ${order.address.street}, ${order.address.area}, ${order.address.city} ${order.address.pincode}`
                      : 'Counter pickup'}
                  </p>
                  {order.address?.phone ? (
                    <a href={`tel:${order.address.phone}`} className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
                      <Phone className="h-3 w-3" /> {order.address.phone}
                    </a>
                  ) : null}

                  <div className="mt-3 flex items-end gap-2">
                    <div className="flex-1">
                      <label className="label" htmlFor={`pin-${order.id}`}>
                        Customer PIN
                      </label>
                      <Input
                        id={`pin-${order.id}`}
                        inputMode="numeric"
                        maxLength={4}
                        value={pins[order.id] ?? ''}
                        onChange={(event) =>
                          setPins((current) => ({ ...current, [order.id]: event.target.value.replace(/\D/g, '').slice(0, 4) }))
                        }
                        placeholder="••••"
                        className="tracking-[0.4em]"
                      />
                    </div>
                    <Button loading={busy === order.id} onClick={() => deliver(order)}>
                      Confirm delivery
                    </Button>
                  </div>
                  <p className="mt-1 text-[10px] text-muted">
                    Ask the customer for the 4-digit PIN shown on their tracker. Wrong PINs are rejected server-side.
                  </p>
                </motion.article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
