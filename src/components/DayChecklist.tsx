import { useStore } from '../store';
import { useOpenSheet } from '../sheets';
import { activitiesFor, hasEvidence, statusOf, walkKm, type Activity } from '../lib/activities';
import { uid } from '../lib/storage';
import { fmtNum } from '../lib/nutrition';
import type { ActivityStatus, ISODate } from '../types';
import { ProgressBar, StatusSelect } from './ui';

const KIND_ICON = { walk: '🚶', workout: '🏋️', measure: '📏' } as const;

export function DayChecklist({ date }: { date: ISODate }) {
  const { data, update, now } = useStore();
  const open = useOpenSheet();
  const acts = activitiesFor(data, date);
  const km = walkKm(data, date);
  const target = data.settings.walkKm;
  const extraWalks = data.walks.filter((w) => w.date === date && !acts.some((a) => a.id === w.slot));

  const setStatus = (a: Activity, s: ActivityStatus | 'auto') =>
    update((d) => {
      const day = (d.statusOverrides[a.date] ??= {});
      if (s === 'auto') delete day[a.id];
      else day[a.id] = s;
      if (Object.keys(day).length === 0) delete d.statusOverrides[a.date];
    });

  const tap = (a: Activity) => {
    const st = statusOf(data, a, now);
    if (a.kind === 'workout') return open({ type: 'workout', date, workoutId: a.workoutId! });
    if (a.kind === 'measure') return open({ type: 'measure', date });
    // Walk: one tap logs it with a sensible distance; tap again to undo.
    if (hasEvidence(data, a)) {
      update((d) => {
        d.walks = d.walks.filter((w) => !(w.date === date && w.slot === a.id));
        if (d.statusOverrides[date]) delete d.statusOverrides[date][a.id];
      });
      return;
    }
    if (st === 'completed') return setStatus(a, 'auto');
    const openSlots = acts.filter((x) => x.kind === 'walk' && !hasEvidence(data, x)).length;
    const remaining = Math.max(target - km, 0);
    const guess = Math.max(0.5, Math.round((remaining / Math.max(openSlots, 1)) * 10) / 10 || target / Math.max(openSlots, 1));
    update((d) => {
      d.walks.push({ id: uid(), date, km: guess, slot: a.id });
      if (d.statusOverrides[date]) delete d.statusOverrides[date][a.id];
    });
  };

  return (
    <div>
      {acts.length === 0 && <p className="muted">Nothing scheduled.</p>}
      <ul className="checklist">
        {acts.map((a) => {
          const st = statusOf(data, a, now);
          const walk = a.kind === 'walk' ? data.walks.find((w) => w.date === date && w.slot === a.id) : undefined;
          const log = a.kind === 'workout' ? data.workoutLogs.find((l) => l.date === date && l.workoutId === a.workoutId) : undefined;
          return (
            <li key={a.id}>
              <button type="button" className={`tick ${st}`} onClick={() => tap(a)} aria-label={`${a.label}: ${st}. Tap to ${a.kind === 'walk' ? 'toggle' : 'open'}`}>
                {st === 'missed' ? '✕' : '✓'}
              </button>
              <div className="grow">
                <div>
                  <span aria-hidden="true">{KIND_ICON[a.kind]} </span>
                  {a.label}
                </div>
                <div className="small muted">
                  {walk && (
                    <button type="button" className="btn-ghost btn-sm" style={{ padding: 0, minHeight: 0 }} onClick={() => open({ type: 'walk', date, walkId: walk.id })}>
                      {fmtNum(walk.km, 1)} km · edit
                    </button>
                  )}
                  {a.kind === 'workout' && (log ? (log.completed ? 'Finished · tap to view' : 'In progress · tap to continue') : 'Tap to start')}
                  {a.kind === 'measure' && (st === 'completed' ? 'Recorded · tap to edit' : 'Weight + waist')}
                </div>
              </div>
              <StatusSelect status={st} label={a.label} onChange={(s) => setStatus(a, s)} />
            </li>
          );
        })}
      </ul>

      <div style={{ marginTop: 10 }}>
        <div className="spread small">
          <span>
            <strong>{fmtNum(km, 1)}</strong> / {fmtNum(target, 1)} km walked
          </span>
          <span className="muted">{km >= target ? '✓ Target reached' : `${fmtNum(Math.max(target - km, 0), 1)} km to go`}</span>
        </div>
        <ProgressBar value={km} max={target} level={km >= target ? 'green' : undefined} label="Walking distance" />
        {extraWalks.length > 0 && (
          <ul className="list small" style={{ marginTop: 6 }}>
            {extraWalks.map((w, i) => (
              <li key={w.id} className="spread" style={{ padding: '4px 0' }}>
                <span>Extra walk {i + 1}: {fmtNum(w.km, 1)} km</span>
                <button type="button" className="btn-ghost btn-sm" onClick={() => open({ type: 'walk', date, walkId: w.id })}>Edit</button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn-soft btn-sm" style={{ marginTop: 8 }} onClick={() => open({ type: 'walk', date })}>
          + Add a walk
        </button>
      </div>
    </div>
  );
}
