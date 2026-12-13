import { useStore } from '../store';
import { cellLevel, dayMeals, dayTotals, fmtNutrient, MINIMUM_NUTRIENTS, NUTRIENT_LABELS, rateDay } from '../lib/nutrition';
import type { ISODate, Nutrients } from '../types';
import { NUTRIENT_KEYS } from '../types';
import { ProgressBar, RatingBadge } from './ui';

const DASH_KEYS: (keyof Nutrients)[] = ['calories', 'protein', 'carbs', 'fat', 'sodium'];

/** Daily rating plus a progress bar for each nutrient. */
export function DailyNutrition({ date, full = false }: { date: ISODate; full?: boolean }) {
  const { data } = useStore();
  const s = data.settings;
  const totals = dayTotals(data.meals, date);
  const count = dayMeals(data.meals, date).length;
  const rating = rateDay(totals, count, s);
  const keys = full ? NUTRIENT_KEYS : DASH_KEYS;
  return (
    <div className="stack">
      <div>
        <span className="small muted">Day rating: </span>
        <RatingBadge rating={rating} />
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        {keys.map((k) => {
          const target = s.daily[k];
          const v = totals[k];
          const isMin = MINIMUM_NUTRIENTS.includes(k);
          const level = count === 0 ? undefined : isMin ? (v >= target ? 'green' : undefined) : cellLevel(k, v, s);
          return (
            <div key={k}>
              <div className="spread small">
                <span>{NUTRIENT_LABELS[k]}</span>
                <span className="nowrap">
                  <strong>{fmtNutrient(k, v)}</strong>
                  <span className="muted"> / {fmtNutrient(k, target)}{isMin ? ' min' : ''}</span>
                </span>
              </div>
              <ProgressBar value={v} max={target} level={level === 'green' && !isMin ? undefined : level} label={NUTRIENT_LABELS[k]} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
