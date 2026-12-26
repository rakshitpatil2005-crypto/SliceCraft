import { describe, expect, it } from 'vitest';
import {
  DELIVERY_FEE,
  FREE_DELIVERY_THRESHOLD,
  MAX_REDEEM_RATIO,
  POINT_VALUE,
  TAX_RATE,
} from '@shared/constants';
import {
  cartSubtotal,
  computeTotals,
  evaluateCoupon,
  lineTotal,
  lineUnitPrice,
  toPaise,
  type PriceableLine,
} from '@shared/pricing';

const pizza = (overrides: Partial<PriceableLine> = {}): PriceableLine => ({
  category: 'pizza',
  basePrice: 300,
  quantity: 1,
  sizeId: 'M',
  crustId: 'classic',
  toppings: [],
  ...overrides,
});

const percent20 = { type: 'PERCENT' as const, value: 20, minSubtotal: 399, maxDiscount: 150 };

describe('pizza pricing', () => {
  it('prices a medium classic pizza at its base price', () => {
    expect(lineUnitPrice(pizza())).toBe(300);
  });

  it('applies the size multiplier and rounds to whole rupees', () => {
    expect(lineUnitPrice(pizza({ sizeId: 'S' }))).toBe(255); // 300 * 0.85
    expect(lineUnitPrice(pizza({ sizeId: 'L' }))).toBe(372); // 300 * 1.24
  });

  it('adds crust deltas after the size multiplier', () => {
    expect(lineUnitPrice(pizza({ crustId: 'cheeseburst' }))).toBe(390);
    expect(lineUnitPrice(pizza({ sizeId: 'L', crustId: 'thin' }))).toBe(402);
  });

  it('sums toppings on top of the sized base', () => {
    const toppings = [
      { id: 't1', name: 'Mozzarella', price: 69 },
      { id: 't2', name: 'Olives', price: 49 },
    ];
    expect(lineUnitPrice(pizza({ toppings }))).toBe(300 + 69 + 49);
  });

  it('averages the two bases for half-and-half pizzas', () => {
    // (300 + 400) / 2 = 350, then size multiplier of 1.24 -> 434
    expect(lineUnitPrice(pizza({ halfBasePrice: 400, sizeId: 'L' }))).toBe(434);
    // toppings and crust are charged once for the whole pie
    expect(
      lineUnitPrice(pizza({ halfBasePrice: 400, crustId: 'wheat', toppings: [{ id: 't', name: 'Corn', price: 35 }] })),
    ).toBe(350 + 40 + 35);
  });

  it('multiplies by quantity and ignores size for non-pizza items', () => {
    expect(lineTotal(pizza({ quantity: 3 }))).toBe(900);
    expect(lineUnitPrice({ category: 'drinks', basePrice: 79, quantity: 1, sizeId: 'L', crustId: 'cheeseburst' })).toBe(79);
    expect(lineTotal({ category: 'sides', basePrice: 149, quantity: 2 })).toBe(298);
  });

  it('adds up a mixed cart', () => {
    expect(
      cartSubtotal([
        pizza({ quantity: 2 }),
        { category: 'sides', basePrice: 149, quantity: 1 },
        { category: 'drinks', basePrice: 79, quantity: 2 },
      ]),
    ).toBe(600 + 149 + 158);
  });
});

describe('coupons', () => {
  it('applies a percentage with a cap', () => {
    expect(evaluateCoupon(500, percent20).discount).toBe(100);
    expect(evaluateCoupon(1000, percent20).discount).toBe(150); // capped
  });

  it('refuses a coupon below its minimum subtotal', () => {
    const result = evaluateCoupon(300, percent20);
    expect(result.ok).toBe(false);
    expect(result.discount).toBe(0);
    expect(result.reason).toContain('Minimum order');
  });

  it('applies flat coupons but never below ₹1 payable', () => {
    expect(evaluateCoupon(600, { type: 'FLAT', value: 100, minSubtotal: 599, maxDiscount: null }).discount).toBe(100);
    expect(evaluateCoupon(100, { type: 'FLAT', value: 500, minSubtotal: 0, maxDiscount: null }).discount).toBe(99);
  });

  it('returns zero for an unknown coupon', () => {
    expect(evaluateCoupon(500, null)).toMatchObject({ discount: 0, ok: false });
  });
});

describe('order totals', () => {
  it('computes GST, free delivery and loyalty on a delivery order', () => {
    const totals = computeTotals({ lines: [pizza({ basePrice: 500 })], fulfilment: 'DELIVERY' });
    expect(totals.subtotal).toBe(500);
    expect(totals.discount).toBe(0);
    expect(totals.tax).toBe(Math.round(500 * TAX_RATE));
    expect(totals.deliveryFee).toBe(0); // above the ₹399 threshold
    expect(totals.total).toBe(525);
    expect(totals.pointsEarned).toBe(Math.floor(525 / 10));
  });

  it('charges delivery below the free-delivery threshold', () => {
    const totals = computeTotals({
      lines: [{ category: 'sides', basePrice: 200, quantity: 1 }],
      fulfilment: 'DELIVERY',
    });
    expect(totals.deliveryFee).toBe(DELIVERY_FEE);
    expect(totals.freeDeliveryGap).toBe(FREE_DELIVERY_THRESHOLD - 200);
  });

  it('never charges delivery on pickup', () => {
    const totals = computeTotals({
      lines: [{ category: 'sides', basePrice: 200, quantity: 1 }],
      fulfilment: 'PICKUP',
    });
    expect(totals.deliveryFee).toBe(0);
    expect(totals.freeDeliveryGap).toBe(0);
  });

  it('applies the coupon before tax and delivery', () => {
    const totals = computeTotals({ lines: [pizza({ basePrice: 500 })], fulfilment: 'DELIVERY', coupon: percent20 });
    expect(totals.couponDiscount).toBe(100);
    expect(totals.taxable).toBe(400);
    expect(totals.tax).toBe(20);
    expect(totals.total).toBe(420);
  });

  it('caps loyalty redemption at 30% of the bill and at the balance', () => {
    const capped = computeTotals({ lines: [pizza({ basePrice: 1000 })], fulfilment: 'PICKUP', pointsToRedeem: 5000, pointsBalance: 5000 });
    const capPoints = Math.floor((1000 * MAX_REDEEM_RATIO) / POINT_VALUE);
    expect(capped.pointsRedeemed).toBe(capPoints);
    expect(capped.pointsDiscount).toBe(Math.round(capPoints * POINT_VALUE));

    const balanceLimited = computeTotals({ lines: [pizza({ basePrice: 1000 })], fulfilment: 'PICKUP', pointsToRedeem: 50, pointsBalance: 40 });
    expect(balanceLimited.pointsRedeemed).toBe(40);
  });

  it('converts rupees to paise for the gateway', () => {
    expect(toPaise(448)).toBe(44800);
    expect(toPaise(0.5)).toBe(50);
  });
});
