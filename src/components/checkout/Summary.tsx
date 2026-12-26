import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { rupees } from '@/lib/format';

export function TotalsBlock({
  totals,
  couponCode,
  className,
  pending,
}: {
  totals: {
    subtotal: number;
    discount: number;
    couponDiscount: number;
    pointsDiscount: number;
    tax: number;
    deliveryFee: number;
    total: number;
    pointsEarned: number;
  };
  couponCode?: string | null;
  className?: string;
  pending?: boolean;
}) {
  return (
    <dl className={cn('space-y-2 text-sm', className)} aria-busy={pending}>
      <Row label="Subtotal" value={rupees(totals.subtotal)} />
      {totals.couponDiscount > 0 ? (
        <Row label={`Coupon ${couponCode ?? ''}`} value={`− ${rupees(totals.couponDiscount)}`} tone="basil" />
      ) : null}
      {totals.pointsDiscount > 0 ? (
        <Row label="Loyalty points" value={`− ${rupees(totals.pointsDiscount)}`} tone="basil" />
      ) : null}
      <Row label="GST (5%)" value={rupees(totals.tax)} />
      <Row
        label="Delivery"
        value={totals.deliveryFee === 0 ? 'Free' : rupees(totals.deliveryFee)}
        tone={totals.deliveryFee === 0 ? 'basil' : undefined}
      />
      <div className="my-3 border-t border-dashed border-line" />
      <div className="flex items-baseline justify-between">
        <dt className="text-base font-bold">Total</dt>
        <dd className="text-xl font-extrabold tabular-nums">{rupees(totals.total)}</dd>
      </div>
      {totals.pointsEarned > 0 ? (
        <p className="rounded-xl bg-accent/10 px-3 py-2 text-xs font-medium text-accent">
          You will earn {totals.pointsEarned} loyalty points on this order
        </p>
      ) : null}
    </dl>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: 'basil' }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className={cn('font-semibold tabular-nums', tone === 'basil' ? 'text-basil' : 'text-ink')}>{value}</dd>
    </div>
  );
}

export function SectionCard({
  step,
  title,
  description,
  children,
  action,
  className,
}: {
  step?: string;
  title: string;
  description?: string;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('card p-5', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold">
            {step ? (
              <span className="grid h-6 w-6 place-items-center rounded-full bg-brand/15 text-xs font-bold text-brand">
                {step}
              </span>
            ) : null}
            {title}
          </h2>
          {description ? <p className="mt-1 text-xs text-muted">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
