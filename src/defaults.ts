import type { AppData, DayTemplate, FoodComponent, MealPreset, Nutrients, WorkoutTemplate } from './types';

export const DATA_VERSION = 3;

const n = (calories: number, protein: number, carbs: number, fat: number, fibre: number, sugar: number, sodium: number): Nutrients => ({
  calories, protein, carbs, fat, fibre, sugar, sodium,
});

let seq = 0;
const comp = (
  name: string,
  amount: number,
  unit: string,
  nutrients: Nutrients,
  estimated: boolean,
  opts: { base?: number; note?: string } = {},
): FoodComponent => ({
  id: `c${++seq}`,
  name,
  baseAmount: opts.base ?? amount,
  amount,
  unit,
  nutrients,
  estimated,
  ...(opts.note ? { note: opts.note } : {}),
});

const PEANUT_BUTTER = n(95, 4, 3, 8, 1, 1.5, 70);

export function defaultPresets(): MealPreset[] {
  seq = 0;
  return [
    {
      id: 'p-yogurt', name: 'Greek yogurt bowl', category: 'breakfast', treat: false,
      components: [
        comp('Greek yogurt, plain 2%', 1, 'cup', n(190, 23, 9, 5, 0, 8, 85), true),
        comp('Harvest Crunch Light & Crispy Honey Nut granola', 0.5, 'cup', n(430, 10, 75, 12, 7, 27, 360), false, { base: 1, note: 'Sodium estimated' }),
        comp('Fresh fruit', 0.5, 'cup', n(40, 0.5, 10, 0.2, 2, 7, 1), true),
        comp('Honey', 2, 'tsp', n(43, 0, 11.5, 0, 0, 11.5, 1), true),
      ],
    },
    {
      id: 'p-eggs', name: 'Eggs and toast', category: 'breakfast', treat: false,
      components: [
        comp('Eggs, large', 2, 'egg', n(143, 12.6, 0.7, 9.5, 0, 0.4, 142), true),
        comp('Toast', 2, 'slice', n(160, 8, 28, 2, 4, 4, 280), true),
        comp('Peanut butter', 1, 'tbsp', PEANUT_BUTTER, true),
      ],
    },
    {
      id: 'p-smoothie', name: 'Smoothie and toast', category: 'breakfast', treat: false,
      components: [
        comp('Banana, medium', 1, 'banana', n(105, 1.3, 27, 0.4, 3.1, 14, 1), true),
        comp('Berries', 1, 'cup', n(70, 1, 17, 0.5, 4, 10, 2), true),
        comp('Spinach', 1, 'cup', n(7, 0.9, 1.1, 0.1, 0.7, 0.1, 24), true),
        comp('Protein powder', 0.5, 'scoop', n(120, 24, 3, 1.5, 0, 2, 120), true, { base: 1 }),
        comp('Toast', 1, 'slice', n(80, 4, 14, 1, 2, 2, 140), true),
        comp('Peanut butter', 1, 'tbsp', PEANUT_BUTTER, true),
      ],
    },
    {
      id: 'p-clif', name: 'CLIF Builder bar', category: 'morningSnack', treat: false,
      components: [
        comp('CLIF Builder bar', 1, 'bar', n(280, 20, 31, 9, 2, 18, 280), false, { note: 'Fibre and sodium estimated' }),
      ],
    },
    {
      id: 'p-pure', name: 'Pure Protein bar', category: 'morningSnack', treat: false,
      components: [
        comp('Pure Protein bar', 1, 'bar', n(180, 20, 17, 5, 1, 2, 200), false, { note: 'Only calories and protein known; others estimated' }),
      ],
    },
    {
      id: 'p-turkey', name: 'Turkey sandwich', category: 'lunch', treat: false,
      components: [
        comp('White bun', 1, 'bun', n(150, 5, 28, 2, 1, 4, 260), true),
        comp('Havarti cheese', 1, 'slice', n(80, 5, 1, 7, 0, 0, 130), false),
        comp('Spinach', 0.5, 'cup', n(4, 0.4, 0.5, 0, 0.3, 0, 12), true),
        comp('Honey mustard', 1, 'tbsp', n(30, 0, 5, 1, 0, 4, 120), true),
        comp('Oven-roasted turkey', 4, 'slice', n(60, 11, 1, 0.5, 0, 0, 440), false),
        comp('Snap peas', 0.5, 'cup', n(25, 1, 6, 0, 2, 3, 3), false, { note: 'Calories, fibre and sodium estimated' }),
        comp('Pepperoni stick', 1, 'stick', n(70, 4, 1, 5, 0, 1, 240), false, { note: 'Carbohydrates estimated' }),
      ],
    },
    {
      id: 'p-apple', name: 'Apple and almonds', category: 'afternoonSnack', treat: false,
      components: [
        comp('Apple, medium', 1, 'apple', n(95, 0.5, 25, 0.3, 4.4, 19, 2), true),
        comp('Almonds', 1 / 3, 'cup', n(290, 10, 13, 24, 5, 3, 0), false, { note: 'Fibre estimated' }),
      ],
    },
    {
      id: 'p-cheerios', name: 'Cheerios', category: 'eveningSnack', treat: false,
      components: [
        comp('Cheerios', 2, 'cup', n(100, 3.5, 20, 2, 3, 1.3, 140), true, { base: 1 }),
        comp('1% milk', 0.5, 'cup', n(102, 8, 12, 2.4, 0, 12, 107), true, { base: 1 }),
      ],
    },
  ];
}

export function defaultWorkouts(): WorkoutTemplate[] {
  return [
    {
      id: 'A', name: 'Workout A',
      exercises: [
        { key: 'goblet-squat', name: 'Goblet squat', sets: 3, reps: '12', kind: 'weight' },
        { key: 'db-floor-press', name: 'Dumbbell floor press', sets: 3, reps: '10', kind: 'weight' },
        { key: 'romanian-deadlift', name: 'Romanian deadlift', sets: 3, reps: '12', kind: 'weight' },
        { key: 'push-ups', name: 'Push-ups', sets: 2, reps: 'max', kind: 'bodyweight' },
        { key: 'plank', name: 'Plank', sets: 3, reps: '40 sec', kind: 'time' },
      ],
    },
    {
      id: 'B', name: 'Workout B',
      exercises: [
        { key: 'one-arm-db-row', name: 'One-arm dumbbell row', sets: 3, reps: '12', kind: 'weight' },
        { key: 'db-shoulder-press', name: 'Dumbbell shoulder press', sets: 3, reps: '10', kind: 'weight' },
        { key: 'lateral-raise', name: 'Lateral raises', sets: 3, reps: '12', kind: 'weight' },
        { key: 'db-curl', name: 'Dumbbell curls', sets: 3, reps: '12', kind: 'weight' },
        { key: 'overhead-triceps-extension', name: 'Overhead triceps extension', sets: 3, reps: '12', kind: 'weight' },
      ],
    },
    {
      id: 'C', name: 'Workout C',
      exercises: [
        { key: 'reverse-lunge', name: 'Reverse lunges', sets: 3, reps: '10 per leg', kind: 'weight' },
        { key: 'db-chest-press', name: 'Dumbbell chest press', sets: 3, reps: '12', kind: 'weight' },
        { key: 'bent-over-db-row', name: 'Bent-over dumbbell rows', sets: 3, reps: '12', kind: 'weight' },
        { key: 'romanian-deadlift', name: 'Romanian deadlift', sets: 3, reps: '12', kind: 'weight' },
        { key: 'bicycle-crunch', name: 'Bicycle crunches', sets: 3, reps: '20', kind: 'bodyweight' },
      ],
    },
  ];
}

export function defaultSchedule(): Record<number, DayTemplate> {
  const rest: DayTemplate = { walks: ['Walk'], workoutId: null, measure: false };
  const strength = (id: string, measure = false): DayTemplate => ({ walks: ['Morning walk', 'Evening walk'], workoutId: id, measure });
  return {
    0: { ...rest, walks: [...rest.walks] },
    1: strength('A', true), // weigh-in and waist on Mondays only
    2: { ...rest, walks: [...rest.walks] },
    3: strength('B'),
    4: { ...rest, walks: [...rest.walks] },
    5: strength('C'),
    6: { ...rest, walks: [...rest.walks] },
  };
}

export function defaultData(): AppData {
  return {
    version: DATA_VERSION,
    onboarded: false,
    profile: {
      targetWeight: 165,
      targetWaist: null,
      startDate: '2026-12-14',
      endDate: '2027-01-25',
      start: {},
    },
    settings: {
      daily: n(1950, 160, 190, 63, 30, 40, 1500),
      walkKm: 5,
      restSeconds: 60,
      // Percent of the daily target for each meal. Each column adds up to 100.
      // Dinner gets the most protein. The evening snack is small and simple (for example cereal and milk).
      mealShares: {
        breakfast: { calories: 20, protein: 20, fat: 20, sodium: 17 },
        morningSnack: { calories: 10, protein: 10, fat: 12, sodium: 10 },
        lunch: { calories: 22, protein: 25, fat: 22, sodium: 23 },
        afternoonSnack: { calories: 10, protein: 10, fat: 12, sodium: 8 },
        dinner: { calories: 23, protein: 30, fat: 24, sodium: 22 },
        eveningSnack: { calories: 15, protein: 5, fat: 10, sodium: 20 },
      },
      thresholds: { approachPct: 90, highPct: 120, lowProteinPct: 80, dailyOverPct: 100, dailyHighPct: 110 },
    },
    schedule: defaultSchedule(),
    workouts: defaultWorkouts(),
    presets: defaultPresets(),
    meals: [],
    workoutLogs: [],
    walks: [],
    measurements: [],
    statusOverrides: {},
    lastExportAt: null,
  };
}
