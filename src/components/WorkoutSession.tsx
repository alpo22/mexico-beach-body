import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { uid } from '../lib/storage';
import { fmtShort } from '../lib/dates';
import { fmtSets, lastTime, newWorkoutLog, targetNumber } from '../lib/workouts';
import type { ISODate, WorkoutLog } from '../types';
import { NumberInput, Sheet } from './ui';
import { requestSettingsSection, useGoTab } from '../sheets';

let audio: AudioContext | null = null;
/** Must run inside a tap, so iOS allows sound later. */
function unlockAudio() {
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') void audio.resume();
  } catch { /* no audio support */ }
}
function beep() {
  if (!audio) return;
  try {
    for (const [i, f] of [880, 880, 1175].entries()) {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = f;
      o.connect(g).connect(audio.destination);
      const t = audio.currentTime + i * 0.25;
      g.gain.setValueAtTime(0.25, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      o.start(t);
      o.stop(t + 0.2);
    }
  } catch { /* ignore */ }
  navigator.vibrate?.([200, 100, 200]);
}

export function RestTimer({ endAt, onAdd, onStop }: { endAt: number; onAdd: (s: number) => void; onStop: () => void }) {
  const [nowMs, setNowMs] = useState(Date.now());
  const beeped = useRef(false);
  useEffect(() => {
    beeped.current = false;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [endAt]);
  const left = Math.max(0, Math.ceil((endAt - nowMs) / 1000));
  useEffect(() => {
    if (left === 0 && !beeped.current) {
      beeped.current = true;
      beep();
      const t = window.setTimeout(onStop, 4000);
      return () => window.clearTimeout(t);
    }
  }, [left, onStop]);
  const mm = Math.floor(left / 60), ss = String(left % 60).padStart(2, '0');
  return (
    <div className={`timer ${left === 0 ? 'done' : ''}`} role="timer" aria-live="polite">
      <span className="timer-num">{mm}:{ss}</span>
      <span className="grow small">{left === 0 ? 'Rest done. Next set!' : 'Rest'}</span>
      <button type="button" className="btn-sm" onClick={() => onAdd(15)}>+15s</button>
      <button type="button" className="btn-sm" onClick={onStop}>{left === 0 ? 'OK' : 'Skip'}</button>
    </div>
  );
}

export function WorkoutSession({ date, workoutId, onClose }: { date: ISODate; workoutId: string; onClose: () => void }) {
  const { data, update } = useStore();
  const tpl = data.workouts.find((w) => w.id === workoutId);
  const stored = data.workoutLogs.find((l) => l.date === date && l.workoutId === workoutId);
  const [draft] = useState<WorkoutLog | null>(() => (tpl && !stored ? newWorkoutLog(tpl, date, data.workoutLogs, uid()) : null));
  const log = stored ?? draft;
  const [restEnd, setRestEnd] = useState<number | null>(null);
  const stopRest = useCallback(() => setRestEnd(null), []);
  const goTab = useGoTab();

  if (!tpl || !log) {
    return (
      <Sheet title="Workout" onClose={onClose}>
        <p>This workout no longer exists. Check the weekly plan in Settings.</p>
      </Sheet>
    );
  }

  /** Every change writes the whole log to storage, so nothing is lost if the app closes. */
  const change = (fn: (l: WorkoutLog) => void) =>
    update((d) => {
      let l = d.workoutLogs.find((x) => x.id === log.id);
      if (!l) {
        l = structuredClone(log);
        d.workoutLogs.push(l);
      }
      fn(l);
    });

  const startRest = () => setRestEnd(Date.now() + data.settings.restSeconds * 1000);

  const finish = (completed: boolean) => {
    change((l) => {
      l.completed = completed;
    });
    if (completed) onClose();
  };

  const remove = () => {
    if (!stored || !window.confirm('Delete this workout record?')) return;
    update((d) => {
      d.workoutLogs = d.workoutLogs.filter((l) => l.id !== stored.id);
    });
    onClose();
  };

  return (
    <Sheet
      title={`${tpl.name} · ${fmtShort(date)}`}
      onClose={onClose}
      footer={
        <>
          {stored && <button type="button" className="btn-danger" onClick={remove}>Delete</button>}
          {log.completed ? (
            <button type="button" className="btn-soft" onClick={() => finish(false)}>Mark not finished</button>
          ) : (
            <button type="button" className="btn" onClick={() => finish(true)}>Finish workout</button>
          )}
        </>
      }
    >
      {log.completed && <div className="banner banner-info">✓ Workout finished. You can still edit it.</div>}
      <button type="button" className="btn-ghost btn-sm" style={{ paddingLeft: 0 }} onClick={() => { requestSettingsSection('workouts'); onClose(); goTab('settings'); }}>
        ✏️ Edit exercises, sets and reps
      </button>
      {log.exercises.map((ex, ei) => {
        const planned = tpl.exercises.find((e) => e.key === ex.key);
        const prev = lastTime(data.workoutLogs, ex.key, date, log.id);
        const target = planned ? targetNumber(planned.reps) : null;
        return (
          <div key={ex.key + ei} className="exercise">
            <div className="spread">
              <h3>{ex.name}</h3>
              <span className="small muted nowrap">{planned ? `${planned.sets} × ${planned.reps}` : ''}</span>
            </div>
            <div className="small muted">
              Last time: {prev ? `${fmtShort(prev.date)} — ${fmtSets(prev.log)}` : 'no record yet'}
            </div>
            <div className="set-row tiny muted" aria-hidden="true">
              <span>Set</span>
              <span>{ex.kind === 'weight' ? 'Weight (lb)' : ''}</span>
              <span>{ex.kind === 'time' ? 'Seconds' : 'Reps'}</span>
              <span>Done</span>
            </div>
            {ex.sets.map((s, si) => (
              <div key={si} className="set-row">
                <span className="center"><strong>{si + 1}</strong></span>
                {ex.kind === 'weight' ? (
                  <NumberInput
                    value={s.weight}
                    step={2.5}
                    placeholder="lb"
                    label={`Set ${si + 1} weight`}
                    className="sr-label"
                    onChange={(v) =>
                      change((l) => {
                        const e = l.exercises[ei];
                        e.sets[si].weight = v;
                        // Copy the weight to later sets that are not done yet.
                        for (let k = si + 1; k < e.sets.length; k++) if (!e.sets[k].done) e.sets[k].weight = v;
                      })
                    }
                  />
                ) : (
                  <span className="small muted">{ex.kind === 'time' ? 'Hold' : 'Bodyweight'}</span>
                )}
                <NumberInput
                  value={s.reps}
                  step={1}
                  placeholder={target != null ? String(target) : 'reps'}
                  label={`Set ${si + 1} ${ex.kind === 'time' ? 'seconds' : 'reps'}`}
                  className="sr-label"
                  onChange={(v) => change((l) => { l.exercises[ei].sets[si].reps = v; })}
                />
                <button
                  type="button"
                  className={`tick ${s.done ? 'completed' : ''}`}
                  aria-label={`Set ${si + 1} ${s.done ? 'done' : 'not done'}`}
                  aria-pressed={s.done}
                  onClick={() => {
                    unlockAudio();
                    const nowDone = !s.done;
                    change((l) => {
                      const set = l.exercises[ei].sets[si];
                      set.done = nowDone;
                      if (nowDone && set.reps == null && target != null) set.reps = target;
                    });
                    if (nowDone) startRest();
                  }}
                >✓</button>
              </div>
            ))}
            <div className="row" style={{ marginTop: 8 }}>
              <button type="button" className="btn-ghost btn-sm" onClick={() => change((l) => {
                const sets = l.exercises[ei].sets;
                sets.push({ weight: sets[sets.length - 1]?.weight ?? null, reps: null, done: false });
              })}>+ Set</button>
              {ex.sets.length > 1 && (
                <button type="button" className="btn-ghost btn-sm" onClick={() => change((l) => { l.exercises[ei].sets.pop(); })}>− Set</button>
              )}
              <span className="grow" />
              <button type="button" className="btn-soft btn-sm" onClick={() => { unlockAudio(); startRest(); }}>⏱ Rest {data.settings.restSeconds}s</button>
            </div>
          </div>
        );
      })}
      <div style={{ height: restEnd ? 80 : 0 }} />
      {restEnd && <RestTimer endAt={restEnd} onAdd={(s) => setRestEnd((e) => (e ?? Date.now()) + s * 1000)} onStop={stopRest} />}
    </Sheet>
  );
}
