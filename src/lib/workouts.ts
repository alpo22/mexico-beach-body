import type { ExerciseLog, ISODate, SetLog, WorkoutLog, WorkoutTemplate } from '../types';

/** Epley estimate of a one-rep max. */
export function estimate1RM(weight: number, reps: number): number {
  if (!(weight > 0) || !(reps > 0)) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

/** Main progress number of one exercise in one session. */
export function sessionScore(ex: ExerciseLog): number {
  const sets = ex.sets.filter((s) => s.done || (s.reps ?? 0) > 0);
  if (ex.kind === 'weight') {
    return Math.max(0, ...sets.map((s) => estimate1RM(s.weight ?? 0, s.reps ?? 0)));
  }
  // Bodyweight: total reps. Timed: total seconds.
  return sets.reduce((sum, s) => sum + (s.reps ?? 0), 0);
}

export function scoreLabel(kind: ExerciseLog['kind']): string {
  return kind === 'weight' ? 'Est. 1-rep max (lb)' : kind === 'time' ? 'Total seconds' : 'Total reps';
}

/** Most recent earlier record of an exercise, from any workout. */
export function lastTime(logs: WorkoutLog[], key: string, beforeDate: ISODate, excludeId?: string): { date: ISODate; log: ExerciseLog } | null {
  let best: { date: ISODate; log: ExerciseLog } | null = null;
  for (const l of logs) {
    if (l.id === excludeId || l.date >= beforeDate) continue;
    const ex = l.exercises.find((e) => e.key === key && e.sets.some((s) => s.done || (s.reps ?? 0) > 0));
    if (ex && (!best || l.date > best.date)) best = { date: l.date, log: ex };
  }
  return best;
}

export function fmtSets(ex: ExerciseLog): string {
  const sets = ex.sets.filter((s) => s.done || (s.reps ?? 0) > 0);
  if (sets.length === 0) return '—';
  const unit = ex.kind === 'time' ? 's' : '';
  return sets
    .map((s) => (ex.kind === 'weight' && s.weight ? `${s.weight}×${s.reps ?? 0}` : `${s.reps ?? 0}${unit}`))
    .join(', ');
}

export function exerciseHistory(logs: WorkoutLog[], key: string): { date: ISODate; value: number; kind: ExerciseLog['kind'] }[] {
  return logs
    .flatMap((l) => {
      const ex = l.exercises.find((e) => e.key === key);
      if (!ex) return [];
      const value = Math.round(sessionScore(ex) * 10) / 10;
      return value > 0 ? [{ date: l.date, value, kind: ex.kind }] : [];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** A new log for a workout. Weights start from the last session so you only change what is different. */
export function newWorkoutLog(tpl: WorkoutTemplate, date: ISODate, logs: WorkoutLog[], id: string): WorkoutLog {
  return {
    id,
    date,
    workoutId: tpl.id,
    completed: false,
    exercises: tpl.exercises.map((e) => {
      const prev = lastTime(logs, e.key, date);
      const sets: SetLog[] = Array.from({ length: e.sets }, (_, i) => ({
        weight: prev?.log.sets[i]?.weight ?? prev?.log.sets[0]?.weight ?? null,
        reps: null,
        done: false,
      }));
      return { key: e.key, name: e.name, kind: e.kind, sets };
    }),
  };
}

/** Number from the target reps text: '12' → 12, '10 per leg' → 10, '40 sec' → 40, 'max' → null. */
export function targetNumber(reps: string): number | null {
  const m = reps.match(/\d+/);
  return m ? Number(m[0]) : null;
}

export function slug(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exercise';
}
