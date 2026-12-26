import { CRUSTS, SIZES, type OrderStatus } from '@shared/constants';

export const rupees = (value: number): string =>
  `₹${Math.round(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

export const compactRupees = (value: number): string =>
  value >= 100_000 ? `₹${(value / 100_000).toFixed(1)}L` : value >= 1000 ? `₹${(value / 1000).toFixed(1)}k` : rupees(value);

export const relativeTime = (iso: string | Date): string => {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60_000);
  if (Math.abs(minutes) < 1) return 'just now';
  if (Math.abs(minutes) < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

export const dateTime = (iso: string | Date): string => {
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const sizeLabel = (sizeId: string | null): string =>
  sizeId && sizeId in SIZES ? `${SIZES[sizeId as keyof typeof SIZES].label} ${SIZES[sizeId as keyof typeof SIZES].inches}"` : '';

export const crustLabel = (crustId: string | null): string =>
  crustId && crustId in CRUSTS ? CRUSTS[crustId as keyof typeof CRUSTS].label : '';

export const describeOrderLine = (line: {
  sizeId: string | null;
  crustId: string | null;
  halfName: string | null;
  toppings: { name: string }[];
}): string => {
  const parts: string[] = [];
  if (line.sizeId) parts.push(sizeLabel(line.sizeId));
  if (line.halfName) parts.push(`½ + ½ ${line.halfName}`);
  if (line.crustId) parts.push(crustLabel(line.crustId));
  if (line.toppings.length) parts.push(line.toppings.map((topping) => topping.name).join(', '));
  return parts.join(' · ');
};

export const statusTone: Record<OrderStatus, string> = {
  PLACED: 'bg-accent/15 text-accent border-accent/30',
  CONFIRMED: 'bg-brand/15 text-brand border-brand/30',
  PREPARING: 'bg-brand/15 text-brand border-brand/30',
  READY: 'bg-basil/15 text-basil border-basil/30',
  OUT_FOR_DELIVERY: 'bg-basil/15 text-basil border-basil/30',
  DELIVERED: 'bg-basil/20 text-basil border-basil/40',
  CANCELLED: 'bg-danger/15 text-danger border-danger/30',
};

export const statusLabel = (status: OrderStatus): string =>
  ({
    PLACED: 'Placed',
    CONFIRMED: 'Confirmed',
    PREPARING: 'In the kitchen',
    READY: 'Ready',
    OUT_FOR_DELIVERY: 'Out for delivery',
    DELIVERED: 'Delivered',
    CANCELLED: 'Cancelled',
  })[status];

export const paymentLabel = (method: string): string =>
  ({ UPI: 'UPI', CARD: 'Card', COD: 'Cash on delivery' })[method] ?? method;

export const initials = (name: string): string =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

/** Download helper for the invoice / JSON exports. */
export function downloadTextFile(filename: string, text: string, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
