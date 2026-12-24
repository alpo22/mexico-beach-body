import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { activitiesFor, statusOf, walkKm, type Activity } from '../lib/activities';
import { addDays, dateRange, fmtLong, fmtShort, fmtWeekdayShort, programPosition } from '../lib/dates';
import { fmtNum, type Light } from '../lib/nutrition';
import type { ActivityStatus, AppData, ISODate } from '../types';
import { Card, LightDot, Segmented } from './ui';
import { DayChecklist } from './DayChecklist';

type View = 'log' | 'history';

export function Activity() {
  const [view, setView] = useState<View>('history');
  return (
    <div className="page">
      <h1 className="page-title">Activity</h1>
      <Segmented label="Activity view" value={view} onChange={setView} options={[
        { value: 'history', label: 'History' },
        { value: 'log', label: 'Log' },
      ]} />
      {view === 'log' && <DayLog />}
      {view === 'history' && <History />}
    </div>
  );
}

/** One day's checklist, with arrows to move between days. */
function DayLog() {
  const { data, now } = useStore();
  const [date, setDate] = useState<ISODate>(now);
  useEffect(() => setDate(now), [now]); // follow midnight and the demo arrows
  const pos = programPosition(data.profile.startDate, data.profile.endDate, date);
  const inProgram = date >= data.profile.startDate && date <= data.profile.endDate;
  return (
    <>
      <div className="card" style={{ padding: 6 }}>
        <div className="spread">
          <button type="button" className="btn-ghost" aria-label="Show previous day" onClick={() => setDate(addDays(date, -1))}>‹</button>
          <div className="center grow">
            <div><strong>{date === now ? 'Today' : fmtLong(date)}</strong></div>
            <div className="tiny muted">
              {inProgram ? `Week ${pos.week} · Day ${pos.dayNumber} of ${pos.totalDays}` : date < data.profile.startDate ? 'Before the program' : 'After the program'}
            </div>
          </div>
          <button type="button" className="btn-ghost" aria-label="Show next day" onClick={() => setDate(addDays(date, 1))}>›</button>
        </div>
        {date !== now && (
          <button type="button" className="btn-ghost btn-sm btn-block" onClick={() => setDate(now)}>Back to today</button>
        )}
      </div>
      <Card title="Activities">
        <DayChecklist date={date} />
      </Card>
    </>
  );
}

/** Table columns. Rest days have one walk, so it goes in the first walk column. */
const COLUMNS: { id: string; label: string }[] = [
  { id: 'measure', label: 'Weigh' },
  { id: 'walk:0', label: 'Walk' },
  { id: 'workout', label: 'Workout' },
  { id: 'walk:1', label: 'Walk 2' },
];

const STATUS_LEVEL: Record<ActivityStatus, Light> = { completed: 'green', missed: 'red', pending: 'none' };

/** Text inside a cell: what you did, not only that you did it. */
function cellText(data: AppData, a: Activity, st: ActivityStatus): string {
  if (st === 'missed') return 'missed';
  if (st === 'pending') return '…';
  if (a.kind === 'walk') {
    const w = data.walks.find((x) => x.date === a.date && x.slot === a.id);
    return w ? `${fmtNum(w.km, 1)}` : 'done';
  }
  if (a.kind === 'workout') return a.label.replace(/^Workout\s+/i, '');
  const m = data.measurements.find((x) => x.date === a.date);
  return m?.values.weight != null ? fmtNum(m.values.weight, 1) : 'done';
}

function kmLevel(km: number, target: number): Light {
  if (km >= target) return 'green';
  if (km >= target * 0.8) return 'yellow';
  return 'red';
}

/** Cell colour. A recorded walk is rated against its share of the daily km target. */
function cellLevel(data: AppData, a: Activity, st: ActivityStatus, walkTarget: number): Light {
  if (a.kind === 'walk' && st === 'completed') {
    const w = data.walks.find((x) => x.date === a.date && x.slot === a.id);
    if (w) return kmLevel(w.km, walkTarget);
  }
  return STATUS_LEVEL[st];
}

/** Day dot: share of the day's activities done. */
function dayLevel(done: number, missed: number): Light {
  const due = done + missed;
  if (due === 0) return 'none';
  if (missed === 0) return 'green';
  return done / due >= 0.5 ? 'yellow' : 'red';
}

function History() {
  const { data, now } = useStore();
  const { startDate, endDate } = data.profile;
  const target = data.settings.walkKm;
  const last = now < endDate ? now : endDate;
  const rows = startDate <= last ? dateRange(startDate, last).reverse() : [];

  if (rows.length === 0) {
    return <Card><p className="muted">No days yet. The table fills in from {fmtShort(startDate)}.</p></Card>;
  }

  // Totals for the footer, over days that are over (today counts once done).
  const totals = Object.fromEntries(COLUMNS.map((c) => [c.id, { done: 0, due: 0 }]));
  let kmDone = 0, kmDue = 0;

  const body = rows.map((d) => {
    const acts = activitiesFor(data, d);
    const km = walkKm(data, d);
    const walkTarget = target / Math.max(1, acts.filter((x) => x.kind === 'walk').length);
    let done = 0, missed = 0;
    const cells = COLUMNS.map((c) => {
      const a = acts.find((x) => x.id === c.id);
      if (!a) return <td key={c.id} />;
      const st = statusOf(data, a, now);
      if (st === 'completed') { done++; totals[c.id].done++; totals[c.id].due++; }
      if (st === 'missed') { missed++; totals[c.id].due++; }
      const lv = cellLevel(data, a, st, walkTarget);
      return <td key={c.id} className={`cell-${lv}`} title={`${a.label}: ${st}`}>{cellText(data, a, st)}</td>;
    });
    const kmFinal = d < now || km >= target;
    if (kmFinal) { kmDue++; if (km >= target) kmDone++; }
    const kmLv = kmFinal ? kmLevel(km, target) : 'none';
    return (
      <tr key={d}>
        <th scope="row">{fmtWeekdayShort(d)} {fmtShort(d)}</th>
        <td><LightDot level={dayLevel(done, missed)} /></td>
        {cells}
        <td className={`cell-${kmLv}`}>{fmtNum(km, 1)}</td>
      </tr>
    );
  });

  return (
    <Card title="Every day at a glance">
      <div className="legend" style={{ marginBottom: 8 }}>
        <span><LightDot level="green" /> Done</span>
        <span><LightDot level="yellow" /> Partly done</span>
        <span><LightDot level="red" /> Missed</span>
        <span><LightDot level="none" /> Still to do</span>
      </div>
      <p className="small muted" style={{ marginTop: 0 }}>
        The dot after each day is the <strong>day rating</strong>: green when everything is done, yellow when at least half is done, red when less.
      </p>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col" aria-label="Day rating">●</th>
              {COLUMNS.map((c) => <th key={c.id} scope="col">{c.label}</th>)}
              <th scope="col">km</th>
            </tr>
            <tr className="tiny">
              <th scope="row">Target</th>
              <th />
              <th>lb</th>
              <th>km</th>
              <th />
              <th>km</th>
              <th>≥{fmtNum(target, 1)}</th>
            </tr>
          </thead>
          <tbody>{body}</tbody>
          <tfoot className="tiny">
            <tr>
              <th scope="row">Done</th>
              <td />
              {COLUMNS.map((c) => <td key={c.id}>{totals[c.id].due ? `${totals[c.id].done}/${totals[c.id].due}` : '—'}</td>)}
              <td>{kmDue ? `${kmDone}/${kmDue}` : '—'}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="tiny muted" style={{ marginTop: 8 }}>
        Cells show what you did: km walked, the workout, your weight. Blank = not scheduled that day. km: green at the target, yellow from 80%, red below. Each walk's target is the daily target divided by the walks scheduled that day. Scroll sideways to see all columns.
      </p>
    </Card>
  );
}
