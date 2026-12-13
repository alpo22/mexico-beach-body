import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore } from '../store';
import { useOpenSheet } from '../sheets';
import { fmtShort, fromISO, toISO } from '../lib/dates';
import { BODY_LABELS, latestValue, series, startValue, unitOf } from '../lib/measurements';
import { programStats } from '../lib/activities';
import { fmtNum } from '../lib/nutrition';
import { exerciseHistory, fmtSets, scoreLabel } from '../lib/workouts';
import type { BodyField, ExerciseLog } from '../types';
import { OPTIONAL_BODY_FIELDS } from '../types';
import { Card, Delta, Stat, useChartColors } from './ui';

export function Progress() {
  const { data } = useStore();
  // Weight and waist always; other measurements once they have data.
  const fields: BodyField[] = ['weight', 'waist', ...OPTIONAL_BODY_FIELDS.filter((f) => series(data, f).length > 0)];
  return (
    <div className="page">
      <h1 className="page-title">Progress</h1>
      <Completion />
      <BodySummary />
      {fields.map((f) => <MeasureChart key={f} field={f} />)}
      <MeasurementLog />
      <StrengthProgress />
    </div>
  );
}

function BodySummary() {
  const { data, now } = useStore();
  const open = useOpenSheet();
  const rows: { f: BodyField; target: number | null }[] = [
    { f: 'weight', target: data.profile.targetWeight },
    { f: 'waist', target: data.profile.targetWaist },
  ];
  return (
    <Card title="Body" action={<button type="button" className="btn btn-sm" onClick={() => open({ type: 'measure', date: now })}>+ Record</button>}>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr><th /><th scope="col">Start</th><th scope="col">Latest</th><th scope="col">Change</th><th scope="col">Target</th></tr>
          </thead>
          <tbody>
            {rows.map(({ f, target }) => {
              const s = startValue(data, f);
              const l = latestValue(data, f);
              const u = unitOf(f);
              return (
                <tr key={f}>
                  <th scope="row">{BODY_LABELS[f]}</th>
                  <td>{s != null ? `${fmtNum(s, 1)} ${u}` : '—'}</td>
                  <td>{l ? `${fmtNum(l.value, 1)} ${u}` : '—'}</td>
                  <td><Delta value={s != null && l ? l.value - s : null} unit={u} /></td>
                  <td>{target ? `${fmtNum(target, 1)} ${u}` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {(() => {
        const s = startValue(data, 'weight'), l = latestValue(data, 'weight');
        if (s == null || !l || !data.profile.targetWeight) return null;
        const left = l.value - data.profile.targetWeight;
        return <p className="small muted">{left > 0 ? `${fmtNum(left, 1)} lb to go to your target.` : 'Target weight reached. 🎉'}</p>;
      })()}
    </Card>
  );
}

const ts = (d: string) => fromISO(d).getTime();
const tickDate = (t: number) => fmtShort(toISO(new Date(t)));

function MeasureChart({ field }: { field: BodyField }) {
  const { data } = useStore();
  const c = useChartColors();
  const pts = series(data, field).map((p) => ({ t: ts(p.date), value: Math.round(p.value * 10) / 10 }));
  const u = unitOf(field);
  const target = field === 'weight' ? data.profile.targetWeight : field === 'waist' ? data.profile.targetWaist : null;
  const start = startValue(data, field);
  // Scale to the recorded data so small changes stay visible. The target line shows only when it is in range.
  const values = pts.map((p) => p.value);
  const pad = u === 'lb' ? 1 : 0.5;
  const lo = Math.floor((Math.min(...values) - pad) * 2) / 2, hi = Math.ceil((Math.max(...values) + pad) * 2) / 2;
  const latest = pts.length ? pts[pts.length - 1].value : null;
  const ticks = axisTicks(lo, hi);
  const targetInRange = !!target && target >= lo && target <= hi;
  return (
    <Card title={BODY_LABELS[field]}>
      {start != null && latest != null && (
        <p className="small" style={{ marginTop: -4 }}>
          <span className="muted">Start</span> {fmtNum(start, 2)} {u} · <span className="muted">Latest</span> {fmtNum(latest, 2)} {u} ·{' '}
          {field === 'weight' || field === 'waist' || field === 'hips'
            ? <Delta value={latest - start} unit={u} />
            : <span>{latest - start > 0 ? '+' : ''}{fmtNum(latest - start, 2)} {u}</span>}
        </p>
      )}
      {pts.length === 0 ? (
        <p className="small muted">No {BODY_LABELS[field].toLowerCase()} recorded yet.{start != null ? ` Start: ${fmtNum(start, 1)} ${u}.` : ''}</p>
      ) : (
        <>
          <div className={field === 'weight' || field === 'waist' ? 'chart' : 'chart-sm'}>
            <ResponsiveContainer>
              <LineChart data={pts} margin={{ top: 10, right: 12, bottom: 0, left: -6 }}>
                <CartesianGrid stroke={c.grid} vertical={false} />
                <XAxis dataKey="t" type="number" scale="time" domain={pts.length === 1 ? [pts[0].t - 3 * 864e5, pts[0].t + 3 * 864e5] : ['dataMin', 'dataMax']} tickFormatter={tickDate} tick={{ fill: c.axis, fontSize: 11 }} stroke={c.grid} minTickGap={24} />
                <YAxis domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} tick={{ fill: c.axis, fontSize: 11 }} stroke={c.grid} width={44} />
                <Tooltip
                  labelFormatter={(t) => tickDate(Number(t))}
                  formatter={(v) => [`${v} ${u}`, BODY_LABELS[field]]}
                  contentStyle={{ background: c.surface, border: `1px solid ${c.grid}`, borderRadius: 8, color: c.text }}
                />
                {targetInRange ? <ReferenceLine y={target!} stroke={c.target} strokeDasharray="4 4" label={{ value: `Target ${target}`, fill: c.axis, fontSize: 11, position: 'insideTopRight' }} /> : null}
                <Line type="linear" dataKey="value" stroke={c.series} strokeWidth={2} dot={{ r: 4, fill: c.series, stroke: c.surface, strokeWidth: 2 }} activeDot={{ r: 6 }} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="tiny muted">
            {target && !targetInRange ? `Target: ${fmtNum(target, 1)} ${u}. ` : ''}Only the days you recorded are shown. Lines join recorded points only.
          </p>
        </>
      )}
    </Card>
  );
}

function MeasurementLog() {
  const { data } = useStore();
  const open = useOpenSheet();
  const list = [...data.measurements].sort((a, b) => b.date.localeCompare(a.date));
  if (list.length === 0) return null;
  return (
    <Card title="Measurement log">
      <details>
        <summary>{list.length} records · tap one to edit or delete</summary>
        <ul className="list">
          {list.map((m) => (
            <li key={m.id}>
              <button type="button" className="list-btn spread" onClick={() => open({ type: 'measure', date: m.date, id: m.id })}>
                <strong>{fmtShort(m.date)}</strong>
                <span className="small">
                  {Object.entries(m.values).map(([k, v]) => `${BODY_LABELS[k as BodyField]} ${fmtNum(v!, 1)}`).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </details>
    </Card>
  );
}

function Completion() {
  const { data, now } = useStore();
  const c = useChartColors();
  const st = programStats(data, now);
  const pie = [
    { name: 'Completed', value: st.overall.completed, color: c.good },
    { name: 'Missed', value: st.overall.missed, color: c.bad },
    { name: 'Still to come', value: st.overall.pending, color: c.pending },
  ];
  const weekly = st.weekly.map((w) => ({ label: w.label, pct: w.pct ?? 0, has: w.pct !== null, completed: w.completed, missed: w.missed }));
  return (
    <Card title="Program completion">
      <div className="stats">
        <Stat label="Adherence so far" value={st.adherencePct == null ? '—' : `${st.adherencePct}%`} sub={<span className="muted">done ÷ due</span>} />
        <Stat label="Whole program" value={`${st.programPct}%`} sub={<span className="muted">{st.overall.completed} of {st.overall.total} activities</span>} />
        <Stat label="Strength workouts" value={`${st.workouts.completed}/${st.workouts.completed + st.workouts.missed}`} sub={<span className="muted">of {st.workouts.total} planned</span>} />
        <Stat label="Walking days" value={`${st.walkDays.completed}/${st.walkDays.due}`} sub={<span className="muted">all walks done</span>} />
        <Stat label="Distance target days" value={`${st.kmDays.achieved}/${st.kmDays.due}`} sub={<span className="muted">≥ {fmtNum(data.settings.walkKm, 1)} km</span>} />
        <Stat label="Missed activities" value={st.overall.missed} />
        <Stat label="Workouts finished" value={st.totalWorkoutsLogged} sub={<span className="muted">all time</span>} />
        <Stat label="Walk sessions" value={st.totalWalkSessions} sub={<span className="muted">all time</span>} />
      </div>

      <h3 style={{ marginTop: 16 }}>Completed vs missed</h3>
      <div className="row" style={{ alignItems: 'center' }}>
        <div style={{ width: 150, height: 150, flex: 'none' }}>
          <ResponsiveContainer>
            <PieChart>
              <Pie data={pie.filter((p) => p.value > 0).length ? pie : [{ name: 'None', value: 1, color: c.pending }]} dataKey="value" nameKey="name" innerRadius={44} outerRadius={70} stroke={c.surface} strokeWidth={2} isAnimationActive={false}>
                {(pie.filter((p) => p.value > 0).length ? pie : [{ color: c.pending }]).map((p, i) => <Cell key={i} fill={p.color} />)}
              </Pie>
              <Tooltip contentStyle={{ background: c.surface, border: `1px solid ${c.grid}`, borderRadius: 8, color: c.text }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="legend" style={{ flexDirection: 'column', gap: 6, fontSize: '0.9rem' }}>
          {pie.map((p) => (
            <span key={p.name}><i className="swatch" style={{ background: p.color }} /> {p.name}: <strong style={{ color: 'var(--text)' }}>{p.value}</strong></span>
          ))}
        </div>
      </div>

      <h3 style={{ marginTop: 16 }}>Weekly completion</h3>
      <div className="chart-sm">
        <ResponsiveContainer>
          <BarChart data={weekly} margin={{ top: 16, right: 8, bottom: 0, left: -20 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis dataKey="label" tick={{ fill: c.axis, fontSize: 11 }} stroke={c.grid} />
            <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tickFormatter={(v) => `${v}%`} tick={{ fill: c.axis, fontSize: 11 }} stroke={c.grid} />
            <Tooltip
              cursor={{ fill: c.grid, opacity: 0.4 }}
              formatter={(_v, _n, item) => {
                const p = item.payload as (typeof weekly)[number];
                return [p.has ? `${p.pct}% (${p.completed} done, ${p.missed} missed)` : 'Nothing due yet', 'Completion'];
              }}
              contentStyle={{ background: c.surface, border: `1px solid ${c.grid}`, borderRadius: 8, color: c.text }}
            />
            <Bar dataKey="pct" fill={c.series} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false}
              label={{ position: 'top', fill: c.axis, fontSize: 11, formatter: (v: unknown) => (Number(v) > 0 ? `${v}%` : '') }} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      {st.missedList.length > 0 && (
        <details>
          <summary>Missed activities ({st.missedList.length})</summary>
          <ul className="list small">
            {st.missedList.slice().reverse().map((a) => <li key={a.date + a.id}>{fmtShort(a.date)} · {a.label}</li>)}
          </ul>
        </details>
      )}
      <p className="tiny muted">Future activities never count as missed. Today counts only once done.</p>
    </Card>
  );
}

/** One small chart per exercise, grouped by workout. */
function StrengthProgress() {
  const { data } = useStore();
  const seen = new Set<string>();
  const groups: { title: string; items: { key: string; name: string; kind: ExerciseLog['kind']; alsoIn: string[] }[] }[] = [];
  for (const w of data.workouts) {
    const items = w.exercises.filter((e) => !seen.has(e.key)).map((e) => {
      seen.add(e.key);
      const alsoIn = data.workouts.filter((o) => o.id !== w.id && o.exercises.some((x) => x.key === e.key)).map((o) => o.name);
      return { key: e.key, name: e.name, kind: e.kind, alsoIn };
    });
    if (items.length) groups.push({ title: w.name, items });
  }
  // Exercises you did in the past that are no longer in any workout.
  const old = new Map<string, ExerciseLog>();
  for (const l of data.workoutLogs) for (const e of l.exercises) if (!seen.has(e.key)) old.set(e.key, e);
  if (old.size) groups.push({ title: 'No longer in a workout', items: [...old.values()].map((e) => ({ key: e.key, name: e.name, kind: e.kind, alsoIn: [] })) });

  return (
    <Card title="Strength progress">
      <p className="small muted" style={{ marginTop: -4 }}>
        Weights: estimated 1-rep max from your best set each session, weight × (1 + reps ÷ 30). Bodyweight: total reps. Timed: total seconds.
      </p>
      {groups.map((g) => (
        <div key={g.title} style={{ marginTop: 14 }}>
          <h3>{g.title}</h3>
          {g.items.map((it) => <ExerciseChart key={it.key} exKey={it.key} name={it.name} kind={it.kind} alsoIn={it.alsoIn} />)}
        </div>
      ))}
    </Card>
  );
}

function ExerciseChart({ exKey, name, kind, alsoIn }: { exKey: string; name: string; kind: ExerciseLog['kind']; alsoIn: string[] }) {
  const { data } = useStore();
  const c = useChartColors();
  const hist = exerciseHistory(data.workoutLogs, exKey);
  const pts = hist.map((h) => ({ t: ts(h.date), value: h.value }));
  const last = [...data.workoutLogs]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((l) => ({ date: l.date, ex: l.exercises.find((e) => e.key === exKey) }))
    .find((x) => x.ex && fmtSets(x.ex) !== '—');
  const unit = kind === 'weight' ? 'lb' : kind === 'time' ? 's' : 'reps';
  const change = pts.length > 1 ? pts[pts.length - 1].value - pts[0].value : null;
  return (
    <div style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
      <div className="spread">
        <strong>{name}</strong>
        {change != null && <span className={change > 0 ? 'delta-good small' : change < 0 ? 'delta-bad small' : 'muted small'}>{change > 0 ? '▲ +' : change < 0 ? '▼ ' : '±'}{fmtNum(change, 1)} {unit}</span>}
      </div>
      <div className="tiny muted">
        {last ? `Last: ${fmtShort(last.date)} — ${fmtSets(last.ex!)}` : 'No sessions yet'}
        {alsoIn.length ? ` · also in ${alsoIn.join(', ')}` : ''}
      </div>
      {pts.length > 0 && (
        <div style={{ width: '100%', height: 120, marginTop: 4 }}>
          <ResponsiveContainer>
            <LineChart data={pts} margin={{ top: 6, right: 12, bottom: 0, left: -12 }}>
              <CartesianGrid stroke={c.grid} vertical={false} />
              <XAxis dataKey="t" type="number" scale="time" domain={pts.length === 1 ? [pts[0].t - 3 * 864e5, pts[0].t + 3 * 864e5] : ['dataMin', 'dataMax']} tickFormatter={tickDate} tick={{ fill: c.axis, fontSize: 10 }} stroke={c.grid} minTickGap={24} />
              <YAxis domain={['auto', 'auto']} allowDecimals={false} tick={{ fill: c.axis, fontSize: 10 }} stroke={c.grid} width={40} />
              <Tooltip labelFormatter={(t) => tickDate(Number(t))} formatter={(v) => [`${v} ${unit}`, scoreLabel(kind)]} contentStyle={{ background: c.surface, border: `1px solid ${c.grid}`, borderRadius: 8, color: c.text }} />
              <Line type="linear" dataKey="value" stroke={c.series} strokeWidth={2} dot={{ r: 4, fill: c.series, stroke: c.surface, strokeWidth: 2 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/** Round Y-axis ticks (at most 6) that cover lo..hi, so labels stay short and are not cut off. */
export function axisTicks(lo: number, hi: number): number[] {
  const step = [0.25, 0.5, 1, 2, 5, 10, 20].find((st) => Math.ceil(hi / st) - Math.floor(lo / st) <= 5) ?? 50;
  const out: number[] = [];
  for (let v = Math.floor(lo / step) * step; v <= Math.ceil(hi / step) * step + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}
