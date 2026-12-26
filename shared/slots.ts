import { CLOSE_HOUR, OPEN_HOUR, SLOT_LEAD_MINUTES, SLOT_STEP_MINUTES } from './constants';

export interface Slot {
  /** Stable id: `YYYY-MM-DDTHH:mm` in the restaurant's local time. */
  id: string;
  /** `1:30 PM` */
  time: string;
  /** `Today` / `Tomorrow` / `Wed 31 Dec` */
  day: string;
  startsAt: string;
  available: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');

export const dateKey = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export function formatTime(date: Date): string {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHour}:${pad(minutes)} ${suffix}`;
}

function dayLabel(offset: number, date: Date): string {
  if (offset === 0) return 'Today';
  if (offset === 1) return 'Tomorrow';
  return date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}

export interface BuildSlotsOptions {
  days?: number;
  leadMinutes?: number;
  stepMinutes?: number;
  openHour?: number;
  closeHour?: number;
}

/** Slots for today (and tomorrow by default), each pre-checked against the prep lead time. */
export function buildSlots(now: Date, options: BuildSlotsOptions = {}): Slot[] {
  const {
    days = 2,
    leadMinutes = SLOT_LEAD_MINUTES,
    stepMinutes = SLOT_STEP_MINUTES,
    openHour = OPEN_HOUR,
    closeHour = CLOSE_HOUR,
  } = options;
  const earliest = new Date(now.getTime() + leadMinutes * 60_000);
  const slots: Slot[] = [];

  for (let dayOffset = 0; dayOffset < days; dayOffset += 1) {
    const dayStart = new Date(now);
    dayStart.setDate(dayStart.getDate() + dayOffset);
    dayStart.setHours(openHour, 0, 0, 0);
    const dayEnd = new Date(dayStart);
    dayEnd.setHours(closeHour, 0, 0, 0);
    const lastSlot = new Date(dayEnd.getTime() - stepMinutes * 60_000);

    for (let cursor = new Date(dayStart); cursor <= lastSlot; cursor = new Date(cursor.getTime() + stepMinutes * 60_000)) {
      const startsAt = new Date(cursor);
      slots.push({
        id: `${dateKey(startsAt)}T${pad(startsAt.getHours())}:${pad(startsAt.getMinutes())}`,
        time: formatTime(startsAt),
        day: dayLabel(dayOffset, startsAt),
        startsAt: startsAt.toISOString(),
        available: startsAt.getTime() >= earliest.getTime(),
      });
    }
  }

  return slots;
}

export function findSlot(now: Date, slotId: string): Slot | null {
  return buildSlots(now).find((slot) => slot.id === slotId) ?? null;
}

export function isSlotBookable(now: Date, slotId: string): boolean {
  const slot = findSlot(now, slotId);
  return Boolean(slot?.available);
}

/** `Today · 1:30 PM` — used in emails, invoices and order cards. */
export function slotLabel(slotId: string): string {
  const [day, time] = slotId.split('T');
  if (!time) return slotId;
  const [hourText, minuteText] = time.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  const today = dateKey(new Date());
  const tomorrow = dateKey(new Date(Date.now() + 86_400_000));
  const dayLabelText = day === today ? 'Today' : day === tomorrow ? 'Tomorrow' : day;
  return `${dayLabelText} · ${displayHour}:${pad(minute)} ${suffix}`;
}

/** Rough promise time in minutes, used for the ETA on the tracker. */
export function etaMinutesFor(status: string): number | null {
  switch (status) {
    case 'PLACED':
      return 38;
    case 'CONFIRMED':
      return 32;
    case 'PREPARING':
      return 22;
    case 'READY':
      return 12;
    case 'OUT_FOR_DELIVERY':
      return 7;
    default:
      return null;
  }
}
