import { useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Bike, CheckCircle2, MapPin, Receipt, Share2, Ticket } from 'lucide-react';
import { useOrder, usePaymentConfig } from '@/lib/query';
import { rupees, statusLabel } from '@/lib/format';
import { Badge, Button } from '@/components/ui/primitives';
import { ErrorState, PageLoader } from '@/components/ui/feedback';
import { burstConfetti } from '@/components/motion';
import { OrderTracker } from '@/components/order/OrderTracker';
import { Invoice } from '@/components/order/Invoice';
import { toast } from '@/store/toast';

export default function Confirmation() {
  const { id = '' } = useParams();
  const { data, isLoading, isError, error, refetch } = useOrder(id);
  const { data: paymentConfig } = usePaymentConfig();
  const fired = useRef(false);

  useEffect(() => {
    if (data?.order && !fired.current) {
      fired.current = true;
      burstConfetti();
    }
  }, [data]);

  if (isLoading) return <PageLoader label="Plating your confirmation…" />;
  if (isError || !data) return <div className="container-page py-16"><ErrorState error={error} onRetry={() => refetch()} /></div>;

  const order = data.order;
  const paid = order.paymentStatus === 'PAID';

  const share = async () => {
    const text = `SliceCraft order ${order.code} · ${statusLabel(order.status)} · ${rupees(order.total)}`;
    try {
      if (navigator.share) await navigator.share({ title: 'SliceCraft order', text });
      else {
        await navigator.clipboard.writeText(text);
        toast.success('Copied to clipboard', order.code);
      }
    } catch {
      /* user cancelled */
    }
  };

  return (
    <div className="container-page py-10">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 240, damping: 26 }}
        className="mx-auto max-w-3xl text-center"
      >
        <motion.div
          initial={{ scale: 0.6, rotate: -12 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16 }}
          className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-basil/15 text-basil"
        >
          <CheckCircle2 className="h-9 w-9" />
        </motion.div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">
          {paid ? 'Order confirmed. Fire is lit.' : 'Order placed!'}
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-sm text-muted">
          {paid
            ? 'Payment captured and verified on our server. The kitchen has been pinged.'
            : order.paymentStatus === 'CASH_ON_DELIVERY'
              ? `Keep ${rupees(order.total)} ready for the rider. You can retry online payment from the order page.`
              : 'We have your order. Complete payment to send it to the kitchen.'}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Badge tone="brand" className="text-sm">{order.code}</Badge>
          <Badge tone="neutral">{order.fulfilment === 'DELIVERY' ? 'Delivery' : 'Pickup'} · {order.slotLabel}</Badge>
          <Badge tone={paid ? 'basil' : order.paymentStatus === 'FAILED' ? 'danger' : 'accent'}>
            {order.paymentStatus.replaceAll('_', ' ').toLowerCase()}
          </Badge>
          {paymentConfig?.mode === 'simulator' ? <Badge tone="accent">simulator</Badge> : null}
        </div>
      </motion.div>

      <div className="mt-8 grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <div className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold">Live progress</h2>
            <Link to={`/track/${order.id}`} className="text-xs font-semibold text-brand hover:underline">
              Open live tracker →
            </Link>
          </div>
          <OrderTracker order={order} />
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to={`/track/${order.id}`}>
              <Button size="sm" leftIcon={<Bike className="h-3.5 w-3.5" />}>
                Track live
              </Button>
            </Link>
            <Button size="sm" variant="outline" leftIcon={<Receipt className="h-3.5 w-3.5" />} onClick={() => document.getElementById('invoice')?.scrollIntoView({ behavior: 'smooth' })}>
              View invoice
            </Button>
            <Button size="sm" variant="ghost" leftIcon={<Share2 className="h-3.5 w-3.5" />} onClick={share}>
              Share
            </Button>
          </div>
        </div>

        <div className="card p-5">
          <h2 className="mb-3 text-base font-bold">What happens next</h2>
          <ul className="space-y-3 text-sm">
            <li className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand/15 text-xs font-bold text-brand">1</span>
              <span className="text-muted">
                The kitchen accepts your order and starts stretching dough. You can cancel free of charge until
                preparation starts.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand/15 text-xs font-bold text-brand">2</span>
              <span className="text-muted">
                A rider picks it up and confirms delivery with the 4-digit PIN shown on your tracker
                {order.deliveryPin ? <> — <strong className="text-ink">{order.deliveryPin}</strong></> : null}.
              </span>
            </li>
            <li className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand/15 text-xs font-bold text-brand">3</span>
              <span className="text-muted">
                Points ({order.pointsEarned}) land in your wallet once it is delivered. Rate the order to help other
                customers.
              </span>
            </li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/orders">
              <Button size="sm" variant="secondary" leftIcon={<Ticket className="h-3.5 w-3.5" />}>
                Order history
              </Button>
            </Link>
            <Link to="/menu">
              <Button size="sm" variant="ghost" rightIcon={<ArrowRight className="h-3.5 w-3.5" />}>
                Order something else
              </Button>
            </Link>
          </div>
          {order.address ? (
            <p className="mt-4 flex items-start gap-2 rounded-2xl bg-raised/50 px-3 py-2 text-[11px] text-muted">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
              {order.address.house}, {order.address.street}, {order.address.area}, {order.address.city} {order.address.pincode}
            </p>
          ) : null}
        </div>
      </div>

      <div id="invoice" className="mt-8">
        <Invoice order={order} />
      </div>
    </div>
  );
}
