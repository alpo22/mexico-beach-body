import { describe, expect, it } from 'vitest';
import { defaultData } from '../defaults';
import {
  cellLevel, dayPace, dayTotals, mealNutrients, mealTarget, parseNutritionText, rateDay, rateMeal, rateMealEntry,
} from '../lib/nutrition';
import { activitiesFor, programStats, statusOf, walkKm } from '../lib/activities';
import { addDays, daysBetween, programPosition } from '../lib/dates';
import { estimate1RM, exerciseHistory, lastTime, newWorkoutLog } from '../lib/workouts';
import { exportJSON, normalize, parseImport } from '../lib/storage';
import type { AppData, MealEntry } from '../types';

const preset = (d: AppData, id: string) => d.presets.find((p) => p.id === id)!;
const entry = (d: AppData, id: string, date = '2026-12-14', servings = 1): MealEntry => {
  const p = preset(d, id);
  return { id: `m-${id}-${date}`, date, category: p.category, name: p.name, components: structuredClone(p.components), servings, treat: p.treat };
};

describe('dates', () => {
  it('computes days remaining and program position', () => {
    const p = programPosition('2026-12-14', '2027-01-25', '2026-12-13');
    expect(p.started).toBe(false);
    expect(p.daysUntilStart).toBe(1);
    expect(p.daysRemaining).toBe(43);
    expect(p.totalDays).toBe(43);
    const q = programPosition('2026-12-14', '2027-01-25', '2026-12-22');
    expect(q.week).toBe(2);
    expect(q.dayNumber).toBe(9);
    expect(q.dayOfWeek).toBe(2);
  });
  it('handles month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-14', '2027-01-25')).toBe(42);
  });
});

describe('meal nutrition and serving sizes', () => {
  it('adds up the turkey sandwich from its parts', () => {
    const d = defaultData();
    const t = mealNutrients(preset(d, 'p-turkey'));
    expect(t.sodium).toBe(260 + 130 + 12 + 120 + 440 + 3 + 240);
    expect(t.protein).toBeCloseTo(26.4, 1);
  });
  it('scales granola from its per-cup values', () => {
    const d = defaultData();
    const granola = preset(d, 'p-yogurt').components[1];
    expect(mealNutrients({ components: [granola] }).calories).toBe(215);
  });
  it('changes almonds from 1/3 to 1/4 cup', () => {
    const d = defaultData();
    const p = structuredClone(preset(d, 'p-apple'));
    const third = mealNutrients(p).calories;
    p.components[1].amount = 0.25;
    const quarter = mealNutrients(p).calories;
    expect(third).toBeCloseTo(385, 0);
    expect(quarter).toBeCloseTo(95 + 217.5, 1);
  });
  it('applies the servings multiplier', () => {
    const d = defaultData();
    const one = mealNutrients(entry(d, 'p-clif'));
    const two = mealNutrients(entry(d, 'p-clif', undefined, 2));
    expect(two.calories).toBe(one.calories * 2);
  });
});

describe('meal traffic lights', () => {
  const d = defaultData();
  const s = d.settings;
  it('rates the turkey sandwich red for sodium, with the reason', () => {
    const r = rateMealEntry(entry(d, 'p-turkey'), s);
    expect(r.level).toBe('red');
    expect(r.reasons.map((x) => x.text)).toContain('High sodium');
    expect(r.reasons.find((x) => x.issue === 'sodium')).toBeTruthy();
  });
  it('rates a meal inside its share green', () => {
    // 300 kcal, 35 g protein, 8 g fat, 200 mg sodium is inside breakfast's share (390 kcal, 32 g, 12.6 g, 255 mg).
    const r = rateMeal({ calories: 300, protein: 35, carbs: 0, fat: 8, fibre: 0, sugar: 0, sodium: 200 }, mealTarget(s, 'breakfast'), s.thresholds);
    expect(r).toEqual({ level: 'green', reasons: [{ level: 'green', issue: 'ok', text: 'Within targets' }] });
  });
  it('gets better when the almond serving goes down', () => {
    const big = entry(d, 'p-apple');
    expect(rateMealEntry(big, s).level).toBe('red');
    const full = rateMealEntry(big, s).reasons.length;
    big.components[1].amount = 0.25;
    expect(mealNutrients(big).calories).toBeLessThan(mealNutrients(entry(d, 'p-apple')).calories);
    big.components[1].amount = 0;
    const apple = rateMealEntry(big, s);
    expect(apple.level).toBe('yellow'); // the apple alone: only low protein is left
    expect(apple.reasons.length).toBeLessThan(full);
  });
  it('calculates meal targets from the daily targets and the shares', () => {
    expect(mealTarget(s, 'dinner')).toEqual({ calories: 1950 * 0.23, protein: 160 * 0.3, fat: 63 * 0.24, sodium: 1500 * 0.22 });
    for (const k of ['calories', 'protein', 'fat', 'sodium'] as const) {
      expect(Object.values(s.mealShares).reduce((a, x) => a + x[k], 0)).toBe(100);
    }
    // A bowl of cereal fits the evening snack, except sodium, which is just above its limit.
    const cereal = rateMealEntry(entry(d, 'p-cheerios'), s);
    expect(cereal.level).toBe('yellow');
  });
  it('shows the amounts with each reason', () => {
    const r = rateMeal({ calories: 100, protein: 18, carbs: 0, fat: 1, fibre: 0, sugar: 0, sodium: 0 }, mealTarget(s, 'lunch'), s.thresholds);
    expect(r.reasons[0]).toMatchObject({ text: 'Low protein', detail: '18 of 40 g' });
  });
  it('shows every issue, not only the worst', () => {
    const r = rateMeal({ calories: 900, protein: 5, carbs: 0, fat: 40, fibre: 0, sugar: 0, sodium: 300 }, mealTarget(s, 'lunch'), s.thresholds);
    const texts = r.reasons.map((x) => x.text);
    expect(r.level).toBe('red');
    expect(texts).toEqual(expect.arrayContaining(['High calories', 'High fat', 'Low protein']));
    expect(texts).not.toContain('High sodium');
  });
  it('marks approaching and slightly-over limits yellow', () => {
    const t = mealTarget(s, 'lunch'); // sodium 345 mg (23% of 1,500)
    expect(rateMeal({ calories: 100, protein: 40, carbs: 0, fat: 1, fibre: 0, sugar: 0, sodium: 320 }, t, s.thresholds).reasons[0].text).toBe('Sodium approaching limit');
    expect(rateMeal({ calories: 100, protein: 40, carbs: 0, fat: 1, fibre: 0, sugar: 0, sodium: 380 }, t, s.thresholds).reasons[0].text).toBe('Sodium above limit');
    expect(rateMeal({ calories: 100, protein: 40, carbs: 0, fat: 1, fibre: 0, sugar: 0, sodium: 450 }, t, s.thresholds).reasons[0].text).toBe('High sodium');
  });
  it('uses meal-specific targets: same food, different meal, different rating', () => {
    const food = { calories: 380, protein: 45, carbs: 0, fat: 12, fibre: 0, sugar: 0, sodium: 280 };
    expect(rateMeal(food, mealTarget(s, 'dinner'), s.thresholds).level).toBe('green');
    expect(rateMeal(food, mealTarget(s, 'eveningSnack'), s.thresholds).level).toBe('red');
  });
  it('always rates a treat red', () => {
    const r = rateMeal({ calories: 100, protein: 10, carbs: 0, fat: 1, fibre: 0, sugar: 0, sodium: 10 }, mealTarget(s, 'eveningSnack'), s.thresholds, true);
    expect(r.level).toBe('red');
    expect(r.reasons[0].text).toBe('Treat');
  });
  it('follows edited thresholds immediately', () => {
    const t2 = { ...s.thresholds, highPct: 400 }; // the sandwich has 349% of the lunch sodium limit
    expect(rateMealEntry(entry(d, 'p-turkey'), { ...s, thresholds: t2 }).reasons.find((r) => r.issue === 'sodium')!.text).toBe('Sodium above limit');
  });
});

describe('daily rating', () => {
  const d = defaultData();
  it('says no meals when nothing is logged', () => {
    expect(rateDay(dayTotals([], '2026-12-14'), 0, d.settings).level).toBe('none');
  });
  it('flags high daily sodium and low protein', () => {
    const meals = [entry(d, 'p-turkey'), entry(d, 'p-eggs'), entry(d, 'p-cheerios')];
    const totals = dayTotals(meals, '2026-12-14');
    const r = rateDay(totals, meals.length, d.settings);
    expect(r.level).toBe('red');
    expect(r.reasons.map((x) => x.text)).toEqual(expect.arrayContaining(['Daily sodium too high', 'Protein far below target']));
  });
  it('rates protein the same way as the history cells', () => {
    const base = { calories: 1900, protein: 160, carbs: 180, fat: 60, fibre: 30, sugar: 30, sodium: 1400 };
    expect(rateDay(base, 4, d.settings).level).toBe('green');
    expect(rateDay({ ...base, protein: 140 }, 4, d.settings).reasons[0]).toMatchObject({ level: 'yellow', text: 'Protein below target' });
    expect(rateDay({ ...base, protein: 120 }, 4, d.settings).reasons[0]).toMatchObject({ level: 'red', text: 'Protein far below target' });
    expect(cellLevel('protein', 140, d.settings)).toBe('yellow');
    expect(cellLevel('protein', 120, d.settings)).toBe('red');
  });

  it('is green when on target', () => {
    const totals = { calories: 1900, protein: 165, carbs: 180, fat: 60, fibre: 30, sugar: 30, sodium: 1400 };
    expect(rateDay(totals, 4, d.settings).reasons[0].text).toBe('Daily nutrition on target');
  });
  it('colours history cells: protein is a minimum, sodium a limit', () => {
    expect(cellLevel('protein', 170, d.settings)).toBe('green');
    expect(cellLevel('protein', 140, d.settings)).toBe('yellow');
    expect(cellLevel('protein', 90, d.settings)).toBe('red');
    expect(cellLevel('sodium', 1400, d.settings)).toBe('green');
    expect(cellLevel('sodium', 1600, d.settings)).toBe('yellow');
    expect(cellLevel('sodium', 2000, d.settings)).toBe('red');
  });
});

describe('on track for today (pace)', () => {
  const d = defaultData();
  const s = d.settings;
  const custom = (category: MealEntry['category'], n: Partial<MealEntry['components'][0]['nutrients']>): MealEntry => ({
    id: category, date: '2026-12-14', category, name: category, servings: 1, treat: false,
    components: [{ id: 'c', name: 'x', baseAmount: 1, amount: 1, unit: 'serving', estimated: true, nutrients: { calories: 0, protein: 0, carbs: 0, fat: 0, fibre: 0, sugar: 0, sodium: 0, ...n } }],
  });
  it('expects a share of the day after each logged meal', () => {
    // Breakfast has 20% of the day's calories.
    const p = dayPace([custom('breakfast', { calories: 400, protein: 30 })], '2026-12-14', s);
    expect(p.logged).toEqual(['breakfast']);
    expect(p.items.calories.expected).toBeCloseTo(1950 * 0.2, 5);
    expect(p.items.calories.projected).toBeCloseTo(400 + 1950 * 0.8, 5);
    expect(p.items.calories.text).toBe('On track');
    expect(p.items.calories.left).toBe('1,550 kcal left');
  });
  it('warns early when a nutrient is heading over or falling behind', () => {
    const one = dayPace([custom('breakfast', { protein: 5 })], '2026-12-14', s);
    expect(one.items.protein.text).toBe('A bit behind');
    const p = dayPace([custom('breakfast', { calories: 1300, protein: 5, sodium: 1400 }), custom('lunch', { protein: 5 })], '2026-12-14', s);
    expect(p.items.calories.text).toBe('Heading over');
    expect(p.items.sodium.text).toBe('Heading over');
    expect(p.items.protein.text).toBe('Falling behind');
    expect(p.items.protein.left).toBe('150 g to go');
  });
  it('uses final words when every meal is logged', () => {
    const all = (['breakfast', 'morningSnack', 'lunch', 'afternoonSnack', 'dinner', 'eveningSnack'] as const)
      .map((c) => custom(c, { calories: 1950 / 6, protein: 30, sodium: 200 }));
    const p = dayPace(all, '2026-12-14', s);
    expect(p.remaining).toEqual([]);
    expect(p.items.calories.text).toBe('On target');
    expect(p.items.protein.text).toBe('On target');
    expect(p.items.sodium.left).toBe('300 mg left');
  });
  it('says how much a nutrient is over its target', () => {
    const p = dayPace([custom('breakfast', { calories: 2100, protein: 180, sodium: 1800 })], '2026-12-14', s);
    expect(p.items.calories.left).toBe('8% over (150 kcal)');
    expect(p.items.sodium.left).toBe('20% over (300 mg)');
    expect(p.items.protein.left).toBe('Reached · 13% over (20 g)');
  });
});

describe('ChatGPT reply parsing', () => {
  it('reads the requested format', () => {
    const v = parseNutritionText('Calories: 520\nProtein (g): 42\nCarbohydrates (g): 48\nFat (g): 16\nFibre (g): 6\nSugar (g): 7\nSodium (mg): 890');
    expect(v).toEqual({ calories: 520, protein: 42, carbs: 48, fat: 16, fibre: 6, sugar: 7, sodium: 890 });
  });
  it('handles ranges, bullets, saturated fat and sodium in grams', () => {
    const v = parseNutritionText('- **Calories:** 500–600 kcal\n- Saturated fat: 5 g\n- Total fat: 20 g\n- Fiber: 4g\n- Sodium: 1.2 g');
    expect(v.calories).toBe(550);
    expect(v.fat).toBe(20);
    expect(v.fibre).toBe(4);
    expect(v.sodium).toBe(1200);
  });
});

describe('activities and completion statistics', () => {
  const base = () => {
    const d = defaultData();
    d.profile.startDate = '2026-12-14'; // Monday
    d.profile.endDate = '2026-12-20';
    return d;
  };
  it('orders Monday as weigh-in, morning walk, workout, evening walk; Tuesday has one walk', () => {
    const d = base();
    expect(activitiesFor(d, '2026-12-14').map((a) => a.label)).toEqual(['Weigh-in & waist', 'Morning walk', 'Workout A', 'Evening walk']);
    expect(activitiesFor(d, '2026-12-15').map((a) => a.label)).toEqual(['Walk']);
    expect(activitiesFor(d, '2026-12-16').find((a) => a.kind === 'workout')?.label).toBe('Workout B');
    expect(activitiesFor(d, '2026-12-18').find((a) => a.kind === 'workout')?.label).toBe('Workout C');
  });
  it('is missed only after the date has passed, and manual status wins', () => {
    const d = base();
    const walk = activitiesFor(d, '2026-12-14').find((a) => a.kind === 'walk')!;
    expect(statusOf(d, walk, '2026-12-14')).toBe('pending');
    expect(statusOf(d, walk, '2026-12-15')).toBe('missed');
    d.walks.push({ id: 'w1', date: '2026-12-14', km: 2.5, slot: 'walk:0' });
    expect(statusOf(d, walk, '2026-12-15')).toBe('completed');
    d.statusOverrides['2026-12-14'] = { 'walk:0': 'missed' };
    expect(statusOf(d, walk, '2026-12-15')).toBe('missed');
  });
  it('totals walking distance from several sessions', () => {
    const d = base();
    d.walks.push({ id: 'a', date: '2026-12-15', km: 2.2 }, { id: 'b', date: '2026-12-15', km: 3.1 }, { id: 'c', date: '2026-12-16', km: 9 });
    expect(walkKm(d, '2026-12-15')).toBeCloseTo(5.3);
  });
  it('counts completion without counting future days as missed', () => {
    const d = base();
    // Monday: everything done. Tuesday: walk done (5 km). Today is Wednesday.
    d.walks.push({ id: 'a', date: '2026-12-14', km: 2.5, slot: 'walk:0' }, { id: 'b', date: '2026-12-14', km: 2.5, slot: 'walk:1' });
    d.walks.push({ id: 'c', date: '2026-12-15', km: 5, slot: 'walk:0' });
    d.workoutLogs.push({ id: 'l', date: '2026-12-14', workoutId: 'A', completed: true, exercises: [] });
    d.measurements.push({ id: 'm', date: '2026-12-14', values: { weight: 180, waist: 36 } });
    const st = programStats(d, '2026-12-16');
    expect(st.overall.completed).toBe(5);
    expect(st.overall.missed).toBe(0);
    expect(st.workouts).toMatchObject({ completed: 1, missed: 0, total: 3 });
    expect(st.walkDays).toMatchObject({ completed: 2, due: 2, total: 7 });
    expect(st.kmDays).toMatchObject({ achieved: 2, due: 2 });
    expect(st.adherencePct).toBe(100);
    // A week later, Wednesday-Sunday are missed.
    const later = programStats(d, '2026-12-21');
    expect(later.overall.missed).toBe(later.overall.total - 5);
    expect(later.weekly[0].pct).toBe(Math.round((5 / later.overall.total) * 100));
  });
});

describe('workouts', () => {
  it('estimates one-rep max with Epley', () => {
    expect(estimate1RM(30, 12)).toBeCloseTo(42);
    expect(estimate1RM(50, 1)).toBe(50);
    expect(estimate1RM(0, 10)).toBe(0);
  });
  it('shows last time from any workout and pre-fills weights', () => {
    const d = defaultData();
    const a = newWorkoutLog(d.workouts[0], '2026-12-14', [], 'l1');
    const rdl = a.exercises.find((e) => e.key === 'romanian-deadlift')!;
    rdl.sets = [{ weight: 40, reps: 12, done: true }, { weight: 40, reps: 12, done: true }, { weight: 40, reps: 10, done: true }];
    a.completed = true;
    // Workout C on Friday also has Romanian deadlifts.
    const c = newWorkoutLog(d.workouts[2], '2026-12-18', [a], 'l2');
    expect(c.exercises.find((e) => e.key === 'romanian-deadlift')!.sets[0].weight).toBe(40);
    expect(lastTime([a], 'romanian-deadlift', '2026-12-18')?.date).toBe('2026-12-14');
    expect(lastTime([a], 'romanian-deadlift', '2026-12-14')).toBeNull();
    expect(exerciseHistory([a], 'romanian-deadlift')).toEqual([{ date: '2026-12-14', value: 56, kind: 'weight' }]);
  });
});

describe('storage, export and import', () => {
  it('moves old absolute meal targets to shares', () => {
    const OLD = {
      breakfast: { calories: 550, protein: 25, fat: 22, sodium: 500 },
      morningSnack: { calories: 320, protein: 15, fat: 12, sodium: 350 },
      lunch: { calories: 550, protein: 30, fat: 20, sodium: 700 },
      afternoonSnack: { calories: 350, protein: 10, fat: 22, sodium: 250 },
      dinner: { calories: 650, protein: 40, fat: 22, sodium: 700 },
      eveningSnack: { calories: 300, protein: 8, fat: 10, sodium: 350 },
    };
    const v2 = (targets: typeof OLD) => {
      const o = JSON.parse(JSON.stringify(defaultData()));
      o.version = 2;
      delete o.settings.mealShares;
      o.settings.mealTargets = targets;
      return normalize(o);
    };
    // Unchanged old defaults get the new default shares.
    expect(v2(OLD).settings.mealShares).toEqual(defaultData().settings.mealShares);
    // Edited protein targets keep their proportions, in whole percents that add up to 100.
    const edited = JSON.parse(JSON.stringify(OLD));
    for (const c of Object.keys(edited)) edited[c].protein = 20;
    edited.dinner.protein = 40; // 40 of 140 g = 28.6%
    const sh = v2(edited).settings.mealShares;
    expect(sh.dinner.protein).toBe(29);
    expect(Object.values(sh).reduce((a, x) => a + x.protein, 0)).toBe(100);
    expect(sh.dinner.calories).toBe(defaultData().settings.mealShares.dinner.calories);
    expect('mealTargets' in v2(OLD).settings).toBe(false);
  });

  it('schedules the weigh-in on Mondays only', () => {
    const d = defaultData();
    expect([0, 1, 2, 3, 4, 5, 6].filter((i) => d.schedule[i].measure)).toEqual([1]);
  });

  it('moves version 1 data to Monday-only weigh-ins and drops the old profile fields', () => {
    const old = defaultData() as unknown as Record<string, any>;
    old.version = 1;
    for (const i of [1, 3, 5]) old.schedule[i].measure = true;
    old.profile.sex = 'Male';
    old.profile.dumbbells = '5–50 lb';
    const d = normalize(JSON.parse(JSON.stringify(old)));
    expect([0, 1, 2, 3, 4, 5, 6].filter((i) => d.schedule[i].measure)).toEqual([1]);
    expect('sex' in d.profile || 'dumbbells' in d.profile).toBe(false);
    // Version 2 data keeps the user's own choice.
    const mine = defaultData();
    mine.schedule[3].measure = true;
    expect(normalize(JSON.parse(JSON.stringify(mine))).schedule[3].measure).toBe(true);
  });

  it('round-trips through export and import', () => {
    const d = defaultData();
    d.onboarded = true;
    d.meals.push(entry(d, 'p-turkey'));
    d.measurements.push({ id: 'm', date: '2026-12-14', values: { weight: 181.2, waist: 37.5 } });
    const res = parseImport(exportJSON(d));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.meals).toEqual(d.meals);
      expect(res.data.measurements).toEqual(d.measurements);
      expect(res.data.settings).toEqual(d.settings);
    }
  });
  it('rejects invalid files with a clear message', () => {
    expect(parseImport('not json')).toEqual({ ok: false, error: 'This file is not valid JSON.' });
    expect(parseImport('[1,2]').ok).toBe(false);
    expect(parseImport('{"hello":1}').ok).toBe(false);
    expect(parseImport('{"app":"other-app","data":{"meals":[]}}').ok).toBe(false);
    expect(parseImport('{"meals":{"x":1}}')).toEqual({ ok: false, error: 'The "meals" section is damaged.' });
  });
  it('fills missing values with defaults and drops broken records only', () => {
    const d = normalize({ settings: { daily: { calories: 2100 } }, meals: [{ date: 'bad' }, { date: '2026-12-14', name: 'Soup', components: [] }] });
    expect(d.settings.daily.calories).toBe(2100);
    expect(d.settings.daily.protein).toBe(160);
    expect(d.settings.daily.sodium).toBe(1500);
    expect(d.meals).toHaveLength(1);
    expect(d.presets.length).toBeGreaterThan(5);
    expect(d.schedule[1].workoutId).toBe('A');
  });
});
