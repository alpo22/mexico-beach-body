import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { activitiesFor, statusOf, walkKm } from '../lib/activities';
import { dateRange, daysBetween, fmtShort, fmtWeekdayShort, WEEKDAY_NAMES } from '../lib/dates';
import { fmtNum } from '../lib/nutrition';
import { slug } from '../lib/workouts';
import type { Exercise, ISODate } from '../types';
import { Card, NumberInput, Segmented } from './ui';
import { DayChecklist } from './DayChecklist';

type View = 'days' | 'workouts' | 'plan';

export function Schedule() {
  const [view, setView] = useState<View>('days');
  return (
    <div className="page">
      <h1 className="page-title">Schedule</h1>
      <Segmented label="Schedule view" value={view} onChange={setView} options={[
        { value: 'days', label: 'Days' },
        { value: 'workouts', label: 'Workouts' },
        { value: 'plan', label: 'Weekly plan' },
      ]} />
      {view === 'days' && <Days />}
      {view === 'workouts' && <WorkoutEditor />}
      {view === 'plan' && <WeeklyPlan />}
    </div>
  );
}

const MARK = { completed: '✓', missed: '✕', pending: '○' } as const;

function Days() {
  const { data, now } = useStore();
  const { startDate, endDate } = data.profile;
  const all = startDate <= endDate ? dateRange(startDate, endDate) : [];
  const initial = all.includes(now) ? now : now < startDate ? startDate : endDate;
  const [selected, setSelected] = useState<ISODate | null>(initial);
  useEffect(() => setSelected(initial), [initial]);

  const weeks: ISODate[][] = [];
  for (const d of all) {
    const w = Math.floor(daysBetween(startDate, d) / 7);
    (weeks[w] ??= []).push(d);
  }

  return (
    <>
      {now < startDate && (
        <Card title={`Today · ${fmtShort(now)} (before the program)`}>
          <DayChecklist date={now} />
        </Card>
      )}
      {weeks.map((days, i) => (
        <Card key={i} title={`Week ${i + 1}`} action={<span className="small muted">{fmtShort(days[0])} – {fmtShort(days[days.length - 1])}</span>}>
          <ul className="list">
            {days.map((d) => {
              const acts = activitiesFor(data, d);
              const done = acts.filter((a) => statusOf(data, a, now) === 'completed').length;
              const isOpen = selected === d;
              return (
                <li key={d}>
                  <button type="button" className="list-btn" aria-expanded={isOpen} onClick={() => setSelected(isOpen ? null : d)}>
                    <div className="spread">
                      <span>
                        <strong>{fmtWeekdayShort(d)} {fmtShort(d)}</strong>
                        {d === now && <span className="tag" style={{ marginLeft: 6 }}>TODAY</span>}
                      </span>
                      <span className="small nowrap" aria-label={`${done} of ${acts.length} done`}>
                        {acts.map((a) => {
                          const st = statusOf(data, a, now);
                          return <span key={a.id} className={st === 'completed' ? 'delta-good' : st === 'missed' ? 'delta-bad' : 'muted'} style={{ marginLeft: 3 }}>{MARK[st]}</span>;
                        })}
                        <span className="muted" style={{ marginLeft: 8 }}>{fmtNum(walkKm(data, d), 1)} km</span>
                      </span>
                    </div>
                    <div className="small muted">{acts.map((a) => a.label).join(' · ')}</div>
                  </button>
                  {isOpen && <div style={{ marginTop: 8 }}><DayChecklist date={d} /></div>}
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </>
  );
}

function WorkoutEditor() {
  const { data, update } = useStore();
  const edit = (wi: number, fn: (ex: Exercise[]) => void) =>
    update((d) => {
      fn(d.workouts[wi].exercises);
    });

  return (
    <>
      <p className="small muted">Changes apply to new sessions. Past sessions keep what you did.</p>
      {data.workouts.map((w, wi) => (
        <Card key={w.id} title={
          <input type="text" aria-label="Workout name" value={w.name} onChange={(e) => update((d) => { d.workouts[wi].name = e.target.value; })} style={{ fontWeight: 700 }} />
        }>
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
        </Card>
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

function WeeklyPlan() {
  const { data, update } = useStore();
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <>
      <p className="small muted">This plan repeats every week. Days already past use the current plan too.</p>
      {order.map((wd) => {
        const t = data.schedule[wd];
        return (
          <Card key={wd} title={WEEKDAY_NAMES[wd]}>
            <div className="stack">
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
          </Card>
        );
      })}
    </>
  );
}
