import type { ActivityKind, ActivityStatus, AppData, ISODate } from '../types';
import { addDays, dateRange, daysBetween, fmtShort, today, weekday } from './dates';

export interface Activity {
  id: string; // unique within the day: 'walk:0', 'walk:1', 'workout', 'measure'
  date: ISODate;
  kind: ActivityKind;
  label: string;
  workoutId?: string;
}

export function activitiesFor(data: AppData, date: ISODate): Activity[] {
  const tpl = data.schedule[weekday(date)];
  if (!tpl) return [];
  // Order of the day: weigh-in, first walk, workout, then the other walks.
  const walks: Activity[] = tpl.walks.map((label, i) => ({ id: `walk:${i}`, date, kind: 'walk', label }));
  const list: Activity[] = [];
  if (tpl.measure) list.push({ id: 'measure', date, kind: 'measure', label: 'Weigh-in & waist' });
  list.push(...walks.slice(0, 1));
  const w = tpl.workoutId ? data.workouts.find((x) => x.id === tpl.workoutId) : undefined;
  if (w) list.push({ id: 'workout', date, kind: 'workout', label: w.name, workoutId: w.id });
  list.push(...walks.slice(1));
  return list;
}

/** True when the app has a record that shows the activity was done. */
export function hasEvidence(data: AppData, a: Activity): boolean {
  if (a.kind === 'walk') return data.walks.some((w) => w.date === a.date && w.slot === a.id);
  if (a.kind === 'workout') return data.workoutLogs.some((l) => l.date === a.date && l.completed);
  return data.measurements.some((m) => m.date === a.date && (m.values.weight != null || m.values.waist != null));
}

export function overrideFor(data: AppData, a: Activity): ActivityStatus | undefined {
  return data.statusOverrides[a.date]?.[a.id];
}

/**
 * Manual status wins. Otherwise: completed if there is a record,
 * missed only when the date has passed, else pending.
 */
export function statusOf(data: AppData, a: Activity, now: ISODate = today()): ActivityStatus {
  const manual = overrideFor(data, a);
  if (manual) return manual;
  if (hasEvidence(data, a)) return 'completed';
  return a.date < now ? 'missed' : 'pending';
}

export function walkKm(data: AppData, date: ISODate): number {
  return data.walks.filter((w) => w.date === date).reduce((s, w) => s + (w.km || 0), 0);
}

export interface Tally {
  completed: number;
  missed: number;
  pending: number;
  total: number; // all scheduled in the program, future included
}

export interface WeekStat {
  week: number;
  label: string;
  completed: number;
  missed: number;
  pct: number | null; // null when nothing is due yet
}

export interface ProgramStats {
  overall: Tally;
  workouts: Tally;
  walks: Tally;
  measures: Tally;
  walkDays: { completed: number; due: number; total: number };
  kmDays: { achieved: number; due: number };
  weekly: WeekStat[];
  adherencePct: number | null; // completed / (completed + missed)
  programPct: number; // completed / everything scheduled in the program
  totalWorkoutsLogged: number;
  totalWalkSessions: number;
  missedList: Activity[];
}

const emptyTally = (): Tally => ({ completed: 0, missed: 0, pending: 0, total: 0 });

export function programStats(data: AppData, now: ISODate = today()): ProgramStats {
  const { startDate, endDate } = data.profile;
  const overall = emptyTally(), workouts = emptyTally(), walks = emptyTally(), measures = emptyTally();
  const walkDays = { completed: 0, due: 0, total: 0 };
  const kmDays = { achieved: 0, due: 0 };
  const weekly: WeekStat[] = [];
  const missedList: Activity[] = [];

  for (const date of startDate <= endDate ? dateRange(startDate, endDate) : []) {
    const weekIdx = Math.floor(daysBetween(startDate, date) / 7);
    if (!weekly[weekIdx]) {
      weekly[weekIdx] = { week: weekIdx + 1, label: `Wk ${weekIdx + 1}`, completed: 0, missed: 0, pct: null };
    }
    const acts = activitiesFor(data, date);
    let walkCount = 0, walkDone = 0;
    for (const a of acts) {
      const st = date > now ? 'pending' : statusOf(data, a, now);
      const bucket = a.kind === 'walk' ? walks : a.kind === 'workout' ? workouts : measures;
      for (const t of [overall, bucket]) {
        t.total++;
        t[st]++;
      }
      if (st === 'completed') weekly[weekIdx].completed++;
      if (st === 'missed') {
        weekly[weekIdx].missed++;
        missedList.push(a);
      }
      if (a.kind === 'walk') {
        walkCount++;
        if (st === 'completed') walkDone++;
      }
    }
    if (walkCount > 0) {
      walkDays.total++;
      const complete = walkDone === walkCount;
      // Today counts once it is complete; until then it is not yet due.
      if (date < now || (date === now && complete)) {
        walkDays.due++;
        if (complete) walkDays.completed++;
      }
    }
    const km = walkKm(data, date);
    if (date < now || (date === now && km >= data.settings.walkKm)) {
      kmDays.due++;
      if (km >= data.settings.walkKm) kmDays.achieved++;
    }
  }

  for (const w of weekly) {
    const due = w.completed + w.missed;
    w.pct = due > 0 ? Math.round((w.completed / due) * 100) : null;
  }
  const decided = overall.completed + overall.missed;
  return {
    overall, workouts, walks, measures, walkDays, kmDays, weekly,
    adherencePct: decided > 0 ? Math.round((overall.completed / decided) * 100) : null,
    programPct: overall.total > 0 ? Math.round((overall.completed / overall.total) * 100) : 0,
    totalWorkoutsLogged: data.workoutLogs.filter((l) => l.completed).length,
    totalWalkSessions: data.walks.length,
    missedList,
  };
}

export function weekLabel(startDate: ISODate, week: number): string {
  return fmtShort(addDays(startDate, (week - 1) * 7));
}
