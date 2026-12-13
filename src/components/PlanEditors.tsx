import { useState } from 'react';
import { useStore } from '../store';
import { WEEKDAY_NAMES } from '../lib/dates';
import { slug } from '../lib/workouts';
import type { Exercise } from '../types';
import { NumberInput } from './ui';

/** Editors for the workouts and the weekly plan. They are shown in Settings. */
export function WorkoutEditor() {
  const { data, update } = useStore();
  const edit = (wi: number, fn: (ex: Exercise[]) => void) =>
    update((d) => {
      fn(d.workouts[wi].exercises);
    });

  return (
    <>
      <p className="small muted">Changes apply to new sessions. Past sessions keep what you did.</p>
      {data.workouts.map((w, wi) => (
        <div key={w.id} className="ingredient" style={{ marginTop: 10 }}>
          <input type="text" aria-label="Workout name" value={w.name} onChange={(e) => update((d) => { d.workouts[wi].name = e.target.value; })} style={{ fontWeight: 700 }} />
          <ul className="list">
            {w.exercises.map((ex, ei) => (
              <li key={ei} className="stack">
                <input type="text" aria-label="Exercise name" value={ex.name} onChange={(e) => edit(wi, (list) => { list[ei].name = e.target.value; })} />
                <div className="grid-3">
                  <NumberInput label="Sets" value={ex.sets} step={1} onChange={(v) => edit(wi, (list) => { list[ei].sets = Math.max(1, Math.round(v ?? 1)); })} />
                  <label className="field">
                    <span>Reps / time</span>
                    <input type="text" value={ex.reps} onChange={(e) => edit(wi, (list) => { list[ei].reps = e.target.value; })} />
                  </label>
                  <label className="field">
                    <span>Type</span>
                    <select value={ex.kind} onChange={(e) => edit(wi, (list) => { list[ei].kind = e.target.value as Exercise['kind']; })}>
                      <option value="weight">Weights</option>
                      <option value="bodyweight">Bodyweight</option>
                      <option value="time">Timed</option>
                    </select>
                  </label>
                </div>
                <div className="row">
                  <button type="button" className="btn-ghost btn-sm" disabled={ei === 0} onClick={() => edit(wi, (list) => { [list[ei - 1], list[ei]] = [list[ei], list[ei - 1]]; })}>↑ Up</button>
                  <button type="button" className="btn-ghost btn-sm" disabled={ei === w.exercises.length - 1} onClick={() => edit(wi, (list) => { [list[ei + 1], list[ei]] = [list[ei], list[ei + 1]]; })}>↓ Down</button>
                  <span className="grow" />
                  <button type="button" className="btn-danger btn-sm" onClick={() => window.confirm(`Remove ${ex.name} from ${w.name}?`) && edit(wi, (list) => { list.splice(ei, 1); })}>Remove</button>
                </div>
              </li>
            ))}
          </ul>
          <AddExercise onAdd={(name) => edit(wi, (list) => {
            // Same name as an existing exercise = same history.
            const known = data.workouts.flatMap((x) => x.exercises).find((x) => x.name.toLowerCase() === name.toLowerCase());
            list.push({ key: known?.key ?? slug(name), name, sets: 3, reps: '12', kind: known?.kind ?? 'weight' });
          })} />
        </div>
      ))}
    </>
  );
}

function AddExercise({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState('');
  return (
    <form className="row" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onAdd(name.trim()); setName(''); } }}>
      <input type="text" aria-label="New exercise name" placeholder="New exercise" value={name} onChange={(e) => setName(e.target.value)} />
      <button type="submit" className="btn-soft" disabled={!name.trim()}>Add</button>
    </form>
  );
}

export function WeeklyPlan() {
  const { data, update } = useStore();
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <>
      <p className="small muted">This plan repeats every week. Days already past use the current plan too.</p>
      {order.map((wd) => {
        const t = data.schedule[wd];
        return (
          <div key={wd} className="ingredient" style={{ marginTop: 10 }}>
            <h3>{WEEKDAY_NAMES[wd]}</h3>
            <div className="stack" style={{ marginTop: 8 }}>
              {t.walks.map((label, i) => (
                <div key={i} className="row">
                  <input type="text" aria-label={`${WEEKDAY_NAMES[wd]} walk ${i + 1}`} value={label} onChange={(e) => update((d) => { d.schedule[wd].walks[i] = e.target.value; })} />
                  <button type="button" className="btn-danger btn-sm" aria-label={`Remove ${label}`} onClick={() => update((d) => { d.schedule[wd].walks.splice(i, 1); })}>✕</button>
                </div>
              ))}
              <button type="button" className="btn-soft btn-sm" onClick={() => update((d) => { d.schedule[wd].walks.push(d.schedule[wd].walks.length ? 'Evening walk' : 'Walk'); })}>+ Walk</button>
              <label className="field">
                <span>Strength workout</span>
                <select value={t.workoutId ?? ''} onChange={(e) => update((d) => { d.schedule[wd].workoutId = e.target.value || null; })}>
                  <option value="">None (rest day)</option>
                  {data.workouts.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </label>
              <label className="check">
                <input type="checkbox" checked={t.measure} onChange={(e) => update((d) => { d.schedule[wd].measure = e.target.checked; })} />
                <span>Weigh-in and waist measurement</span>
              </label>
            </div>
          </div>
        );
      })}
    </>
  );
}
