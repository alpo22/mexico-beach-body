import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { useOpenSheet } from '../sheets';
import { addDays, dateRange, fmtLong, fmtShort, fmtWeekdayShort } from '../lib/dates';
import {
  CATEGORY_LABELS, cellLevel, dayMeals, dayTotals, fmtAmount, fmtNum, hasEstimates, LEVEL_LABEL, mealNutrients,
  MINIMUM_NUTRIENTS, NUTRIENT_LABELS, NUTRIENT_UNITS, rateDay, rateMealEntry, type Light,
} from '../lib/nutrition';
import type { ISODate, Nutrients } from '../types';
import { MEAL_CATEGORIES, NUTRIENT_KEYS } from '../types';
import { Card, LightDot, RatingBadge, Segmented } from './ui';
import { DailyNutrition } from './DailyNutrition';

type View = 'log' | 'history' | 'presets';

export function Nutrition() {
  const [view, setView] = useState<View>('log');
  return (
    <div className="page">
      <h1 className="page-title">Nutrition</h1>
      <Segmented label="Nutrition view" value={view} onChange={setView} options={[
        { value: 'log', label: 'Log' },
        { value: 'history', label: 'History' },
        { value: 'presets', label: 'Saved meals' },
      ]} />
      {view === 'log' && <MealLog />}
      {view === 'history' && <History />}
      {view === 'presets' && <Presets />}
    </div>
  );
}

function MealLog() {
  const { data, now } = useStore();
  const open = useOpenSheet();
  const [date, setDate] = useState<ISODate>(now);
  useEffect(() => setDate(now), [now]); // follow a date change (midnight, or the demo arrows)
  const meals = dayMeals(data.meals, date);

  return (
    <>
      <div className="spread card" style={{ padding: 6 }}>
        <button type="button" className="btn-ghost" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}>‹</button>
        <label className="grow center">
          <span className="small"><strong>{date === now ? 'Today' : fmtLong(date)}</strong></span>
          <input type="date" aria-label="Pick a date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ minHeight: 32, padding: 2, textAlign: 'center' }} />
        </label>
        <button type="button" className="btn-ghost" aria-label="Next day" onClick={() => setDate(addDays(date, 1))}>›</button>
      </div>

      <Card title="Daily totals">
        <DailyNutrition date={date} full />
      </Card>

      {MEAL_CATEGORIES.map((cat) => {
        const list = meals.filter((m) => m.category === cat);
        return (
          <Card key={cat} title={CATEGORY_LABELS[cat]} action={
            <button type="button" className="btn-soft btn-sm" onClick={() => open({ type: 'mealAdd', date, category: cat })}>+ Add</button>
          }>
            {list.length === 0 ? (
              <p className="small muted">Nothing logged.</p>
            ) : (
              <ul className="list">
                {list.map((m) => {
                  const t = mealNutrients(m);
                  return (
                    <li key={m.id}>
                      <button type="button" className="list-btn" onClick={() => open({ type: 'mealEdit', mealId: m.id })}>
                        <div className="spread">
                          <strong>{m.name}{m.servings !== 1 ? ` ×${fmtAmount(m.servings)}` : ''} {hasEstimates(m) && <span className="tag">EST.</span>}</strong>
                          <span className="nowrap">{fmtNum(t.calories)} kcal</span>
                        </div>
                        <div className="small muted">
                          P {fmtNum(t.protein)} g · C {fmtNum(t.carbs)} g · F {fmtNum(t.fat)} g · Na {fmtNum(t.sodium)} mg
                        </div>
                        <RatingBadge rating={rateMealEntry(m, data.settings)} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        );
      })}
    </>
  );
}

const GLYPH: Record<Light, string> = { green: '✓', yellow: '!', red: '▲', none: '' };
const SHORT: Record<keyof Nutrients, string> = { calories: 'kcal', protein: 'Prot', carbs: 'Carb', fat: 'Fat', fibre: 'Fib', sugar: 'Sug', sodium: 'Na' };

function History() {
  const { data, now } = useStore();
  const open = useOpenSheet();
  const s = data.settings;
  const { startDate, endDate } = data.profile;
  const last = now < endDate ? now : endDate;
  const days = new Set<ISODate>(startDate <= last ? dateRange(startDate, last) : []);
  for (const m of data.meals) days.add(m.date);
  const rows = [...days].sort().reverse();
  const logged = rows.filter((d) => dayMeals(data.meals, d).length > 0);

  // How often each nutrient met its target, over logged days only.
  const hits = Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, logged.filter((d) => cellLevel(k, dayTotals(data.meals, d)[k], s) === 'green').length]));
  const avg = Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, logged.length ? logged.reduce((sum, d) => sum + dayTotals(data.meals, d)[k], 0) / logged.length : 0]));

  if (rows.length === 0) {
    return <Card><p className="muted">No days yet. The table fills in from {fmtShort(startDate)}.</p></Card>;
  }

  return (
    <Card title="Every day at a glance">
      <div className="legend" style={{ marginBottom: 8 }}>
        <span><LightDot level="green" /> ✓ On target</span>
        <span><LightDot level="yellow" /> ! Slightly off</span>
        <span><LightDot level="red" /> ▲ Well off</span>
        <span><LightDot level="none" /> No meals</span>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col" aria-label="Day rating">●</th>
              {NUTRIENT_KEYS.map((k) => <th key={k} scope="col" title={NUTRIENT_LABELS[k]}>{SHORT[k]}</th>)}
            </tr>
            <tr className="tiny">
              <th scope="row">Target</th>
              <th />
              {NUTRIENT_KEYS.map((k) => (
                <th key={k}>{MINIMUM_NUTRIENTS.includes(k) ? '≥' : '≤'}{fmtNum(s.daily[k])}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => {
              const count = dayMeals(data.meals, d).length;
              const t = dayTotals(data.meals, d);
              const r = rateDay(t, count, s);
              return (
                <tr key={d}>
                  <th scope="row" style={{ textAlign: 'left' }}>
                    <button type="button" className="btn-ghost btn-sm" style={{ padding: 0, minHeight: 28, fontWeight: 600 }} onClick={() => open({ type: 'mealAdd', date: d, category: 'dinner' })} title="Add a meal to this day">
                      {fmtWeekdayShort(d)} {fmtShort(d)}
                    </button>
                  </th>
                  <td title={r.reasons.map((x) => x.text).join(', ')}><LightDot level={r.level} /></td>
                  {NUTRIENT_KEYS.map((k) => {
                    if (count === 0) return <td key={k} className="cell-none">—</td>;
                    const lv = cellLevel(k, t[k], s);
                    return (
                      <td key={k} className={`cell-${lv}`} title={`${NUTRIENT_LABELS[k]}: ${fmtNum(t[k])} ${NUTRIENT_UNITS[k]} (${LEVEL_LABEL[lv]})`}>
                        {fmtNum(t[k])}<span className="glyph" aria-hidden="true">{GLYPH[lv]}</span>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          {logged.length > 0 && (
            <tfoot className="tiny">
              <tr>
                <th scope="row">Average</th>
                <td />
                {NUTRIENT_KEYS.map((k) => <td key={k} className={`cell-${cellLevel(k, avg[k], s)}`}>{fmtNum(avg[k])}</td>)}
              </tr>
              <tr>
                <th scope="row">On target</th>
                <td />
                {NUTRIENT_KEYS.map((k) => <td key={k}>{hits[k]}/{logged.length}</td>)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      <p className="tiny muted" style={{ marginTop: 8 }}>
        Protein and fibre are minimums. Others are upper limits. Yellow = over {s.thresholds.dailyOverPct}% of the limit (or protein under 100%). Red = over {s.thresholds.dailyHighPct}% (or protein under {s.thresholds.lowProteinPct}%). Scroll sideways to see all columns.
      </p>
    </Card>
  );
}

function Presets() {
  const { data } = useStore();
  const open = useOpenSheet();
  return (
    <>
      <button type="button" className="btn btn-block" onClick={() => open({ type: 'presetEdit', presetId: null })}>+ New saved meal</button>
      {MEAL_CATEGORIES.map((cat) => {
        const list = data.presets.filter((p) => p.category === cat);
        if (list.length === 0) return null;
        return (
          <Card key={cat} title={CATEGORY_LABELS[cat]}>
            <ul className="list">
              {list.map((p) => {
                const t = mealNutrients(p);
                return (
                  <li key={p.id}>
                    <button type="button" className="list-btn" onClick={() => open({ type: 'presetEdit', presetId: p.id })}>
                      <div className="spread">
                        <strong>{p.name} {hasEstimates(p) && <span className="tag">EST.</span>}</strong>
                        <span className="nowrap">{fmtNum(t.calories)} kcal</span>
                      </div>
                      <div className="small muted">{p.components.map((c) => `${fmtAmount(c.amount)} ${c.unit} ${c.name}`).join(' · ')}</div>
                      <RatingBadge rating={rateMealEntry(p, data.settings)} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}
      <p className="tiny muted">EST. = some values are estimates. Open a meal to check and correct them.</p>
    </>
  );
}
