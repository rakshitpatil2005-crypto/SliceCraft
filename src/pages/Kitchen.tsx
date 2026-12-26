import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChefHat, Clock, Flame, PackageCheck, RefreshCw, Search, Utensils } from 'lucide-react';
import type { OrderDTO } from '@shared/types';
import type { OrderStatus } from '@shared/constants';
import { canTransition } from '@shared/orderState';
import { cn } from '@/lib/cn';
import { api, errorMessage } from '@/lib/api';
import { queryKeys, queryClient, useMe, useStaffOrders } from '@/lib/query';
import { toast } from '@/store/toast';
import { relativeTime, rupees, statusLabel } from '@/lib/format';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { EmptyState, ErrorState, PageLoader } from '@/components/ui/feedback';

/** Development-only credential hint: production staff passwords live in the environment. */
const SIGN_IN_HINT = import.meta.env.DEV
  ? 'Sign in with the kitchen account (kitchen@slicecraft.dev / Kitchen1234).'
  : 'Sign in with a kitchen account. Staff credentials are managed in the deployment environment.';

const COLUMNS: { status: OrderStatus; label: string; action?: { next: OrderStatus; label: string; icon: typeof Flame } }[] = [
  { status: 'PLACED', label: 'New', action: { next: 'CONFIRMED', label: 'Accept', icon: ChefHat } },
  { status: 'CONFIRMED', label: 'Queued', action: { next: 'PREPARING', label: 'Start preparing', icon: Flame } },
  { status: 'PREPARING', label: 'In the oven', action: { next: 'READY', label: 'Mark ready', icon: PackageCheck } },
  { status: 'READY', label: 'Ready for pickup', action: { next: 'DELIVERED', label: 'Handed over', icon: Utensils } },
];

export default function Kitchen() {
  const { data: me } = useMe();
  const user = me?.user ?? null;
  const isKitchen = user?.role === 'KITCHEN' || user?.role === 'ADMIN';
  const orders = useStaffOrders('kitchen', isKitchen);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const map = new Map<OrderStatus, OrderDTO[]>();
    (orders.data?.items ?? []).forEach((order) => {
      if (search && !order.code.toLowerCase().includes(search.toLowerCase())) return;
      const list = map.get(order.status) ?? [];
      list.push(order);
      map.set(order.status, list);
    });
    return map;
  }, [orders.data, search]);

  if (!user) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<ChefHat className="mx-auto h-9 w-9 text-muted" />}
          title="Kitchen access only"
          description={SIGN_IN_HINT}
          action={
            <Link to="/login?next=/kitchen">
              <Button>Sign in</Button>
            </Link>
          }
        />
      </div>
    );
  }

  if (!isKitchen) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<ChefHat className="mx-auto h-9 w-9 text-muted" />}
          title="This board is for kitchen staff"
          description={`You are signed in as ${user.role.toLowerCase()}. Use the demo kitchen login to see this screen.`}
          action={
            <Link to="/menu">
              <Button size="sm">Back to the menu</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const advance = async (order: OrderDTO, next: OrderStatus) => {
    setBusy(order.id);
    try {
      await api(`/staff/orders/${order.id}/status`, { method: 'POST', body: { status: next } });
      toast.success(`${order.code} → ${statusLabel(next)}`, 'Customer tracker updated instantly.');
      queryClient.invalidateQueries({ queryKey: queryKeys.staffOrders('kitchen') });
    } catch (error) {
      toast.error('Could not update the order', errorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const total = orders.data?.items.length ?? 0;

  return (
    <div className="container-page py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1 flex items-center gap-2">
            <ChefHat className="h-3.5 w-3.5" /> Kitchen board
          </p>
          <h1 className="text-3xl font-extrabold">Tonight&apos;s service</h1>
          <p className="mt-1 text-sm text-muted">
            {total} open order{total === 1 ? '' : 's'} · auto-refreshes every 15 seconds
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find order code" className="w-44 pl-9" />
          </div>
          <Button variant="outline" size="sm" onClick={() => orders.refetch()} leftIcon={<RefreshCw className={cn('h-3.5 w-3.5', orders.isFetching && 'animate-spin')} />}>
            Refresh
          </Button>
        </div>
      </header>

      {orders.isLoading ? (
        <PageLoader label="Loading the pass…" />
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => orders.refetch()} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-4">
          {COLUMNS.map((column) => {
            const rows = grouped.get(column.status) ?? [];
            return (
              <section key={column.status} className="rounded-3xl border border-line/70 bg-surface/50 p-3">
                <header className="mb-2 flex items-center justify-between px-1">
                  <h2 className="text-sm font-bold">{column.label}</h2>
                  <Badge tone={rows.length ? 'brand' : 'neutral'}>{rows.length}</Badge>
                </header>
                <div className="space-y-2">
                  <AnimatePresence initial={false}>
                    {rows.map((order) => {
                      const canAdvance = column.action && canTransition(order.status, column.action.next, 'KITCHEN', order.fulfilment);
                      const ActionIcon = column.action?.icon;
                      const waiting = Date.now() - new Date(order.createdAt).getTime();
                      return (
                        <motion.article
                          key={order.id}
                          data-testid={`order-${order.id}`}
                          layout
                          initial={{ opacity: 0, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.97 }}
                          className={cn('rounded-2xl border bg-surface p-3', waiting > 20 * 60_000 ? 'border-danger/40' : 'border-line/70')}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold">{order.code}</p>
                              <p className="flex items-center gap-1 text-[11px] text-muted">
                                <Clock className="h-3 w-3" /> {relativeTime(order.createdAt)} · {order.slotLabel}
                              </p>
                            </div>
                            <Badge tone={order.fulfilment === 'DELIVERY' ? 'neutral' : 'accent'}>
                              {order.fulfilment === 'DELIVERY' ? 'delivery' : 'pickup'}
                            </Badge>
                          </div>

                          <ul className="mt-2 space-y-0.5 text-[11px] text-muted">
                            {order.items.map((line) => (
                              <li key={line.id} className="truncate">
                                {line.quantity} × {line.name}
                                {line.toppings.length ? ` +${line.toppings.length}` : ''}
                                {line.note ? ` · ${line.note}` : ''}
                              </li>
                            ))}
                          </ul>

                          {order.address ? (
                            <p className="mt-2 truncate text-[10px] text-muted">{order.address.area} · {order.address.pincode}</p>
                          ) : null}

                          <div className="mt-2 flex items-center justify-between">
                            <span className="text-xs font-semibold">{rupees(order.total)}</span>
                            <Badge tone={order.paymentStatus === 'PAID' ? 'basil' : 'neutral'}>
                              {order.paymentStatus === 'PAID' ? 'paid' : order.paymentStatus === 'CASH_ON_DELIVERY' ? 'cod' : order.paymentStatus.toLowerCase()}
                            </Badge>
                          </div>

                          {canAdvance ? (
                            <Button
                              size="sm"
                              fullWidth
                              className="mt-2"
                              loading={busy === order.id}
                              onClick={() => advance(order, column.action!.next)}
                              leftIcon={ActionIcon ? <ActionIcon className="h-3.5 w-3.5" /> : null}
                            >
                              {column.action!.label}
                            </Button>
                          ) : null}
                        </motion.article>
                      );
                    })}
                  </AnimatePresence>
                  {!rows.length ? <p className="px-1 py-6 text-center text-[11px] text-muted">Nothing here</p> : null}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
