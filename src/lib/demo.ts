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

const DINNERS: [string, Nutrients][] = [
  ['Grilled chicken, rice and broccoli', n(610, 52, 62, 14, 6, 4, 540)],
  ['Salmon, potatoes and salad', n(680, 44, 48, 30, 6, 5, 620)],
  ['Beef chili', n(590, 41, 45, 22, 12, 9, 1180)],
  ['Turkey tacos (3)', n(640, 38, 54, 27, 7, 5, 960)],
  ['Pizza, 3 slices', n(860, 36, 96, 34, 5, 10, 1890)],
  ['Shrimp stir-fry with noodles', n(560, 39, 66, 13, 5, 12, 1350)],
  ['Pork tenderloin and roasted veg', n(520, 46, 34, 18, 7, 9, 480)],
];

const TREATS: [string, Nutrients][] = [
  ['Chocolate chip cookie', n(220, 2, 30, 11, 1, 18, 160)],
  ['Glazed donut', n(260, 4, 31, 14, 1, 15, 230)],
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
  const preset = (pid: string) => d.presets.find((p) => p.id === pid)!;
  const addMeal = (date: string, category: MealCategory, name: string, components: FoodComponent[], extra: Partial<MealEntry> = {}) =>
    d.meals.push({ id: uid(), date, category, name, components: structuredClone(components), servings: 1, treat: false, ...extra });
  const addPreset = (date: string, pid: string, change?: (c: FoodComponent[]) => void) => {
    const p = preset(pid);
    const comps = structuredClone(p.components);
    change?.(comps);
    addMeal(date, p.category, p.name, comps, { presetId: p.id });
  };
  const custom = (name: string, nutrients: Nutrients): FoodComponent[] => [
    { id: uid(), name, baseAmount: 1, amount: 1, unit: 'serving', nutrients, estimated: true },
  ];

  const sessions: Record<string, number> = {};
  const days = dateRange(start, now);

  days.forEach((date, i) => {
    const isToday = date === now;

    // ----- Meals -----
    addPreset(date, ['p-yogurt', 'p-eggs', 'p-smoothie'][i % 3]);
    if (r() < 0.6) addPreset(date, r() < 0.5 ? 'p-clif' : 'p-pure');
    addPreset(date, 'p-turkey');
    if (!isToday) {
      // From week 2, a smaller almond serving.
      if (r() < 0.7) addPreset(date, 'p-apple', (c) => { if (i >= 7) c[1].amount = 0.25; });
      const [dn, dv] = DINNERS[i % DINNERS.length];
      addMeal(date, 'dinner', dn, custom(dn, dv));
      if (r() < 0.4) addPreset(date, 'p-cheerios');
      if (i % 5 === 2) {
        const [tn, tv] = TREATS[i % 2];
        addMeal(date, 'eveningSnack', tn, custom(tn, tv), { treat: true });
      }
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

    // ----- Weigh-ins (Mon, Wed, Fri) -----
    const wd = weekday(date);
    if (wd === 1 || wd === 3 || wd === 5) {
      const weight = Math.round((186 - i * 0.24 + (r() - 0.5) * 0.9) * 10) / 10;
      const waist = Math.round((38.5 - i * 0.05 + (r() - 0.5) * 0.15) * 4) / 4;
      const values: AppData['measurements'][number]['values'] = { weight, waist };
      if (i >= 6 && i <= 8 && !d.measurements.some((m) => m.values.chest)) {
        Object.assign(values, { chest: 41.75, hips: 39.5, neck: 15.75, armL: 14.25, armR: 14.5, thighL: 22.75, thighR: 23 });
      }
      d.measurements.push({ id: uid(), date, values });
    }

    // ----- Workouts -----
    const w = acts.find((a) => a.kind === 'workout');
    if (w && !isToday && !(i === 9)) { // one missed session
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
