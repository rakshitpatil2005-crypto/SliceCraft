import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CreditCard, FlaskConical, ShieldCheck } from 'lucide-react';
import type { OrderDTO } from '@shared/types';
import { api, errorMessage } from '@/lib/api';
import { usePaymentConfig } from '@/lib/query';
import { rupees } from '@/lib/format';
import { Button, Badge } from '@/components/ui/primitives';
import { InlineError } from '@/components/ui/feedback';
import { Modal } from '@/components/ui/Modal';

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill: { name?: string; email?: string; contact?: string };
  theme: { color: string };
  handler: (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => void;
  modal: { ondismiss: () => void };
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function PaymentDialog({
  open,
  order,
  onClose,
  onPaid,
}: {
  open: boolean;
  order: OrderDTO | null;
  onClose: () => void;
  onPaid: (order: OrderDTO) => void;
}) {
  const { data: config } = usePaymentConfig();
  const [busy, setBusy] = useState<'success' | 'failure' | 'razorpay' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!order) return null;

  const simulate = async (outcome: 'success' | 'failure') => {
    setBusy(outcome);
    setError(null);
    try {
      const response = await api<{ order: OrderDTO; failed?: boolean }>('/payments/simulate', {
        method: 'POST',
        body: { orderId: order.id, outcome },
      });
      if (outcome === 'failure') {
        setError('Simulated payment failed. Retry, or cancel this order and pick cash on delivery.');
      } else {
        onPaid(response.order);
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const payWithRazorpay = async () => {
    setBusy('razorpay');
    setError(null);
    try {
      const intent = await api<{
        mode: 'razorpay' | 'simulator';
        keyId: string | null;
        razorpayOrderId: string | null;
        amount: number;
      }>('/payments/intent', { method: 'POST', body: { orderId: order.id } });

      if (intent.mode === 'simulator' || !intent.razorpayOrderId || !intent.keyId) {
        await simulate('success');
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        setError('Could not load the Razorpay checkout script (offline or blocked). Try again or use cash on delivery.');
        return;
      }

      const instance = new window.Razorpay({
        key: intent.keyId,
        amount: intent.amount,
        currency: 'INR',
        name: 'SliceCraft',
        description: `Order ${order.code}`,
        order_id: intent.razorpayOrderId,
        prefill: { name: order.customer?.name, email: order.customer?.email, contact: order.customer?.phone ?? undefined },
        theme: { color: '#E04E28' },
        handler: async (response) => {
          try {
            const verified = await api<{ order: OrderDTO; duplicate?: boolean }>('/payments/verify', {
              method: 'POST',
              body: { orderId: order.id, ...response },
            });
            onPaid(verified.order);
          } catch (caught) {
            setError(errorMessage(caught));
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(null);
            setError('Payment window closed before completing. Nothing was charged — you can retry.');
          },
        },
      });
      instance.open();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const isSimulator = config?.mode !== 'razorpay';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isSimulator ? 'Payment simulator' : 'Complete your payment'}
      description={`Order ${order.code} · ${rupees(order.total)}`}
    >
      <div className="space-y-4">
        {isSimulator ? (
          <div className="rounded-2xl border border-accent/40 bg-accent/10 p-4">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-accent" />
              <Badge tone="accent">Simulator mode</Badge>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink/80">
              Razorpay test keys are <strong>not configured</strong> on this deployment, so no payment gateway is
              contacted and no money can move. Use the buttons below to simulate a UPI/card outcome and exercise the
              full order flow.
            </p>
            <p className="mt-2 text-[11px] text-muted">
              Add <code className="rounded bg-raised px-1">RAZORPAY_KEY_ID</code> and{' '}
              <code className="rounded bg-raised px-1">RAZORPAY_KEY_SECRET</code> to switch to real Razorpay test-mode
              checkout.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-line bg-raised/50 p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-basil" />
              <Badge tone="basil">Razorpay test mode</Badge>
            </div>
            <p className="mt-2 text-xs text-muted">
              You will see the Razorpay sheet. Use the official test card <strong>4111 1111 1111 1111</strong> or UPI id{' '}
              <strong>success@razorpay</strong>. Signatures are verified on the server before the order is marked paid.
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-line p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted">Amount payable</span>
            <span className="text-lg font-extrabold">{rupees(order.total)}</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-muted">
            <span>Method</span>
            <span>{order.paymentMethod}</span>
          </div>
        </div>

        {error ? <InlineError>{error}</InlineError> : null}

        {isSimulator ? (
          <div className="grid gap-2 sm:grid-cols-2">
            <Button loading={busy === 'success'} onClick={() => simulate('success')} leftIcon={<CreditCard className="h-4 w-4" />}>
              Simulate success
            </Button>
            <Button
              variant="outline"
              loading={busy === 'failure'}
              onClick={() => simulate('failure')}
              leftIcon={<AlertTriangle className="h-4 w-4" />}
            >
              Simulate failure
            </Button>
          </div>
        ) : (
          <Button fullWidth size="lg" loading={busy === 'razorpay'} onClick={payWithRazorpay} leftIcon={<CreditCard className="h-4 w-4" />}>
            Pay {rupees(order.total)} with Razorpay
          </Button>
        )}

        <p className="text-center text-[11px] text-muted">
          Trouble paying?{' '}
          <Link to="/orders" className="font-semibold text-brand hover:underline" onClick={onClose}>
            View the order and retry later
          </Link>{' '}
          — your cart is saved. Repeated payments are detected and flagged for refund instead of creating a second order.
        </p>
      </div>
    </Modal>
  );
}
