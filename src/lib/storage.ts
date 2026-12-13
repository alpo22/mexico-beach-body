import { DATA_VERSION, defaultData } from '../defaults';
import type {
  ActivityStatus, AppData, BodyValues, DayTemplate, ExerciseLog, FoodComponent, MealEntry, MealPreset,
  Measurement, Nutrients, WalkSession, WorkoutLog, WorkoutTemplate,
} from '../types';
import { BODY_FIELDS, MEAL_CATEGORIES, NUTRIENT_KEYS } from '../types';

export const STORAGE_KEY = 'mexico-beach-body:data';
export const APP_ID = 'mexico-beach-body';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, def: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : def);
const optNum = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const str = (v: unknown, def: string): string => (typeof v === 'string' ? v : def);
const isISO = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const isCategory = (v: unknown): v is MealEntry['category'] => MEAL_CATEGORIES.includes(v as never);
const STATUSES: ActivityStatus[] = ['pending', 'completed', 'missed'];

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function nutrients(v: unknown, def?: Nutrients): Nutrients {
  const o = isObj(v) ? v : {};
  const out = {} as Nutrients;
  for (const k of NUTRIENT_KEYS) out[k] = Math.max(0, num(o[k], def ? def[k] : 0));
  return out;
}

function bodyValues(v: unknown): BodyValues {
  const o = isObj(v) ? v : {};
  const out: BodyValues = {};
  for (const k of BODY_FIELDS) {
    const n = optNum(o[k]);
    if (n !== undefined && n > 0) out[k] = n;
  }
  return out;
}

function component(v: unknown): FoodComponent | null {
  if (!isObj(v) || typeof v.name !== 'string') return null;
  const base = num(v.baseAmount, 1);
  return {
    id: str(v.id, uid()),
    name: v.name,
    baseAmount: base > 0 ? base : 1,
    amount: Math.max(0, num(v.amount, base)),
    unit: str(v.unit, 'serving'),
    nutrients: nutrients(v.nutrients),
    estimated: v.estimated === true,
    ...(typeof v.note === 'string' && v.note ? { note: v.note } : {}),
  };
}

const components = (v: unknown) => arr(v).map(component).filter((c): c is FoodComponent => c !== null);

function preset(v: unknown): MealPreset | null {
  if (!isObj(v) || typeof v.name !== 'string') return null;
  return {
    id: str(v.id, uid()),
    name: v.name,
    category: isCategory(v.category) ? v.category : 'dinner',
    components: components(v.components),
    treat: v.treat === true,
  };
}

function meal(v: unknown): MealEntry | null {
  if (!isObj(v) || !isISO(v.date) || typeof v.name !== 'string') return null;
  const servings = num(v.servings, 1);
  return {
    id: str(v.id, uid()),
    date: v.date,
    category: isCategory(v.category) ? v.category : 'dinner',
    name: v.name,
    components: components(v.components),
    servings: servings > 0 ? servings : 1,
    treat: v.treat === true,
    ...(typeof v.presetId === 'string' ? { presetId: v.presetId } : {}),
  };
}

const kindOf = (v: unknown): ExerciseLog['kind'] => (v === 'bodyweight' || v === 'time' ? v : 'weight');

function workoutTemplate(v: unknown): WorkoutTemplate | null {
  if (!isObj(v) || typeof v.id !== 'string') return null;
  return {
    id: v.id,
    name: str(v.name, `Workout ${v.id}`),
    exercises: arr(v.exercises).flatMap((e) =>
      isObj(e) && typeof e.name === 'string'
        ? [{ key: str(e.key, e.name), name: e.name, sets: Math.max(1, Math.round(num(e.sets, 3))), reps: str(e.reps, '10'), kind: kindOf(e.kind) }]
        : [],
    ),
  };
}

function workoutLog(v: unknown): WorkoutLog | null {
  if (!isObj(v) || !isISO(v.date)) return null;
  return {
    id: str(v.id, uid()),
    date: v.date,
    workoutId: str(v.workoutId, ''),
    completed: v.completed === true,
    exercises: arr(v.exercises).flatMap((e) =>
      isObj(e) && typeof e.key === 'string'
        ? [{
            key: e.key,
            name: str(e.name, e.key),
            kind: kindOf(e.kind),
            sets: arr(e.sets).map((s) => {
              const o = isObj(s) ? s : {};
              return { weight: optNum(o.weight) ?? null, reps: optNum(o.reps) ?? null, done: o.done === true };
            }),
          }]
        : [],
    ),
  };
}

function walk(v: unknown): WalkSession | null {
  if (!isObj(v) || !isISO(v.date)) return null;
  return { id: str(v.id, uid()), date: v.date, km: Math.max(0, num(v.km, 0)), ...(typeof v.slot === 'string' ? { slot: v.slot } : {}) };
}

function measurement(v: unknown): Measurement | null {
  if (!isObj(v) || !isISO(v.date)) return null;
  const values = bodyValues(v.values);
  if (Object.keys(values).length === 0) return null;
  return { id: str(v.id, uid()), date: v.date, values };
}

function dayTemplate(v: unknown, def: DayTemplate): DayTemplate {
  if (!isObj(v)) return def;
  return {
    walks: Array.isArray(v.walks) ? v.walks.filter((w): w is string => typeof w === 'string') : def.walks,
    workoutId: typeof v.workoutId === 'string' ? v.workoutId : null,
    measure: typeof v.measure === 'boolean' ? v.measure : def.measure,
  };
}

/** Version 1 had weigh-ins on Mon, Wed and Fri. Version 2 has them on Monday only. */
function migrateSchedule(schedule: Record<number, DayTemplate>, version: unknown): Record<number, DayTemplate> {
  if (typeof version === 'number' && version < 2) {
    schedule[3].measure = false;
    schedule[5].measure = false;
  }
  return schedule;
}

type ShareKey = 'calories' | 'protein' | 'fat' | 'sodium';
const SHARE_KEYS: ShareKey[] = ['calories', 'protein', 'fat', 'sodium'];
type Shares = AppData['settings']['mealShares'];

/** The absolute meal targets that versions 1 and 2 had as defaults. */
const OLD_DEFAULT_MEAL_TARGETS: Record<string, Record<ShareKey, number>> = {
  breakfast: { calories: 550, protein: 25, fat: 22, sodium: 500 },
  morningSnack: { calories: 320, protein: 15, fat: 12, sodium: 350 },
  lunch: { calories: 550, protein: 30, fat: 20, sodium: 700 },
  afternoonSnack: { calories: 350, protein: 10, fat: 22, sodium: 250 },
  dinner: { calories: 650, protein: 40, fat: 22, sodium: 700 },
  eveningSnack: { calories: 300, protein: 8, fat: 10, sodium: 350 },
};

/**
 * Before version 3, meals had absolute targets (mealTargets). Now they have shares of the daily target (mealShares).
 * Unchanged old defaults become the new default shares. Edited targets become shares in the same proportions.
 */
function mealShares(s: Obj, def: Shares): Shares {
  if (isObj(s.mealShares)) {
    const ms = s.mealShares;
    return Object.fromEntries(MEAL_CATEGORIES.map((c) => {
      const t = isObj(ms[c]) ? (ms[c] as Obj) : {};
      return [c, Object.fromEntries(SHARE_KEYS.map((k) => [k, Math.max(0, num(t[k], def[c][k]))]))];
    })) as unknown as Shares;
  }
  const mt = isObj(s.mealTargets) ? s.mealTargets : null;
  if (!mt) return def;
  const old = (c: string, k: ShareKey) => {
    const t = isObj(mt[c]) ? (mt[c] as Obj) : {};
    return Math.max(0, num(t[k], OLD_DEFAULT_MEAL_TARGETS[c][k]));
  };
  const out = Object.fromEntries(MEAL_CATEGORIES.map((c) => [c, { ...def[c] }])) as Shares;
  for (const k of SHARE_KEYS) {
    const edited = MEAL_CATEGORIES.some((c) => old(c, k) !== OLD_DEFAULT_MEAL_TARGETS[c][k]);
    const total = MEAL_CATEGORIES.reduce((a, c) => a + old(c, k), 0);
    if (!edited || total <= 0) continue;
    // Whole percents that add up to exactly 100 (largest remainder).
    const exact = MEAL_CATEGORIES.map((c) => (old(c, k) / total) * 100);
    const whole = exact.map(Math.floor);
    const order = exact.map((v, i) => [v - whole[i], i]).sort((a, b) => b[0] - a[0]);
    const missing = 100 - whole.reduce((a, b) => a + b, 0);
    for (let j = 0; j < missing; j++) whole[order[j][1]]++;
    MEAL_CATEGORIES.forEach((c, i) => { out[c][k] = whole[i]; });
  }
  return out;
}

const keep = <T,>(list: (T | null)[]): T[] => list.filter((x): x is T => x !== null);

/**
 * Repairs any stored or imported object into a complete AppData.
 * Missing or invalid values get the defaults. Valid user data is never dropped.
 */
export function normalize(raw: unknown): AppData {
  const d = defaultData();
  const o = isObj(raw) ? raw : {};
  const p = isObj(o.profile) ? o.profile : {};
  const s = isObj(o.settings) ? o.settings : {};
  const th = isObj(s.thresholds) ? s.thresholds : {};
  const sched = isObj(o.schedule) ? o.schedule : {};
  const overrides: AppData['statusOverrides'] = {};
  if (isObj(o.statusOverrides)) {
    for (const [date, day] of Object.entries(o.statusOverrides)) {
      if (!isISO(date) || !isObj(day)) continue;
      for (const [id, st] of Object.entries(day)) {
        if (STATUSES.includes(st as ActivityStatus)) (overrides[date] ??= {})[id] = st as ActivityStatus;
      }
    }
  }

  return {
    version: DATA_VERSION,
    onboarded: o.onboarded === true,
    profile: {
      targetWeight: num(p.targetWeight, d.profile.targetWeight),
      targetWaist: optNum(p.targetWaist) ?? null,
      startDate: isISO(p.startDate) ? p.startDate : d.profile.startDate,
      endDate: isISO(p.endDate) ? p.endDate : d.profile.endDate,
      start: bodyValues(p.start),
    },
    settings: {
      daily: nutrients(s.daily, d.settings.daily),
      walkKm: num(s.walkKm, d.settings.walkKm),
      restSeconds: Math.max(5, num(s.restSeconds, d.settings.restSeconds)),
      mealShares: mealShares(s, d.settings.mealShares),
      thresholds: {
        approachPct: num(th.approachPct, d.settings.thresholds.approachPct),
        highPct: num(th.highPct, d.settings.thresholds.highPct),
        lowProteinPct: num(th.lowProteinPct, d.settings.thresholds.lowProteinPct),
        dailyOverPct: num(th.dailyOverPct, d.settings.thresholds.dailyOverPct),
        dailyHighPct: num(th.dailyHighPct, d.settings.thresholds.dailyHighPct),
      },
    },
    schedule: migrateSchedule(Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((i) => [i, dayTemplate(sched[i], d.schedule[i])])), o.version),
    workouts: Array.isArray(o.workouts) ? keep(o.workouts.map(workoutTemplate)) : d.workouts,
    presets: Array.isArray(o.presets) ? keep(o.presets.map(preset)) : d.presets,
    meals: keep(arr(o.meals).map(meal)),
    workoutLogs: keep(arr(o.workoutLogs).map(workoutLog)),
    walks: keep(arr(o.walks).map(walk)),
    measurements: keep(arr(o.measurements).map(measurement)),
    statusOverrides: overrides,
    lastExportAt: typeof o.lastExportAt === 'string' ? o.lastExportAt : null,
  };
}

export function loadData(): AppData {
  let text: string | null = null;
  try {
    text = localStorage.getItem(STORAGE_KEY);
  } catch {
    return defaultData();
  }
  if (!text) return defaultData();
  try {
    return normalize(JSON.parse(text));
  } catch {
    // Keep the unreadable copy so it is never lost, then start fresh.
    try {
      localStorage.setItem(`${STORAGE_KEY}:corrupt:${Date.now()}`, text);
    } catch { /* storage full: nothing more we can do */ }
    return defaultData();
  }
}

export function saveData(data: AppData): string | null {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : 'Could not save data';
  }
}

export function exportJSON(data: AppData): string {
  return JSON.stringify({ app: APP_ID, exportedAt: new Date().toISOString(), data }, null, 2);
}

export type ImportResult = { ok: true; data: AppData; summary: string } | { ok: false; error: string };

export function parseImport(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' };
  }
  if (!isObj(parsed)) return { ok: false, error: 'This file does not contain app data.' };
  const body = isObj(parsed.data) ? parsed.data : parsed;
  if (parsed.app !== undefined && parsed.app !== APP_ID) return { ok: false, error: 'This file is from a different app.' };
  const known = ['profile', 'settings', 'meals', 'measurements', 'workoutLogs', 'walks', 'presets'];
  if (!known.some((k) => k in body)) return { ok: false, error: 'This file does not contain Mexico Beach Body data.' };
  for (const k of ['meals', 'measurements', 'workoutLogs', 'walks', 'presets', 'workouts']) {
    if (k in body && !Array.isArray(body[k])) return { ok: false, error: `The "${k}" section is damaged.` };
  }
  const data = normalize(body);
  data.onboarded = true;
  const summary = `${data.meals.length} meals, ${data.measurements.length} measurements, ${data.workoutLogs.length} workouts, ${data.walks.length} walks`;
  return { ok: true, data, summary };
}
