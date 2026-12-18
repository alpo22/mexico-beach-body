import type { FoodComponent, ISODate, MealCategory, MealEntry, MealTarget, Nutrients, Settings, Thresholds } from '../types';
import { NUTRIENT_KEYS } from '../types';

export const CATEGORY_LABELS: Record<MealCategory, string> = {
  breakfast: 'Breakfast',
  morningSnack: 'Morning snack',
  lunch: 'Lunch',
  afternoonSnack: 'Afternoon snack',
  dinner: 'Dinner',
  eveningSnack: 'Evening snack',
};

export const NUTRIENT_LABELS: Record<keyof Nutrients, string> = {
  calories: 'Calories',
  protein: 'Protein',
  carbs: 'Carbs',
  fat: 'Fat',
  fibre: 'Fibre',
  sugar: 'Sugar',
  sodium: 'Sodium',
};

export const NUTRIENT_UNITS: Record<keyof Nutrients, string> = {
  calories: 'kcal', protein: 'g', carbs: 'g', fat: 'g', fibre: 'g', sugar: 'g', sodium: 'mg',
};

/** Nutrients where the target is a minimum to reach. All others are upper limits. */
export const MINIMUM_NUTRIENTS: (keyof Nutrients)[] = ['protein', 'fibre'];

export const zeroNutrients = (): Nutrients => ({ calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, sugar: 0, sodium: 0 });

export function addNutrients(a: Nutrients, b: Nutrients, factor = 1): Nutrients {
  const out = { ...a };
  for (const k of NUTRIENT_KEYS) out[k] = a[k] + (b[k] || 0) * factor;
  return out;
}

export function componentNutrients(c: FoodComponent): Nutrients {
  const factor = c.baseAmount > 0 ? c.amount / c.baseAmount : 0;
  return addNutrients(zeroNutrients(), c.nutrients, factor);
}

export function mealNutrients(m: { components: FoodComponent[]; servings?: number }): Nutrients {
  const servings = m.servings ?? 1;
  return m.components.reduce((acc, c) => addNutrients(acc, componentNutrients(c), servings), zeroNutrients());
}

export function dayMeals(meals: MealEntry[], date: ISODate): MealEntry[] {
  return meals.filter((m) => m.date === date);
}

export function dayTotals(meals: MealEntry[], date: ISODate): Nutrients {
  return dayMeals(meals, date).reduce((acc, m) => addNutrients(acc, mealNutrients(m)), zeroNutrients());
}

export function hasEstimates(m: { components: FoodComponent[] }): boolean {
  return m.components.some((c) => c.estimated || !!c.note);
}

export function fmtNum(v: number, digits = 0): string {
  const r = Math.round(v * 10 ** digits) / 10 ** digits;
  return r.toLocaleString(undefined, { maximumFractionDigits: digits });
}

export function fmtNutrient(k: keyof Nutrients, v: number): string {
  const digits = k === 'calories' || k === 'sodium' ? 0 : v < 10 ? 1 : 0;
  return `${fmtNum(v, digits)} ${NUTRIENT_UNITS[k]}`;
}

const FRACTIONS: [number, string][] = [
  [0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾'],
];

/** 0.333 → '⅓', 1.5 → '1½', 2 → '2'. */
export function fmtAmount(v: number): string {
  const whole = Math.floor(v + 1e-6);
  const frac = v - whole;
  if (frac < 0.01) return String(whole);
  const match = FRACTIONS.find(([f]) => Math.abs(f - frac) < 0.01);
  if (match) return `${whole || ''}${match[1]}`;
  return fmtNum(v, 2);
}

// ---------- Traffic-light ratings ----------

export type Light = 'green' | 'yellow' | 'red' | 'none';
export type Issue = 'calories' | 'protein' | 'fat' | 'sodium' | 'treat' | 'ok' | 'empty';

export interface Reason {
  level: Light;
  issue: Issue;
  text: string;
  detail?: string; // amounts, for example '18 of 40 g'
}

export interface Rating {
  level: Light;
  reasons: Reason[];
}

export const ISSUE_ICONS: Record<Issue, string> = {
  calories: '🔥',
  protein: '💪',
  fat: '🐷',
  sodium: '🧂',
  treat: '🍩',
  ok: '✓',
  empty: '–',
};

const LEVEL_ORDER: Light[] = ['none', 'green', 'yellow', 'red'];
const worst = (reasons: Reason[]): Light =>
  reasons.reduce<Light>((w, r) => (LEVEL_ORDER.indexOf(r.level) > LEVEL_ORDER.indexOf(w) ? r.level : w), 'green');

const LIMIT_NAMES = { calories: 'calories', fat: 'fat', sodium: 'sodium' } as const;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Rate one meal against the targets of its own category. */
export function rateMeal(totals: Nutrients, target: MealTarget, t: Thresholds, treat = false): Rating {
  const reasons: Reason[] = [];
  if (treat) reasons.push({ level: 'red', issue: 'treat', text: 'Treat' });

  for (const k of ['calories', 'fat', 'sodium'] as const) {
    const limit = target[k];
    if (!(limit > 0)) continue;
    const pct = (totals[k] / limit) * 100;
    const name = LIMIT_NAMES[k];
    const detail = `${fmtNum(totals[k], 0)} of ${fmtNum(limit, 0)} ${NUTRIENT_UNITS[k]}`;
    if (pct > t.highPct) reasons.push({ level: 'red', issue: k, text: `High ${name}`, detail });
    else if (pct > 100) reasons.push({ level: 'yellow', issue: k, text: `${cap(name)} above limit`, detail });
    else if (pct >= t.approachPct) reasons.push({ level: 'yellow', issue: k, text: `${cap(name)} approaching limit`, detail });
  }

  if (target.protein > 0 && totals.protein < (target.protein * t.lowProteinPct) / 100) {
    reasons.push({ level: 'yellow', issue: 'protein', text: 'Low protein', detail: `${fmtNum(totals.protein, 0)} of ${fmtNum(target.protein, 0)} g` });
  }

  if (reasons.length === 0) return { level: 'green', reasons: [{ level: 'green', issue: 'ok', text: 'Within targets' }] };
  // Show the most serious reasons first.
  reasons.sort((a, b) => LEVEL_ORDER.indexOf(b.level) - LEVEL_ORDER.indexOf(a.level));
  return { level: worst(reasons), reasons };
}

/** A meal's absolute targets: its share of each daily target. */
export function mealTarget(s: Settings, c: MealCategory): MealTarget {
  const sh = s.mealShares[c];
  return {
    calories: (s.daily.calories * sh.calories) / 100,
    protein: (s.daily.protein * sh.protein) / 100,
    fat: (s.daily.fat * sh.fat) / 100,
    sodium: (s.daily.sodium * sh.sodium) / 100,
  };
}

export function rateMealEntry(m: MealEntry | { category: MealCategory; components: FoodComponent[]; servings?: number; treat: boolean }, s: Settings): Rating {
  return rateMeal(mealNutrients(m), mealTarget(s, m.category), s.thresholds, m.treat);
}

/** Rate a whole day's totals against the daily targets. */
export function rateDay(totals: Nutrients, mealCount: number, s: Settings): Rating {
  if (mealCount === 0) return { level: 'none', reasons: [{ level: 'none', issue: 'empty', text: 'No meals logged' }] };
  const t = s.thresholds;
  const reasons: Reason[] = [];
  for (const k of ['calories', 'fat', 'sodium'] as const) {
    const limit = s.daily[k];
    if (!(limit > 0)) continue;
    const pct = (totals[k] / limit) * 100;
    if (pct > t.dailyHighPct) reasons.push({ level: 'red', issue: k, text: `Daily ${k} too high` });
    else if (pct > t.dailyOverPct) reasons.push({ level: 'yellow', issue: k, text: `${cap(k)} above target` });
  }
  // Same rule as the protein cell in the history table.
  if (s.daily.protein > 0 && totals.protein < (s.daily.protein * t.lowProteinPct) / 100) {
    reasons.push({ level: 'red', issue: 'protein', text: 'Protein far below target' });
  } else if (s.daily.protein > 0 && totals.protein < s.daily.protein) {
    reasons.push({ level: 'yellow', issue: 'protein', text: 'Protein below target' });
  }
  if (reasons.length === 0) return { level: 'green', reasons: [{ level: 'green', issue: 'ok', text: 'Daily nutrition on target' }] };
  reasons.sort((a, b) => LEVEL_ORDER.indexOf(b.level) - LEVEL_ORDER.indexOf(a.level));
  return { level: worst(reasons), reasons };
}

/** Colour of one cell in the daily history table. */
export function cellLevel(k: keyof Nutrients, value: number, s: Settings): Light {
  const target = s.daily[k];
  if (!(target > 0)) return 'none';
  const pct = (value / target) * 100;
  if (MINIMUM_NUTRIENTS.includes(k)) {
    if (pct >= 100) return 'green';
    if (pct >= s.thresholds.lowProteinPct) return 'yellow';
    return 'red';
  }
  if (pct > s.thresholds.dailyHighPct) return 'red';
  if (pct > s.thresholds.dailyOverPct) return 'yellow';
  return 'green';
}

export const LEVEL_LABEL: Record<Light, string> = { green: 'Good', yellow: 'Caution', red: 'High', none: 'No data' };

// ---------- ChatGPT / LLM helper ----------

export function llmPrompt(description: string): string {
  return [
    'Estimate the nutrition for this meal as I ate it (one serving):',
    description.trim() || '<describe the meal and amounts here>',
    '',
    'Reply only with these 7 lines, numbers only, no ranges:',
    'Calories: ',
    'Protein (g): ',
    'Carbohydrates (g): ',
    'Fat (g): ',
    'Fibre (g): ',
    'Sugar (g): ',
    'Sodium (mg): ',
  ].join('\n');
}

const PATTERNS: [keyof Nutrients, RegExp][] = [
  ['calories', /(?:calories|energy|kcal)[^\d\n]*?(\d+(?:[.,]\d+)?)/i],
  ['protein', /protein[^\d\n]*?(\d+(?:[.,]\d+)?)/i],
  ['carbs', /carb(?:ohydrate)?s?[^\d\n]*?(\d+(?:[.,]\d+)?)/i],
  ['fat', /(?:total\s+)?fat[^\d\n]*?(\d+(?:[.,]\d+)?)/i],
  ['fibre', /fib(?:re|er)[^\d\n]*?(\d+(?:[.,]\d+)?)/i],
  ['sugar', /sugars?[^\d\n]*?(\d+(?:[.,]\d+)?)/i],
  ['sodium', /sodium[^\d\n]*?(\d+(?:[.,]\d+)?)\s*(mg|g)?/i],
];

/** Reads 'Calories: 520' style lines from a pasted reply. Ranges like 500–600 use the midpoint. */
export function parseNutritionText(text: string): Partial<Nutrients> {
  const out: Partial<Nutrients> = {};
  for (const line of text.split(/\n|;/)) {
    if (/from fat/i.test(line)) continue;
    for (const [k, re] of PATTERNS) {
      if (out[k] !== undefined) continue;
      if (k === 'fat' && /saturated|trans/i.test(line)) continue;
      if (k === 'sugar' && /added/i.test(line)) continue;
      const m = line.match(re);
      if (!m) continue;
      let v = Number(m[1].replace(',', '.'));
      const range = line.slice((m.index ?? 0) + m[0].length).match(/^\s*(?:-|–|to)\s*(\d+(?:[.,]\d+)?)/);
      if (range) v = (v + Number(range[1].replace(',', '.'))) / 2;
      if (k === 'sodium' && m[2]?.toLowerCase() === 'g') v *= 1000;
      if (Number.isFinite(v)) out[k] = v;
    }
  }
  return out;
}

// ---------- Pace: are you on track for today? ----------

/** Meal targets exist for these. Other nutrients follow the calorie split. */
const PACE_KEY = (k: keyof Nutrients): 'calories' | 'protein' | 'fat' | 'sodium' =>
  k === 'protein' || k === 'fat' || k === 'sodium' ? k : 'calories';

/** Each meal's share of the day for one nutrient, from the meal shares. Shares add up to 1. */
export function mealShares(s: Settings, k: keyof Nutrients): Record<MealCategory, number> {
  const key = PACE_KEY(k);
  const cats = Object.keys(s.mealShares) as MealCategory[];
  const sum = cats.reduce((acc, c) => acc + Math.max(0, s.mealShares[c][key]), 0);
  return Object.fromEntries(cats.map((c) => [c, sum > 0 ? Math.max(0, s.mealShares[c][key]) / sum : 1 / cats.length])) as Record<MealCategory, number>;
}

export interface PaceItem {
  eaten: number;
  target: number;
  expected: number; // where you should be after the meals logged so far
  projected: number; // eaten + a normal share for each meal still to come
  level: Light; // colour of the projected end of day
  text: string;
  left: string; // e.g. '650 kcal left', '20 g to go', '8% over (120 mg)', 'Reached · 10% over (15 g)'
}

export interface Pace {
  logged: MealCategory[];
  remaining: MealCategory[];
  done: boolean; // every meal logged, or the day is over
  items: Record<keyof Nutrients, PaceItem>;
}

/** finished: the day is over, so meals not logged were not eaten. */
export function dayPace(meals: MealEntry[], date: ISODate, s: Settings, finished = false): Pace {
  const list = dayMeals(meals, date);
  const eaten = dayTotals(meals, date);
  const cats = Object.keys(s.mealShares) as MealCategory[];
  const logged = cats.filter((c) => list.some((m) => m.category === c));
  const remaining = cats.filter((c) => !logged.includes(c));
  const done = finished || remaining.length === 0;
  const items = {} as Record<keyof Nutrients, PaceItem>;
  for (const k of Object.keys(eaten) as (keyof Nutrients)[]) {
    const shares = mealShares(s, k);
    const target = s.daily[k];
    const doneShare = done ? 1 : logged.reduce((acc, c) => acc + shares[c], 0);
    const expected = target * doneShare;
    const projected = eaten[k] + target * (1 - doneShare);
    const isMin = MINIMUM_NUTRIENTS.includes(k);
    // A projection is an estimate: allow 3% before warning, until every meal is logged.
    const margin = done ? 1 : 1.03;
    const level = cellLevel(k, isMin ? projected * margin : projected / margin, s);
    const words: Record<Light, string> = isMin
      ? { green: done ? 'On target' : 'On track', yellow: done ? 'Slightly under' : 'A bit behind', red: done ? 'Under' : 'Falling behind', none: '' }
      : { green: done ? 'On target' : 'On track', yellow: done ? 'Slightly over' : 'Over pace', red: done ? 'Over' : 'Heading over', none: '' };
    const diff = target - eaten[k];
    const unit = NUTRIENT_UNITS[k];
    // Over the target: lead with the percentage, then the amount, e.g. '8% over (150 kcal)'.
    const overPct = target > 0 ? Math.max(1, Math.round((-diff / target) * 100)) : 0;
    const over = target > 0 ? `${overPct}% over (${fmtNum(-diff)} ${unit})` : `${fmtNum(-diff)} ${unit} over`;
    const left = isMin
      ? diff > 0 ? `${fmtNum(diff)} ${unit} to go` : diff < 0 ? `Reached · ${over}` : 'Reached'
      : diff >= 0 ? `${fmtNum(diff)} ${unit} left` : over;
    items[k] = { eaten: eaten[k], target, expected, projected, level, text: words[level], left };
  }
  return { logged, remaining, done, items };
}
