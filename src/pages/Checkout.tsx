import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BadgeIndianRupee,
  Banknote,
  Check,
  CreditCard,
  FlaskConical,
  Landmark,
  MapPin,
  Plus,
  ShoppingBag,
  Smartphone,
  Trash2,
  Truck,
} from 'lucide-react';
import type { Address, AddressInput, OrderDTO } from '@shared/types';
import type { PaymentMethod } from '@shared/constants';
import { cn } from '@/lib/cn';
import { api, errorMessage } from '@/lib/api';
import { queryKeys, useAddresses, useMe, usePaymentConfig, useQuote, useSlots } from '@/lib/query';
import { queryClient } from '@/lib/query';
import { useCart, toOrderItems, displayLineTotal } from '@/store/cart';
import { useUi } from '@/store/ui';
import { toast } from '@/store/toast';
import { rupees, sizeLabel, crustLabel } from '@/lib/format';
import { FREE_DELIVERY_THRESHOLD, MAX_REDEEM_RATIO, POINT_VALUE } from '@shared/constants';
import { Button, Field, Input, Badge, QuantityStepper } from '@/components/ui/primitives';
import { EmptyState, InlineError, PageLoader } from '@/components/ui/feedback';
import { SectionCard, TotalsBlock } from '@/components/checkout/Summary';
import { AddressForm } from '@/components/checkout/AddressForm';
import { PaymentDialog } from '@/components/checkout/PaymentDialog';

const PAYMENT_OPTIONS: { id: PaymentMethod; label: string; hint: string; icon: typeof Smartphone }[] = [
  { id: 'UPI', label: 'UPI', hint: 'GPay, PhonePe, Paytm — test mode', icon: Smartphone },
  { id: 'CARD', label: 'Card', hint: 'Visa / Mastercard — test mode', icon: CreditCard },
  { id: 'COD', label: 'Cash on delivery', hint: 'Pay the rider when it arrives', icon: Banknote },
];

export default function Checkout() {
  const { data: meData, isLoading: meLoading } = useMe();
  const user = meData?.user ?? null;
  const navigate = useNavigate();
  const lines = useCart((state) => state.lines);
  const clearCart = useCart((state) => state.clear);
  const updateQuantity = useCart((state) => state.updateQuantity);
  const removeLine = useCart((state) => state.removeLine);

  const { data: addressData, refetch: refetchAddresses } = useAddresses(Boolean(user));
  const { data: slotsData } = useSlots();
  const { data: paymentConfig } = usePaymentConfig();

  const [fulfilment, setFulfilment] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [addressId, setAddressId] = useState<string | null>(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [slotId, setSlotId] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [couponCode, setCouponCode] = useState<string | null>(null);
  const [pointsToRedeem, setPointsToRedeem] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [placing, setPlacing] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [paymentOrder, setPaymentOrder] = useState<OrderDTO | null>(null);
  const addressFormRef = useRef<HTMLDivElement | null>(null);
  const setCartOpen = useUi((state) => state.setCartOpen);
  const idempotencyKey = useRef<string>(typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `key-${Date.now()}`);

  useEffect(() => {
    if (!meLoading && !user) navigate('/login?next=/checkout', { replace: true });
  }, [meLoading, navigate, user]);

  useEffect(() => {
    if (addressData?.items.length && !addressId) setAddressId(addressData.items[0].id);
  }, [addressData, addressId]);

  useEffect(() => {
    if (!slotId && slotsData?.items.length) setSlotId(slotsData.items[0].id);
  }, [slotId, slotsData]);

  const items = useMemo(() => toOrderItems(lines), [lines]);
  const quote = useQuote({ items, fulfilment, couponCode, pointsToRedeem });
  const totals = quote.data?.totals;

  const addresses = addressData?.items ?? [];
  const selectedAddress = addresses.find((address) => address.id === addressId) ?? null;
  const slotGroups = useMemo(() => {
    const groups = new Map<string, { id: string; time: string; day: string }[]>();
    (slotsData?.items ?? []).forEach((slot) => {
      const list = groups.get(slot.day) ?? [];
      list.push({ id: slot.id, time: slot.time, day: slot.day });
      groups.set(slot.day, list);
    });
    return [...groups.entries()];
  }, [slotsData]);

  const maxRedeemablePoints = user
    ? Math.min(user.loyaltyPoints, Math.floor(((totals?.subtotal ?? 0) * MAX_REDEEM_RATIO) / POINT_VALUE))
    : 0;

  /**
   * The cart drawer is a portalled overlay. Even with the route-change guard in place
   * it must never be allowed to sit over the address form, so opening the form closes
   * it explicitly and brings the form into view (on mobile it is below the fold).
   */
  const openAddressForm = () => {
    setCartOpen(false);
    setShowAddressForm(true);
  };

  useEffect(() => {
    if (!showAddressForm) return;
    const frame = requestAnimationFrame(() => {
      const form = addressFormRef.current;
      if (!form) return;
      if (typeof form.scrollIntoView === 'function') form.scrollIntoView({ block: 'center', behavior: 'smooth' });
      form.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [showAddressForm]);

  const addAddress = async (values: AddressInput) => {
    setSavingAddress(true);
    try {
      const response = await api<{ address: Address }>('/addresses', { method: 'POST', body: values });
      await refetchAddresses();
      setAddressId(response.address.id);
      setShowAddressForm(false);
      toast.success('Address saved', `${response.address.label} · ${response.address.area}`);
      queryClient.invalidateQueries({ queryKey: queryKeys.addresses });
    } finally {
      setSavingAddress(false);
    }
  };

  const removeAddress = async (address: Address) => {
    try {
      await api(`/addresses/${address.id}`, { method: 'DELETE' });
      await refetchAddresses();
      if (addressId === address.id) setAddressId(null);
      toast.info('Address removed', address.label);
    } catch (error) {
      toast.error('Could not remove address', errorMessage(error));
    }
  };

  const placeOrder = async () => {
    setPlaceError(null);
    if (!user) return navigate('/login?next=/checkout');
    if (!lines.length) return;
    if (fulfilment === 'DELIVERY' && !addressId) {
      setPlaceError('Add a delivery address first');
      return;
    }
    if (!slotId) {
      setPlaceError('Pick a time slot');
      return;
    }
    if (quote.data?.couponError) {
      setPlaceError(quote.data.couponError);
      return;
    }

    setPlacing(true);
    try {
      const response = await api<{ order: OrderDTO; reused: boolean }>('/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey.current },
        body: {
          items,
          fulfilment,
          addressId: fulfilment === 'DELIVERY' ? addressId : null,
          slot: slotId,
          couponCode,
          paymentMethod,
          pointsToRedeem,
          notes: notes.trim() || null,
          idempotencyKey: idempotencyKey.current,
        },
      });

      clearCart();
      queryClient.invalidateQueries({ queryKey: queryKeys.orders });
      queryClient.invalidateQueries({ queryKey: queryKeys.me });

      if (paymentMethod === 'COD') {
        toast.success('Order placed', `${response.order.code} · pay ${rupees(response.order.total)} on delivery`);
        navigate(`/orders/${response.order.id}/confirmation`);
        return;
      }
      setPaymentOrder(response.order);
    } catch (error) {
      setPlaceError(errorMessage(error));
    } finally {
      setPlacing(false);
    }
  };

  if (meLoading) return <PageLoader label="Checking your session…" />;
  if (!user) return <PageLoader label="Redirecting to sign in…" />;

  if (!lines.length && !paymentOrder) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<ShoppingBag className="mx-auto h-10 w-10 text-muted" />}
          title="Your cart is empty"
          description="Add a pizza or a side and come back to check out."
          action={
            <Link to="/menu">
              <Button>Browse the menu</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container-page py-8 pb-28 lg:pb-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">Checkout</p>
          <h1 className="text-3xl font-extrabold">Almost there, {user.name.split(' ')[0]}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="accent">{user.loyaltyPoints} points</Badge>
          {paymentConfig?.mode === 'simulator' ? (
            <Badge tone="brand">
              <FlaskConical className="h-3 w-3" /> simulator
            </Badge>
          ) : (
            <Badge tone="basil">Razorpay test mode</Badge>
          )}
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">
          {/* fulfilment */}
          <SectionCard step="1" title="How would you like it?" description="Delivery to your door, or pick it up hot from the counter.">
            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { id: 'DELIVERY' as const, label: 'Delivery', hint: `Free over ₹${FREE_DELIVERY_THRESHOLD} · ~30 min`, icon: Truck },
                { id: 'PICKUP' as const, label: 'Pickup', hint: 'Indiranagar outlet · ~18 min', icon: Landmark },
              ].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setFulfilment(option.id)}
                  aria-pressed={fulfilment === option.id}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border px-3 py-3 text-left transition',
                    fulfilment === option.id ? 'border-brand bg-brand/10' : 'border-line hover:border-brand/40',
                  )}
                >
                  <option.icon className={cn('h-5 w-5', fulfilment === option.id ? 'text-brand' : 'text-muted')} />
                  <span>
                    <span className="block text-sm font-semibold">{option.label}</span>
                    <span className="block text-[11px] text-muted">{option.hint}</span>
                  </span>
                  {fulfilment === option.id ? <Check className="ml-auto h-4 w-4 text-brand" /> : null}
                </button>
              ))}
            </div>
          </SectionCard>

          {/* address */}
          {fulfilment === 'DELIVERY' ? (
            <SectionCard
              step="2"
              title="Delivery address"
              description="Name, phone, house, street, area, city, pincode and landmark."
              action={
                !showAddressForm ? (
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                    onClick={openAddressForm}
                    data-testid="add-address"
                  >
                    Add new
                  </Button>
                ) : null
              }
            >
              {addresses.length === 0 && !showAddressForm ? (
                <div className="rounded-2xl border border-dashed border-line p-4 text-sm text-muted">
                  No saved addresses yet.
                  <Button size="sm" variant="ghost" className="ml-2" onClick={openAddressForm} data-testid="add-first-address">
                    Add your first address
                  </Button>
                </div>
              ) : null}

              <div className="space-y-2">
                {addresses.map((address) => (
                  <motion.label
                    key={address.id}
                    layout
                    className={cn(
                      'flex cursor-pointer items-start gap-3 rounded-2xl border p-3 transition',
                      addressId === address.id ? 'border-brand bg-brand/5' : 'border-line hover:border-brand/40',
                    )}
                  >
                    <input
                      type="radio"
                      name="address"
                      className="mt-1 accent-[rgb(var(--brand))]"
                      checked={addressId === address.id}
                      onChange={() => setAddressId(address.id)}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="text-sm font-semibold">{address.label}</span>
                        <Badge tone="neutral">{address.pincode}</Badge>
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {address.name} · {address.phone}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {address.house}, {address.street}, {address.area}, {address.city}
                        {address.landmark ? ` · ${address.landmark}` : ''}
                      </span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Delete ${address.label} address`}
                      onClick={(event) => {
                        event.preventDefault();
                        removeAddress(address);
                      }}
                      className="rounded-full p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </motion.label>
                ))}
              </div>

              <AnimatePresence>
                {showAddressForm ? (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div ref={addressFormRef} data-testid="address-form" className="mt-4 rounded-2xl border border-line bg-raised/40 p-4">
                      <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
                        <MapPin className="h-4 w-4 text-brand" /> New address
                      </p>
                      <AddressForm
                        onSubmit={addAddress}
                        loading={savingAddress}
                        onCancel={() => setShowAddressForm(false)}
                        submitLabel="Save & use this address"
                        defaultValues={{ name: user.name, phone: user.phone ?? '' }}
                      />
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </SectionCard>
          ) : null}

          {/* slot */}
          <SectionCard
            step={fulfilment === 'DELIVERY' ? '3' : '2'}
            title="When should we start?"
            description="Slots need 45 minutes of prep time. Kitchen runs 11:00 AM – 11:00 PM."
          >
            {!slotsData?.items.length ? (
              <p className="text-sm text-muted">The kitchen is closed right now — please check back during opening hours.</p>
            ) : (
              <div className="space-y-3">
                {slotGroups.slice(0, 2).map(([day, daySlots]) => (
                  <div key={day}>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{day}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {(daySlots ?? []).map((slot) => (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSlotId(slot.id)}
                          aria-pressed={slotId === slot.id}
                          className={cn(
                            'rounded-xl border px-3 py-1.5 text-xs font-semibold transition',
                            slotId === slot.id
                              ? 'border-brand bg-brand/15 text-brand'
                              : 'border-line text-muted hover:border-brand/40 hover:text-ink',
                          )}
                        >
                          {slot.time}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>

          {/* payment */}
          <SectionCard
            step={fulfilment === 'DELIVERY' ? '4' : '3'}
            title="Payment method"
            description="Server-verified payments. Repeated or failed attempts never create a duplicate order."
          >
            <div className="grid gap-2 sm:grid-cols-3">
              {PAYMENT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPaymentMethod(option.id)}
                  aria-pressed={paymentMethod === option.id}
                  className={cn(
                    'rounded-2xl border px-3 py-3 text-left transition',
                    paymentMethod === option.id ? 'border-brand bg-brand/10' : 'border-line hover:border-brand/40',
                  )}
                >
                  <option.icon className={cn('mb-2 h-4 w-4', paymentMethod === option.id ? 'text-brand' : 'text-muted')} />
                  <span className="block text-sm font-semibold">{option.label}</span>
                  <span className="block text-[11px] leading-tight text-muted">{option.hint}</span>
                </button>
              ))}
            </div>
            {paymentConfig?.mode === 'simulator' ? (
              <p className="mt-3 flex items-start gap-2 rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-[11px] text-ink/80">
                <FlaskConical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                Razorpay keys are not set, so UPI/card checkout opens a <strong>clearly labelled simulator</strong> where
                you can choose success or failure. Cash on delivery is fully live.
              </p>
            ) : null}
          </SectionCard>

          {/* points + note */}
          <SectionCard
            step={fulfilment === 'DELIVERY' ? '5' : '4'}
            title="Points & kitchen notes"
            description={`Redeem up to ${Math.round(MAX_REDEEM_RATIO * 100)}% of the bill with points (1 point = ₹${POINT_VALUE}).`}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Field label={`Use points (${user.loyaltyPoints} available)`} htmlFor="points">
                  <div className="flex items-center gap-3">
                    <input
                      id="points"
                      type="range"
                      min={0}
                      max={Math.max(0, maxRedeemablePoints)}
                      step={10}
                      value={Math.min(pointsToRedeem, Math.max(0, maxRedeemablePoints))}
                      onChange={(event) => setPointsToRedeem(Number(event.target.value))}
                      className="w-full accent-[rgb(var(--brand))]"
                      disabled={maxRedeemablePoints === 0}
                    />
                    <span className="min-w-14 rounded-lg bg-raised px-2 py-1 text-center text-xs font-bold">
                      {Math.min(pointsToRedeem, Math.max(0, maxRedeemablePoints))}
                    </span>
                  </div>
                </Field>
                <p className="mt-1 text-[11px] text-muted">
                  {maxRedeemablePoints === 0
                    ? 'Add a bit more to the cart to unlock point redemption.'
                    : `Saves ${rupees(totals?.pointsDiscount ?? 0)} on this order.`}
                </p>
              </div>
              <Field label="Notes for the kitchen (optional)" htmlFor="order-notes">
                <Input
                  id="order-notes"
                  value={notes}
                  maxLength={300}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Ring the bell twice, leave at the door…"
                />
              </Field>
            </div>
          </SectionCard>

          {placeError ? <InlineError>{placeError}</InlineError> : null}
        </div>

        {/* summary */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold">Order summary</h2>
              <Badge tone="neutral">{lines.reduce((sum, line) => sum + line.quantity, 0)} items</Badge>
            </div>

            <ul className="mb-4 space-y-3">
              {lines.map((line) => (
                <li key={line.key} className="flex gap-2.5">
                  <img src={line.image} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" loading="lazy" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1">
                      <p className="truncate text-xs font-semibold">{line.name}</p>
                      <span className="whitespace-nowrap text-xs font-semibold">{rupees(displayLineTotal(line))}</span>
                    </div>
                    <p className="truncate text-[10px] text-muted">
                      {[sizeLabel(line.sizeId), line.halfName ? `½+½ ${line.halfName}` : '', crustLabel(line.crustId), line.toppingNames.join(', ')]
                        .filter(Boolean)
                        .join(' · ') || 'Standard'}
                    </p>
                    <div className="mt-1 flex items-center gap-2">
                      <QuantityStepper size="sm" value={line.quantity} onChange={(next) => updateQuantity(line.key, next)} />
                      <button
                        type="button"
                        onClick={() => removeLine(line.key)}
                        className="text-[10px] font-medium text-muted transition hover:text-danger"
                      >
                        remove
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="mb-4 rounded-2xl border border-line/70 bg-raised/40 p-3">
              <Field label="Coupon code" htmlFor="coupon">
                <div className="flex gap-2">
                  <Input
                    id="coupon"
                    value={couponInput}
                    onChange={(event) => setCouponInput(event.target.value.toUpperCase())}
                    placeholder="SLICE20"
                    className="uppercase"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setCouponCode(couponInput.trim() || null);
                      if (!couponInput.trim()) setPointsToRedeem(0);
                    }}
                  >
                    Apply
                  </Button>
                </div>
              </Field>
              {quote.data?.coupon ? (
                <p className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-basil">
                  <Check className="h-3 w-3" /> {quote.data.coupon.code} applied — {quote.data.coupon.description}
                </p>
              ) : null}
              {quote.data?.couponError ? <p className="mt-2 text-[11px] font-medium text-danger">{quote.data.couponError}</p> : null}
              <p className="mt-2 text-[10px] text-muted">Try SLICE20, FLAT100, FIRSTSLICE or CHEESY50.</p>
            </div>

            {totals ? (
              <TotalsBlock totals={totals} couponCode={quote.data?.coupon?.code} pending={quote.isFetching} />
            ) : (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="skeleton h-4 w-full" />
                ))}
              </div>
            )}

            <Button
              fullWidth
              size="lg"
              className="mt-5"
              loading={placing}
              onClick={placeOrder}
              disabled={Boolean(quote.data?.couponError) || quote.isLoading}
              leftIcon={<BadgeIndianRupee className="h-4 w-4" />}
            >
              {paymentMethod === 'COD' ? 'Place order' : `Pay ${rupees(totals?.total ?? 0)}`}
            </Button>
            <p className="mt-2 text-center text-[10px] text-muted">
              By ordering you agree to our demo terms. Final amounts are calculated on the server.
            </p>
          </div>

          {selectedAddress && fulfilment === 'DELIVERY' ? (
            <div className="card p-4 text-xs text-muted">
              <p className="mb-1 flex items-center gap-1.5 font-semibold text-ink">
                <MapPin className="h-3.5 w-3.5 text-brand" /> Delivering to
              </p>
              {selectedAddress.house}, {selectedAddress.street}
              <br />
              {selectedAddress.area}, {selectedAddress.city} {selectedAddress.pincode}
            </div>
          ) : null}
        </aside>
      </div>

      <PaymentDialog
        open={Boolean(paymentOrder)}
        order={paymentOrder}
        onClose={() => setPaymentOrder(null)}
        onPaid={(order) => {
          setPaymentOrder(null);
          queryClient.invalidateQueries({ queryKey: queryKeys.orders });
          toast.success('Payment captured', 'Your order is confirmed — start the tracker.');
          navigate(`/orders/${order.id}/confirmation`);
        }}
      />

      {/* mobile sticky footer */}
      <div className="fixed inset-x-0 bottom-[62px] z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-wide text-muted">Total payable</p>
            <p className="text-lg font-extrabold">{rupees(totals?.total ?? 0)}</p>
          </div>
          <Button
            onClick={placeOrder}
            loading={placing}
            disabled={Boolean(quote.data?.couponError) || quote.isLoading}
            className="flex-1"
          >
            {paymentMethod === 'COD' ? 'Place order' : 'Pay now'}
          </Button>
        </div>
      </div>
    </div>
  );
}
