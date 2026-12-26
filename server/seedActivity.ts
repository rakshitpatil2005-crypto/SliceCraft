import { DEMO_EMAILS } from '@shared/demo';
import { priceCart } from './services/orders';
import type { OrderStatus, PaymentMethod } from '@shared/constants';
import { buildSlots } from '@shared/slots';
import type { Store } from './store/types';

interface DemoOrderSpec {
  items: { slug: string; quantity: number; sizeId?: 'S' | 'M' | 'L'; crustId?: string; toppings?: string[] }[];
  status: OrderStatus;
  daysAgo: number;
  paymentMethod: PaymentMethod;
  rating?: number;
  review?: string;
  couponCode?: string | null;
}

const SPECS: DemoOrderSpec[] = [
  {
    items: [
      { slug: 'pepperoni-craft', quantity: 1, sizeId: 'L', crustId: 'cheeseburst', toppings: ['Extra Mozzarella'] },
      { slug: 'garlic-breadsticks', quantity: 1 },
      { slug: 'cola-500ml', quantity: 2 },
    ],
    status: 'DELIVERED',
    daysAgo: 9,
    paymentMethod: 'UPI',
    rating: 5,
    review: 'Cheese burst rim is unreal. Arrived hot in 24 minutes.',
    couponCode: 'SLICE20',
  },
  {
    items: [
      { slug: 'paneer-tikka-blast', quantity: 2, sizeId: 'M', crustId: 'classic', toppings: ['Paneer Cubes', 'Bell Peppers'] },
      { slug: 'choco-lava-cake', quantity: 1 },
    ],
    status: 'DELIVERED',
    daysAgo: 5,
    paymentMethod: 'CARD',
    rating: 4,
    review: 'Paneer was generous, lava cake could be warmer.',
  },
  {
    items: [{ slug: 'farmhouse-supreme', quantity: 1, sizeId: 'M', crustId: 'thin', toppings: ['Black Olives'] }],
    status: 'DELIVERED',
    daysAgo: 2,
    paymentMethod: 'COD',
    rating: 5,
    review: 'Loaded properly, great crunch on the thin base.',
  },
  {
    items: [
      { slug: 'peri-peri-chicken', quantity: 1, sizeId: 'L', crustId: 'classic', toppings: ['Jalapeños'] },
      { slug: 'peri-peri-fries', quantity: 1 },
    ],
    status: 'CANCELLED',
    daysAgo: 3,
    paymentMethod: 'UPI',
  },
  {
    items: [{ slug: 'truffle-mushroom', quantity: 1, sizeId: 'M', crustId: 'wheat' }],
    status: 'PREPARING',
    daysAgo: 0,
    paymentMethod: 'COD',
  },
];

const STATUS_CHAIN: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ['PLACED'],
  CONFIRMED: ['PLACED', 'CONFIRMED'],
  PREPARING: ['PLACED', 'CONFIRMED', 'PREPARING'],
  READY: ['PLACED', 'CONFIRMED', 'PREPARING', 'READY'],
  OUT_FOR_DELIVERY: ['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY'],
  DELIVERED: ['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED'],
  CANCELLED: ['PLACED', 'CANCELLED'],
};

/**
 * Seeds a handful of past orders so the history, ratings, reorder flow and the
 * admin sales charts are not empty in a fresh demo environment.
 */
export async function seedDemoActivity(store: Store): Promise<void> {
  const customer = await store.findUserByEmail(DEMO_EMAILS.customer);
  if (!customer) return;
  const existing = await store.listOrdersByUser(customer.id, 1);
  if (existing.length > 0) return;

  const menu = await store.listMenuItems();
  const toppings = await store.listToppings();
  const slots = buildSlots(new Date()).filter((slot) => slot.available);

  for (const [index, spec] of SPECS.entries()) {
    const payloadItems = spec.items
      .map((wanted) => {
        const item = menu.find((candidate) => candidate.slug === wanted.slug);
        if (!item) return null;
        const toppingIds = (wanted.toppings ?? [])
          .map((name) => toppings.find((topping) => topping.name === name)?.id)
          .filter((toppingId): toppingId is string => Boolean(toppingId));
        return {
          menuItemId: item.id,
          quantity: wanted.quantity,
          sizeId: wanted.sizeId,
          crustId: (wanted.crustId as 'classic' | 'thin' | 'cheeseburst' | 'wheat' | undefined) ?? 'classic',
          toppingIds,
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    if (!payloadItems.length) continue;

    const priced = await priceCart({
      items: payloadItems,
      fulfilment: 'DELIVERY',
      couponCode: spec.couponCode ?? null,
      pointsBalance: customer.loyaltyPoints,
      store,
    });

    const createdAt = new Date(Date.now() - spec.daysAgo * 86_400_000);
    const order = await store.createOrder({
      code: `SC-DEMO${index + 1}`,
      userId: customer.id,
      status: spec.status,
      fulfilment: 'DELIVERY',
      slot: slots[index]?.id ?? slots[0]?.id ?? 'pickup',
      addressId: null,
      addressSnapshot: {
        label: 'Home',
        name: customer.name,
        phone: customer.phone ?? '9876543210',
        house: '402, Sunrise Residency',
        street: '12th Main, Indiranagar',
        area: 'Indiranagar',
        city: 'Bengaluru',
        pincode: '560038',
        landmark: 'Opposite Metro station',
      },
      subtotal: priced.totals.subtotal,
      discount: priced.totals.discount,
      tax: priced.totals.tax,
      deliveryFee: priced.totals.deliveryFee,
      total: priced.totals.total,
      pointsRedeemed: 0,
      pointsEarned: priced.totals.pointsEarned,
      couponCode: priced.coupon?.code ?? null,
      paymentMethod: spec.paymentMethod,
      paymentStatus: spec.status === 'CANCELLED' ? 'REFUND_INITIATED' : spec.paymentMethod === 'COD' ? 'CASH_ON_DELIVERY' : 'PAID',
      paymentRef: spec.paymentMethod === 'COD' ? null : `pay_demo_${index + 1}`,
      deliveryPin: String(1000 + index * 137).slice(0, 4),
      riderName: spec.status === 'DELIVERED' ? 'Rahul the Rider' : null,
      notes: null,
      createdAt,
    });

    await store.createOrderItems(
      priced.lines.map((line) => ({
        orderId: order.id,
        menuItemId: line.menuItem.id,
        name: line.menuItem.name,
        image: line.menuItem.image,
        category: line.menuItem.category,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        lineTotal: line.lineTotal,
        sizeId: line.sizeId,
        crustId: line.crustId,
        halfName: line.halfItem?.name ?? null,
        halfOfItemId: line.halfItem?.id ?? null,
        toppings: line.toppings.map((topping) => ({ id: topping.id, name: topping.name, price: topping.price })),
        note: null,
      })),
    );

    for (const status of STATUS_CHAIN[spec.status]) {
      await store.addOrderEvent(order.id, status, status === 'PLACED' ? 'SYSTEM' : 'KITCHEN', null);
    }

    if (spec.rating) {
      await store.updateOrder(order.id, { rating: spec.rating, review: spec.review ?? null });
      await store.refreshMenuItemRating([...new Set(priced.lines.map((line) => line.menuItem.id))]);
    }
  }
}
