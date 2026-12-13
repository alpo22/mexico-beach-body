import type { ISODate } from '../types';

const pad = (v: number) => String(v).padStart(2, '0');

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromISO(s: ISODate): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function today(): ISODate {
  return toISO(new Date());
}

export function addDays(s: ISODate, days: number): ISODate {
  const d = fromISO(s);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

/** Whole days from a to b (b - a). Uses noon to avoid daylight-saving errors. */
export function daysBetween(a: ISODate, b: ISODate): number {
  const da = fromISO(a), db = fromISO(b);
  da.setHours(12); db.setHours(12);
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

export function weekday(s: ISODate): number {
  return fromISO(s).getDay();
}

export function dateRange(from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

export function fmtShort(s: ISODate): string {
  return fromISO(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function fmtLong(s: ISODate): string {
  return fromISO(s).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

export function fmtWeekdayShort(s: ISODate): string {
  return fromISO(s).toLocaleDateString(undefined, { weekday: 'short' });
}

export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export interface ProgramPosition {
  started: boolean;
  finished: boolean;
  dayNumber: number; // 1-based, clamped to the program
  totalDays: number;
  week: number;
  totalWeeks: number;
  dayOfWeek: number; // 1-7 within the program week
  daysRemaining: number; // days until end date (0 on/after the end date)
  daysUntilStart: number;
}

export function programPosition(start: ISODate, end: ISODate, now: ISODate = today()): ProgramPosition {
  const totalDays = daysBetween(start, end) + 1;
  const offset = daysBetween(start, now);
  const clamped = Math.min(Math.max(offset, 0), totalDays - 1);
  return {
    started: offset >= 0,
    finished: now > end,
    dayNumber: clamped + 1,
    totalDays,
    week: Math.floor(clamped / 7) + 1,
    totalWeeks: Math.ceil(totalDays / 7),
    dayOfWeek: (clamped % 7) + 1,
    daysRemaining: Math.max(daysBetween(now, end), 0),
    daysUntilStart: Math.max(-offset, 0),
  };
}
