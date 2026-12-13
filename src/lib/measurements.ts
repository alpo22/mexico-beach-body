import type { AppData, BodyField, ISODate } from '../types';

export const BODY_LABELS: Record<BodyField, string> = {
  weight: 'Weight',
  waist: 'Waist',
  chest: 'Chest',
  hips: 'Hips',
  neck: 'Neck',
  armL: 'Left arm',
  armR: 'Right arm',
  thighL: 'Left thigh',
  thighR: 'Right thigh',
};

export const unitOf = (f: BodyField) => (f === 'weight' ? 'lb' : 'in');

export const WAIST_INSTRUCTIONS =
  'Measure at belly-button level. Stand naturally with your abdomen relaxed. Keep the tape snug, but do not compress the skin. Read it after a normal exhale.';

/** Recorded points only, oldest first. No interpolation. */
export function series(data: AppData, f: BodyField): { date: ISODate; value: number }[] {
  return data.measurements
    .filter((m) => m.values[f] != null)
    .map((m) => ({ date: m.date, value: m.values[f]! }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function latestValue(data: AppData, f: BodyField) {
  const s = series(data, f);
  return s.length ? s[s.length - 1] : null;
}

/** Starting value from Settings, else the first recorded value. */
export function startValue(data: AppData, f: BodyField): number | null {
  return data.profile.start[f] ?? series(data, f)[0]?.value ?? null;
}

export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;

export function fmtHeight(inches: number): string {
  const ft = Math.floor(inches / 12);
  const rest = Math.round((inches - ft * 12) * 10) / 10;
  return `${ft}′${rest}″`;
}
