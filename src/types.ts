export type ISODate = string; // 'YYYY-MM-DD' in local time

export interface Nutrients {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  sugar: number;
  sodium: number; // mg
}

export const NUTRIENT_KEYS: (keyof Nutrients)[] = ['calories', 'protein', 'carbs', 'fat', 'fibre', 'sugar', 'sodium'];

export const MEAL_CATEGORIES = [
  'breakfast',
  'morningSnack',
  'lunch',
  'afternoonSnack',
  'dinner',
  'eveningSnack',
] as const;
export type MealCategory = (typeof MEAL_CATEGORIES)[number];

/** One ingredient of a meal. Nutrients are for baseAmount; amount scales them. */
export interface FoodComponent {
  id: string;
  name: string;
  baseAmount: number;
  amount: number;
  unit: string;
  nutrients: Nutrients;
  estimated: boolean;
  note?: string; // e.g. 'Sodium estimated'
}

export interface MealPreset {
  id: string;
  name: string;
  category: MealCategory;
  components: FoodComponent[];
  treat: boolean; // donut, cookie, pie, candy and so on: always red
}

export interface MealEntry {
  id: string;
  date: ISODate;
  category: MealCategory;
  name: string;
  components: FoodComponent[];
  servings: number;
  treat: boolean;
  presetId?: string;
}

export interface Exercise {
  key: string; // history key; same key = same exercise across workouts
  name: string;
  sets: number;
  reps: string; // '12', '10 per leg', '40 sec', 'max'
  kind: 'weight' | 'bodyweight' | 'time';
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  exercises: Exercise[];
}

export interface SetLog {
  weight: number | null;
  reps: number | null;
  done: boolean;
}

export interface ExerciseLog {
  key: string;
  name: string;
  kind: Exercise['kind'];
  sets: SetLog[];
}

export interface WorkoutLog {
  id: string;
  date: ISODate;
  workoutId: string;
  completed: boolean;
  exercises: ExerciseLog[];
}

export interface WalkSession {
  id: string;
  date: ISODate;
  km: number;
  slot?: string; // activity id of the scheduled walk it completes
}

export type BodyField = 'weight' | 'waist' | 'chest' | 'hips' | 'neck' | 'armL' | 'armR' | 'thighL' | 'thighR';
export const BODY_FIELDS: BodyField[] = ['weight', 'waist', 'chest', 'hips', 'neck', 'armL', 'armR', 'thighL', 'thighR'];
export const OPTIONAL_BODY_FIELDS: BodyField[] = ['chest', 'hips', 'neck', 'armL', 'armR', 'thighL', 'thighR'];

export type BodyValues = Partial<Record<BodyField, number>>;

export interface Measurement {
  id: string;
  date: ISODate;
  values: BodyValues; // weight in lb, the rest in inches
}

export type ActivityStatus = 'pending' | 'completed' | 'missed';
export type ActivityKind = 'walk' | 'workout' | 'measure';

export interface DayTemplate {
  walks: string[]; // labels, e.g. 'Morning walk'
  workoutId: string | null;
  measure: boolean;
}

/** Absolute targets for one meal. Calculated from the daily targets and the meal shares. */
export interface MealTarget {
  calories: number; // upper limit
  protein: number; // minimum
  fat: number; // upper limit
  sodium: number; // upper limit
}

export interface Thresholds {
  approachPct: number; // meal value >= this % of limit = yellow "approaching"
  highPct: number; // meal value > this % of limit = red
  lowProteinPct: number; // protein < this % of target = yellow
  dailyOverPct: number; // daily value > this % of limit = yellow
  dailyHighPct: number; // daily value > this % of limit = red
}

export interface Profile {
  targetWeight: number;
  targetWaist: number | null;
  startDate: ISODate;
  endDate: ISODate;
  start: BodyValues;
}

export interface Settings {
  daily: Nutrients; // protein and fibre are minimums, the rest are upper limits
  walkKm: number;
  restSeconds: number;
  /** Percent of each daily target that each meal gets. Each column adds up to 100. */
  mealShares: Record<MealCategory, MealTarget>;
  thresholds: Thresholds;
}

export interface AppData {
  version: number;
  onboarded: boolean;
  profile: Profile;
  settings: Settings;
  schedule: Record<number, DayTemplate>; // 0 = Sunday
  workouts: WorkoutTemplate[];
  presets: MealPreset[];
  meals: MealEntry[];
  workoutLogs: WorkoutLog[];
  walks: WalkSession[];
  measurements: Measurement[];
  statusOverrides: Record<ISODate, Record<string, ActivityStatus>>;
  lastExportAt: string | null;
}
