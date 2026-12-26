import {
  CRUSTS,
  DELIVERY_FEE,
  FREE_DELIVERY_THRESHOLD,
  MAX_REDEEM_RATIO,
  POINTS_PER_RUPEE,
  POINT_VALUE,
  SIZES,
  TAX_RATE,
  type CategoryId,
  type CrustId,
  type Fulfilment,
  type SizeId,
} from './constants';
import type { Coupon, PriceTotals } from './types';

export interface ToppingRef {
  id: string;
  name: string;
  price: number;
}

export interface PriceableLine {
  category: CategoryId;
  /** Base menu price of the primary item (before size/crust/toppings). */
  basePrice: number;
  /** When set, the second half of a half-and-half pizza. */
  halfBasePrice?: number | null;
  quantity: number;
  sizeId?: SizeId | null;
  crustId?: CrustId | null;
  toppings?: ToppingRef[];
}

export const roundRupees = (value: number): number => Math.round(value);

export const sizeFactor = (sizeId: SizeId | null | undefined): number =>
  sizeId && sizeId in SIZES ? SIZES[sizeId].priceFactor : 1;

export const crustDelta = (crustId: CrustId | null | undefined): number =>
  crustId && crustId in CRUSTS ? CRUSTS[crustId].priceDelta : 0;

export const toppingsTotal = (toppings: ToppingRef[] | undefined): number =>
  (toppings ?? []).reduce((sum, topping) => sum + topping.price, 0);

/**
 * Unit price for a single pizza. Half-and-half pizzas average the two bases
 * before the size multiplier so neither half gets charged twice.
 */
export function pizzaUnitPrice(line: PriceableLine): number {
  const hasHalf = typeof line.halfBasePrice === 'number' && line.halfBasePrice > 0;
  const base = hasHalf ? (line.basePrice + (line.halfBasePrice as number)) / 2 : line.basePrice;
  const sized = roundRupees(base * sizeFactor(line.sizeId));
  return sized + crustDelta(line.crustId) + toppingsTotal(line.toppings);
}

/** Unit price for any line — pizzas get size/crust/topping maths, everything else is flat. */
export function lineUnitPrice(line: PriceableLine): number {
  if (line.category !== 'pizza') return roundRupees(line.basePrice);
  return pizzaUnitPrice(line);
}

export function lineTotal(line: PriceableLine): number {
  return lineUnitPrice(line) * Math.max(1, Math.trunc(line.quantity));
}

export function cartSubtotal(lines: PriceableLine[]): number {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

export interface CouponResult {
  discount: number;
  ok: boolean;
  reason: string | null;
}

/** Validates a coupon against a subtotal. Pure — safe to run on both ends. */
export function evaluateCoupon(
  subtotal: number,
  coupon: Pick<Coupon, 'type' | 'value' | 'minSubtotal' | 'maxDiscount'> | null | undefined,
  now: Date = new Date(),
): CouponResult {
  void now;
  if (!coupon) return { discount: 0, ok: false, reason: 'No coupon applied' };
  if (subtotal <= 0) return { discount: 0, ok: false, reason: 'Add something to the cart first' };
  if (coupon.minSubtotal > 0 && subtotal < coupon.minSubtotal) {
    return {
      discount: 0,
      ok: false,
      reason: `Minimum order of ₹${coupon.minSubtotal} required for this coupon`,
    };
  }
  let discount =
    coupon.type === 'PERCENT' ? roundRupees((subtotal * coupon.value) / 100) : roundRupees(coupon.value);
  if (coupon.maxDiscount && coupon.maxDiscount > 0) {
    discount = Math.min(discount, coupon.maxDiscount);
  }
  discount = Math.max(0, Math.min(discount, subtotal - 1));
  return { discount, ok: discount > 0, reason: discount > 0 ? null : 'Coupon has no value for this cart' };
}

export interface TotalsInput {
  lines: PriceableLine[];
  fulfilment: Fulfilment;
  coupon?: Pick<Coupon, 'type' | 'value' | 'minSubtotal' | 'maxDiscount'> | null;
  pointsToRedeem?: number;
  pointsBalance?: number;
}

/**
 * The single source of truth for money. The API always calls this; the client
 * calls it only to render an estimate.
 */
export function computeTotals(input: TotalsInput): PriceTotals {
  const subtotal = cartSubtotal(input.lines);
  const couponResult = evaluateCoupon(subtotal, input.coupon ?? null);
  const couponDiscount = couponResult.discount;
  const afterCoupon = Math.max(0, subtotal - couponDiscount);

  const requestedPoints = Math.max(0, Math.trunc(input.pointsToRedeem ?? 0));
  const balance = Math.max(0, Math.trunc(input.pointsBalance ?? 0));
  const pointsCapByRatio = Math.floor((afterCoupon * MAX_REDEEM_RATIO) / POINT_VALUE);
  const pointsRedeemed = Math.min(requestedPoints, balance, pointsCapByRatio);
  const pointsDiscount = Math.min(
    afterCoupon,
    Math.max(0, roundRupees(pointsRedeemed * POINT_VALUE)),
  );

  const discount = Math.min(subtotal, couponDiscount + pointsDiscount);
  const taxable = Math.max(0, subtotal - discount);
  const tax = roundRupees(taxable * TAX_RATE);
  const qualifiesForFreeDelivery = taxable >= FREE_DELIVERY_THRESHOLD;
  const deliveryFee =
    input.fulfilment === 'DELIVERY' ? (subtotal === 0 || qualifiesForFreeDelivery ? 0 : DELIVERY_FEE) : 0;
  const total = taxable + tax + deliveryFee;

  return {
    subtotal,
    couponDiscount,
    pointsDiscount,
    discount,
    taxable,
    tax,
    deliveryFee,
    total,
    pointsRedeemed,
    pointsEarned: Math.floor(total * POINTS_PER_RUPEE),
    freeDeliveryGap:
      input.fulfilment === 'DELIVERY' ? Math.max(0, FREE_DELIVERY_THRESHOLD - taxable) : 0,
  };
}

/** Amount in paise, as required by Razorpay. */
export const toPaise = (rupees: number): number => Math.round(rupees * 100);

export const formatRupees = (rupees: number): string =>
  `₹${Math.round(rupees).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

/** Human label for a configured pizza, e.g. "Large · Cheese burst · +3 toppings". */
export function describePizza(line: PriceableLine & { halfName?: string | null }): string {
  const parts: string[] = [];
  if (line.sizeId) parts.push(SIZES[line.sizeId].label);
  if (line.halfName) parts.push(`Half ${line.halfName}`);
  if (line.crustId) parts.push(CRUSTS[line.crustId].label);
  if (line.toppings?.length) parts.push(`${line.toppings.length} topping${line.toppings.length > 1 ? 's' : ''}`);
  return parts.join(' · ');
}
