import { useStore } from '../store';
import { useOpenSheet } from '../sheets';
import {
  CATEGORY_LABELS, dayMeals, LEVEL_LABEL, dayPace, dayTotals, fmtNum, fmtNutrient, mealNutrients, MINIMUM_NUTRIENTS, NUTRIENT_LABELS, rateDay, rateMealEntry,
  type Rating, type Reason,
} from '../lib/nutrition';
import type { ISODate, MealCategory, Nutrients } from '../types';
import { MEAL_CATEGORIES } from '../types';
import { LightDot, ProgressBar } from './ui';

const KEYS: (keyof Nutrients)[] = ['calories', 'protein', 'carbs', 'fat', 'sugar', 'sodium'];
/** Latest first. */
const SNACKS: MealCategory[] = ['eveningSnack', 'afternoonSnack', 'morningSnack'];

/** Dashboard card body: meal checklist, then on-track bars for the day. */
export function TodayNutrition({ date, finished = false }: { date: ISODate; finished?: boolean }) {
  const { data } = useStore();
  const open = useOpenSheet();
  const s = data.settings;
  const meals = dayMeals(data.meals, date);
  const pace = dayPace(data.meals, date, s, finished);
  // While meals are still to come, rate the outlook (pace), not the partial totals.
  const outlook = meals.length > 0 && !pace.done;
  const rating: Rating = outlook ? outlookRating(pace) : rateDay(dayTotals(data.meals, date), meals.length, s);

  // An extra snack goes with the last snack logged, so it does not use up a snack still to come.
  const extraSnack = SNACKS.find((c) => meals.some((m) => m.category === c)) ?? 'morningSnack';

  return (
    <div className="stack">
      <div>
        {MEAL_CATEGORIES.map((cat) => {
          const list = meals.filter((m) => m.category === cat);
          const label = CATEGORY_LABELS[cat];
          return (
            <div key={cat} className="meal-row">
              <span className={`tick ${list.length ? 'completed' : ''}`} aria-hidden="true">✓</span>
              <div className="grow">
                <div className={list.length ? '' : 'muted'}>{label}</div>
                {list.map((m) => (
                  <button key={m.id} type="button" className="meal-entry small" onClick={() => open({ type: 'mealEdit', mealId: m.id })}>
                    <LightDot level={rateMealEntry(m, s).level} />
                    <span className="grow">{m.name}</span>
                    <span className="muted nowrap">{fmtNum(mealNutrients(m).calories)} kcal</span>
                  </button>
                ))}
              </div>
              {list.length === 0 ? (
                <button type="button" className="btn-soft btn-sm" aria-label={`Add ${label}`} onClick={() => open({ type: 'mealAdd', date, category: cat })}>+ Add</button>
              ) : (
                <button type="button" className="btn-ghost btn-sm" aria-label={`Add another ${label}`} onClick={() => open({ type: 'mealAdd', date, category: cat })}>+</button>
              )}
            </div>
          );
        })}
      </div>

      <button type="button" className="btn-soft btn-block" onClick={() => open({ type: 'mealAdd', date, category: extraSnack })}>
        + Add another snack
      </button>

      <div>
        <span className="small muted">{outlook ? 'Day outlook: ' : 'Day rating: '}</span>
        <LightDot level={rating.level} /> <span className="small">{LEVEL_LABEL[rating.level]}</span>
      </div>

      {meals.length > 0 && (
        <div style={{ display: 'grid', gap: 10 }}>
          {KEYS.map((k) => {
            const p = pace.items[k];
            const isMin = MINIMUM_NUTRIENTS.includes(k);
            return (
              <div key={k}>
                <div className="spread small">
                  <span>{NUTRIENT_LABELS[k]}</span>
                  <span className="nowrap">
                    <strong>{fmtNutrient(k, p.eaten)}</strong>
                    <span className="muted"> / {fmtNutrient(k, p.target)}{isMin ? ' min' : ''}</span>
                  </span>
                </div>
                <ProgressBar value={p.eaten} max={p.target} marker={pace.done ? undefined : p.expected} label={NUTRIENT_LABELS[k]} />
                <div className="tiny muted spread">
                  {p.eaten > p.target ? <strong>{p.left}</strong> : <span>{p.left}</span>}
                  {!pace.done && <span>Projected: {fmtNutrient(k, p.projected)}</span>}
                </div>
              </div>
            );
          })}
          {!pace.done && (
            <p className="tiny muted" style={{ margin: 0 }}>
              ▍ marks where you should be after the meals you logged. "Projected" adds a normal share for each meal still to come.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** Summary of the on-track labels for calories, protein, fat and sodium. */
function outlookRating(pace: ReturnType<typeof dayPace>): Rating {
  const order = ['none', 'green', 'yellow', 'red'];
  const reasons: Reason[] = (['calories', 'protein', 'fat', 'sodium'] as const)
    .filter((k) => pace.items[k].level === 'yellow' || pace.items[k].level === 'red')
    .map((k) => ({ level: pace.items[k].level, issue: k, text: `${NUTRIENT_LABELS[k]} ${pace.items[k].text.toLowerCase()}` }))
    .sort((a, b) => order.indexOf(b.level) - order.indexOf(a.level));
  if (reasons.length === 0) return { level: 'green', reasons: [{ level: 'green', issue: 'ok', text: 'On track so far' }] };
  return { level: reasons[0].level, reasons };
}
