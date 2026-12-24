import { defaultData } from '../defaults';
import type { AppData, ExerciseLog, FoodComponent, MealCategory, MealEntry, Nutrients } from '../types';
import { activitiesFor } from './activities';
import { addDays, dateRange, today, weekday } from './dates';

export const DEMO_BACKUP_KEY = 'mexico-beach-body:pre-demo';

export function inDemo(): boolean {
  try {
    return localStorage.getItem(DEMO_BACKUP_KEY) !== null;
  } catch {
    return false;
  }
}

/** Small seeded random generator, so the demo looks the same every time. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const n = (calories: number, protein: number, carbs: number, fat: number, fibre: number, sugar: number, sodium: number): Nutrients => ({
  calories, protein, carbs, fat, fibre, sugar, sodium,
});

/**
 * Whole-day totals, chosen so the history table shows every colour.
 * Daily targets: kcal ≤1950, protein ≥160, carbs ≤190, fat ≤63, fibre ≥30, sugar ≤40, sodium ≤1500.
 */
const DAY_PROFILES: { label: string; total: Nutrients; treat?: boolean }[] = [
  { label: 'all green', total: n(1850, 170, 172, 58, 32, 35, 1350) },
  { label: 'slightly over', total: n(2010, 150, 199, 62, 28, 43, 1580) },
  { label: 'salty', total: n(1900, 165, 185, 60, 31, 38, 2300) },
  { label: 'all green', total: n(1720, 163, 160, 52, 35, 28, 1220) },
  { label: 'low protein', total: n(1800, 138, 180, 55, 30, 31, 1420) },
  { label: 'pizza night', total: n(2420, 140, 262, 96, 22, 52, 2150), treat: true },
  { label: 'all green', total: n(1880, 172, 178, 60, 33, 36, 1440) },
  { label: 'slightly over', total: n(1990, 158, 194, 66, 29, 41, 1610) },
  { label: 'very low protein', total: n(1650, 105, 182, 54, 26, 39, 1300) },
  { label: 'salty', total: n(1940, 161, 187, 61, 30, 37, 1980) },
  { label: 'all green', total: n(1790, 166, 168, 55, 31, 33, 1290) },
  { label: 'over on fat', total: n(2080, 152, 176, 78, 30, 34, 1490) },
  { label: 'all green', total: n(1860, 168, 175, 57, 34, 30, 1380) },
];

/** How a day is split over the meals, with names to rotate through. */
const MEAL_PLAN: { category: MealCategory; share: number; names: string[] }[] = [
  { category: 'breakfast', share: 0.24, names: ['Greek yogurt bowl', 'Eggs and toast', 'Smoothie and toast', 'Protein oats'] },
  { category: 'morningSnack', share: 0.1, names: ['CLIF Builder bar', 'Pure Protein bar', 'Protein shake'] },
  { category: 'lunch', share: 0.26, names: ['Turkey sandwich', 'Chicken wrap', 'Tuna salad bowl', 'Leftover chili'] },
  { category: 'afternoonSnack', share: 0.1, names: ['Apple and almonds', 'Cottage cheese and berries', 'Beef jerky and an orange'] },
  { category: 'dinner', share: 0.3, names: ['Grilled chicken, rice and broccoli', 'Salmon, potatoes and salad', 'Beef chili', 'Turkey tacos (3)', 'Shrimp stir-fry', 'Pork tenderloin and veg'] },
];

const START_WEIGHTS: Record<string, number> = {
  'goblet-squat': 35, 'db-floor-press': 30, 'romanian-deadlift': 40, 'one-arm-db-row': 35, 'db-shoulder-press': 25,
  'lateral-raise': 10, 'db-curl': 20, 'overhead-triceps-extension': 20, 'reverse-lunge': 20, 'db-chest-press': 35,
  'bent-over-db-row': 30,
};

/** Two weeks of made-up data. Today is day 14 of the program, partly done. */
export function demoData(): AppData {
  const r = rng(42);
  const now = today();
  const d = defaultData();
  const start = addDays(now, -13);
  d.onboarded = true;
  d.profile.startDate = start;
  if (d.profile.endDate <= addDays(now, 7)) d.profile.endDate = addDays(start, 42);
  d.profile.start = { weight: 186, waist: 38.5, chest: 42, hips: 40, neck: 16, armL: 14, armR: 14.25, thighL: 23, thighR: 23.25 };
  d.lastExportAt = new Date().toISOString();

  let id = 0;
  const uid = () => `demo${++id}`;
  const addMeal = (date: string, category: MealCategory, name: string, components: FoodComponent[], extra: Partial<MealEntry> = {}) =>
    d.meals.push({ id: uid(), date, category, name, components: structuredClone(components), servings: 1, treat: false, ...extra });
  const custom = (name: string, nutrients: Nutrients): FoodComponent[] => [
    { id: uid(), name, baseAmount: 1, amount: 1, unit: 'serving', nutrients, estimated: true },
  ];

  const sessions: Record<string, number> = {};
  const days = dateRange(start, now);
  let skippedWorkout = false;

  days.forEach((date, i) => {
    const isToday = date === now;

    // ----- Meals: each day follows one profile. Today has only breakfast and lunch so far. -----
    const profile = DAY_PROFILES[i % DAY_PROFILES.length];
    for (const [mi, m] of MEAL_PLAN.entries()) {
      if (isToday && m.category !== 'breakfast' && m.category !== 'lunch') continue;
      const part = Object.fromEntries(
        Object.entries(profile.total).map(([k, v]) => [k, Math.round(v * m.share * 10) / 10]),
      ) as unknown as Nutrients;
      const pizza = profile.treat && m.category === 'dinner';
      const donut = profile.treat && m.category === 'afternoonSnack';
      const name = pizza ? 'Pizza, 3 slices' : donut ? 'Glazed donut' : m.names[(i + mi) % m.names.length];
      addMeal(date, m.category, name, custom(name, part), { treat: donut });
    }

    // ----- Walks -----
    const acts = activitiesFor(d, date);
    for (const a of acts.filter((x) => x.kind === 'walk')) {
      if (isToday && a.id !== 'walk:0') continue;
      if (!isToday && r() < 0.12) continue; // missed now and then
      const each = d.settings.walkKm / acts.filter((x) => x.kind === 'walk').length;
      d.walks.push({ id: uid(), date, km: Math.round((each * (0.8 + r() * 0.45)) * 10) / 10, slot: a.id });
    }
    if (!isToday && r() < 0.15) d.walks.push({ id: uid(), date, km: Math.round((1 + r() * 1.5) * 10) / 10 });

    // ----- Weigh-ins (Mondays) -----
    const wd = weekday(date);
    if (wd === 1) {
      const weight = Math.round((186 - i * 0.24 + (r() - 0.5) * 0.9) * 10) / 10;
      const waist = Math.round((38.5 - i * 0.05 + (r() - 0.5) * 0.15) * 4) / 4;
      const values: AppData['measurements'][number]['values'] = { weight, waist };
      if (i >= 6 && !d.measurements.some((m) => m.values.chest)) {
        Object.assign(values, { chest: 41.75, hips: 39.5, neck: 15.75, armL: 14.25, armR: 14.5, thighL: 22.75, thighR: 23 });
      }
      d.measurements.push({ id: uid(), date, values });
    }

    // ----- Workouts -----
    const w = acts.find((a) => a.kind === 'workout');
    // One missed session: the first workout from day 10 on, whatever the weekday.
    const skip = !!w && !isToday && i >= 9 && !skippedWorkout;
    if (skip) skippedWorkout = true;
    if (w && !isToday && !skip) {
      const tpl = d.workouts.find((x) => x.id === w.workoutId)!;
      const exercises: ExerciseLog[] = tpl.exercises.map((e) => {
        const count = (sessions[e.key] = (sessions[e.key] ?? 0) + 1);
        const step = (START_WEIGHTS[e.key] ?? 20) <= 15 ? 2.5 : 5;
        const weight = e.kind === 'weight' ? (START_WEIGHTS[e.key] ?? 20) + (count - 1) * step : null;
        const target = Number(e.reps.match(/\d+/)?.[0] ?? 15);
        return {
          key: e.key, name: e.name, kind: e.kind,
          sets: Array.from({ length: e.sets }, (_, s) => ({
            weight,
            reps: e.reps === 'max' ? 18 + count - s * 3 : e.kind === 'time' ? target + count * 5 : Math.max(target - (s === e.sets - 1 && r() < 0.4 ? 2 : 0), 1),
            done: true,
          })),
        };
      });
      d.workoutLogs.push({ id: uid(), date, workoutId: tpl.id, completed: true, exercises });
    }
  });

  return d;
}
