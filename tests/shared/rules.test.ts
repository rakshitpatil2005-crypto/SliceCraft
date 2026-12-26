import { describe, expect, it } from 'vitest';
import { buildSlots, isSlotBookable, slotLabel } from '@shared/slots';
import { canCancel, canTransition, nextStatuses, progressIndex, requiresDeliveryPin } from '@shared/orderState';

describe('delivery slots', () => {
  const now = new Date('2026-03-10T10:00:00');

  it('starts after the 45 minute prep lead time', () => {
    const slots = buildSlots(now);
    expect(slots[0].id).toBe('2026-03-10T11:00');
    expect(slots[0].available).toBe(true);
  });

  it('marks a slot as unavailable when it is inside the lead time', () => {
    const lateNow = new Date('2026-03-10T10:30:00');
    const slots = buildSlots(lateNow);
    expect(slots.find((slot) => slot.id === '2026-03-10T11:00')?.available).toBe(false);
    expect(slots.find((slot) => slot.id === '2026-03-10T11:30')?.available).toBe(true);
  });

  it('offers both today and tomorrow', () => {
    const slots = buildSlots(now);
    expect(slots.filter((slot) => slot.id.startsWith('2026-03-10')).length).toBeGreaterThan(10);
    expect(slots.some((slot) => slot.id.startsWith('2026-03-11'))).toBe(true);
  });

  it('validates a bookable slot id', () => {
    expect(isSlotBookable(now, '2026-03-10T13:00')).toBe(true);
    expect(isSlotBookable(now, '2026-03-10T09:00')).toBe(false);
    expect(isSlotBookable(now, 'nonsense')).toBe(false);
  });

  it('labels slots readably', () => {
    expect(slotLabel(`${new Date().toISOString().slice(0, 10)}T13:30`)).toMatch(/Today · 1:30 PM/);
  });
});

describe('order state machine', () => {
  it('allows the kitchen to accept and cook', () => {
    expect(canTransition('PLACED', 'CONFIRMED', 'KITCHEN')).toBe(true);
    expect(canTransition('CONFIRMED', 'PREPARING', 'KITCHEN')).toBe(true);
    expect(canTransition('PREPARING', 'READY', 'KITCHEN')).toBe(true);
  });

  it('blocks customers from advancing an order', () => {
    expect(canTransition('PLACED', 'CONFIRMED', 'CUSTOMER')).toBe(false);
    expect(canTransition('PREPARING', 'READY', 'CUSTOMER')).toBe(false);
  });

  it('lets only the rider move an order out for delivery and complete it', () => {
    expect(canTransition('READY', 'OUT_FOR_DELIVERY', 'RIDER')).toBe(true);
    expect(canTransition('OUT_FOR_DELIVERY', 'DELIVERED', 'RIDER')).toBe(true);
    expect(requiresDeliveryPin('OUT_FOR_DELIVERY', 'DELIVERED')).toBe(true);
    expect(canTransition('PREPARING', 'OUT_FOR_DELIVERY', 'RIDER')).toBe(false);
  });

  it('skips the rider leg for pickup orders', () => {
    expect(nextStatuses('READY', 'PICKUP')).toContain('DELIVERED');
    expect(nextStatuses('READY', 'PICKUP')).not.toContain('OUT_FOR_DELIVERY');
    expect(canTransition('READY', 'DELIVERED', 'KITCHEN', 'PICKUP')).toBe(true);
  });

  it('only allows cancellation before preparation starts', () => {
    expect(canCancel('PLACED')).toBe(true);
    expect(canCancel('CONFIRMED')).toBe(true);
    expect(canCancel('PREPARING')).toBe(false);
    expect(canCancel('DELIVERED')).toBe(false);
  });

  it('tracks progress for the tracker', () => {
    expect(progressIndex('PLACED', 'DELIVERY')).toBe(0);
    expect(progressIndex('OUT_FOR_DELIVERY', 'DELIVERY')).toBe(4);
    expect(progressIndex('CANCELLED', 'DELIVERY')).toBe(-1);
    expect(progressIndex('DELIVERED', 'PICKUP')).toBe(4);
  });
});
