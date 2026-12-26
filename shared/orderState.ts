import {
  CANCELLABLE_STATUSES,
  ORDER_STATUS_FLOW,
  type Fulfilment,
  type OrderStatus,
  type Role,
} from './constants';

/**
 * Who is allowed to perform which status transition.
 * Enforced on the server on every status change; the UI mirrors it with disabled buttons.
 */
export const TRANSITION_ROLES: Record<string, Role[]> = {
  'PLACED->CONFIRMED': ['KITCHEN', 'ADMIN'],
  'PLACED->CANCELLED': ['CUSTOMER', 'ADMIN'],
  'CONFIRMED->PREPARING': ['KITCHEN', 'ADMIN'],
  'CONFIRMED->CANCELLED': ['CUSTOMER', 'ADMIN'],
  'PREPARING->READY': ['KITCHEN', 'ADMIN'],
  'READY->OUT_FOR_DELIVERY': ['RIDER', 'KITCHEN', 'ADMIN'],
  'READY->DELIVERED': ['KITCHEN', 'ADMIN'], // pickup handover
  'OUT_FOR_DELIVERY->DELIVERED': ['RIDER', 'ADMIN'],
};

export function isTerminal(status: OrderStatus): boolean {
  return status === 'DELIVERED' || status === 'CANCELLED';
}

export function canCancel(status: OrderStatus): boolean {
  return CANCELLABLE_STATUSES.includes(status);
}

export function nextStatuses(status: OrderStatus, fulfilment: Fulfilment): OrderStatus[] {
  return ORDER_STATUS_FLOW[status].filter((next) => {
    if (fulfilment === 'PICKUP' && next === 'OUT_FOR_DELIVERY') return false;
    if (fulfilment === 'DELIVERY' && status === 'READY' && next === 'DELIVERED') return false;
    return true;
  });
}

export function canTransition(
  from: OrderStatus,
  to: OrderStatus,
  role: Role,
  fulfilment: Fulfilment = 'DELIVERY',
): boolean {
  if (!ORDER_STATUS_FLOW[from]?.includes(to)) return false;
  if (fulfilment === 'PICKUP' && to === 'OUT_FOR_DELIVERY') return false;
  if (fulfilment === 'DELIVERY' && from === 'READY' && to === 'DELIVERED') return false;
  const allowed = TRANSITION_ROLES[`${from}->${to}`] ?? [];
  return allowed.includes(role);
}

/** Delivery only completes with the customer's 4-digit PIN. */
export function requiresDeliveryPin(from: OrderStatus, to: OrderStatus): boolean {
  return from === 'OUT_FOR_DELIVERY' && to === 'DELIVERED';
}

export function progressIndex(status: OrderStatus, fulfilment: Fulfilment): number {
  const steps =
    fulfilment === 'PICKUP'
      ? (['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERED'] as OrderStatus[])
      : (['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED'] as OrderStatus[]);
  if (status === 'CANCELLED') return -1;
  return steps.indexOf(status);
}

export function progressSteps(fulfilment: Fulfilment): OrderStatus[] {
  return fulfilment === 'PICKUP'
    ? ['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'DELIVERED']
    : ['PLACED', 'CONFIRMED', 'PREPARING', 'READY', 'OUT_FOR_DELIVERY', 'DELIVERED'];
}
