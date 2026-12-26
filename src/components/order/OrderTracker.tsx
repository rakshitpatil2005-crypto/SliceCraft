import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Bike, Check, ChefHat, ClipboardCheck, Flame, PackageCheck, ReceiptText, XCircle } from 'lucide-react';
import type { OrderDTO } from '@shared/types';
import type { OrderStatus } from '@shared/constants';
import { progressIndex, progressSteps } from '@shared/orderState';
import { cn } from '@/lib/cn';
import { dateTime, statusLabel } from '@/lib/format';
import { Badge } from '@/components/ui/primitives';

const STEP_ICONS: Record<string, typeof Check> = {
  PLACED: ReceiptText,
  CONFIRMED: ClipboardCheck,
  PREPARING: ChefHat,
  READY: PackageCheck,
  OUT_FOR_DELIVERY: Bike,
  DELIVERED: Flame,
};

const STEP_COPY: Record<string, string> = {
  PLACED: 'We have your order',
  CONFIRMED: 'Kitchen accepted it',
  PREPARING: 'Stretching, saucing, topping',
  READY: 'Boxed and waiting',
  OUT_FOR_DELIVERY: 'Rider is on the way',
  DELIVERED: 'Enjoy your slice',
};

export function OrderTracker({ order, compact = false }: { order: OrderDTO; compact?: boolean }) {
  const reduced = useReducedMotion();
  const steps = progressSteps(order.fulfilment);
  const current = progressIndex(order.status, order.fulfilment);
  const cancelled = order.status === 'CANCELLED';
  const eventFor = (status: OrderStatus) => order.events.find((event) => event.status === status);

  if (cancelled) {
    return (
      <div className="rounded-3xl border border-danger/30 bg-danger/5 p-5">
        <div className="flex items-center gap-3">
          <XCircle className="h-6 w-6 text-danger" />
          <div>
            <p className="font-bold text-danger">Order cancelled</p>
            <p className="text-xs text-muted">
              {eventFor('CANCELLED') ? dateTime(eventFor('CANCELLED')!.at) : ''} · stock released and any points refunded.
              {order.paymentStatus === 'REFUND_INITIATED' ? ' Refund initiated to the original payment method.' : ''}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className={cn('relative', compact ? 'space-y-3' : 'space-y-1')}>
        {/* progress rail */}
        <div className="absolute left-[15px] top-2 bottom-2 w-px bg-line" aria-hidden />
        <motion.div
          className="absolute left-[15px] top-2 w-px origin-top gradient-brand"
          initial={{ scaleY: 0 }}
          animate={{ scaleY: Math.max(0, current) / Math.max(1, steps.length - 1) }}
          transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 20 }}
          style={{ bottom: 8 }}
          aria-hidden
        />

        {steps.map((step, index) => {
          const done = index < current;
          const active = index === current;
          const Icon = STEP_ICONS[step] ?? Check;
          const event = eventFor(step);
          return (
            <div key={step} className="relative flex gap-3 py-2">
              <motion.span
                initial={false}
                animate={
                  active && !reduced
                    ? { scale: [1, 1.08, 1], transition: { duration: 2, repeat: Infinity } }
                    : { scale: 1 }
                }
                className={cn(
                  'relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 transition-colors',
                  done && 'border-brand bg-brand text-white',
                  active && 'border-brand bg-surface text-brand',
                  !done && !active && 'border-line bg-surface text-muted',
                )}
              >
                {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </motion.span>
              <div className="min-w-0 flex-1 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className={cn('text-sm font-semibold', !done && !active && 'text-muted')}>{statusLabel(step)}</p>
                  {active ? <Badge tone="brand">now</Badge> : null}
                </div>
                <p className="text-xs text-muted">{STEP_COPY[step]}</p>
                <AnimatePresence>
                  {event ? (
                    <motion.p
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="mt-0.5 text-[10px] uppercase tracking-wide text-muted/80"
                    >
                      {dateTime(event.at)} · {event.actorRole.toLowerCase()}
                      {event.note ? ` · ${event.note}` : ''}
                    </motion.p>
                  ) : null}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>

      {order.etaMinutes !== null ? (
        <p className="mt-3 rounded-2xl bg-raised/60 px-3 py-2 text-xs text-muted">
          Estimated <strong className="text-ink">{order.etaMinutes} min</strong> until
          {order.fulfilment === 'DELIVERY' ? ' it reaches you' : ' pickup is ready'}.
        </p>
      ) : null}
    </div>
  );
}
