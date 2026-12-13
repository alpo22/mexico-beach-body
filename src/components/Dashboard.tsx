import { useStore } from '../store';
import { useGoTab, useOpenSheet } from '../sheets';
import { fmtLong, programPosition, daysBetween } from '../lib/dates';
import { latestValue, startValue } from '../lib/measurements';
import { fmtNum } from '../lib/nutrition';
import type { MealCategory } from '../types';
import { Card, Delta } from './ui';
import { DayChecklist } from './DayChecklist';
import { DailyNutrition } from './DailyNutrition';

export function guessCategory(hour = new Date().getHours()): MealCategory {
  if (hour < 10) return 'breakfast';
  if (hour < 12) return 'morningSnack';
  if (hour < 14) return 'lunch';
  if (hour < 17) return 'afternoonSnack';
  if (hour < 20) return 'dinner';
  return 'eveningSnack';
}

export function BackupReminder() {
  const { data, now } = useStore();
  const goTab = useGoTab();
  const hasData = data.meals.length + data.measurements.length + data.walks.length + data.workoutLogs.length > 0;
  const last = data.lastExportAt ? data.lastExportAt.slice(0, 10) : null;
  const stale = !last || daysBetween(last, now) >= 7;
  if (!hasData || !stale) return null;
  return (
    <div className="banner banner-warn">
      <span aria-hidden="true">💾</span>
      <span className="grow small">
        Your data is stored only on this phone. {last ? `Last backup ${daysBetween(last, now)} days ago.` : 'You have no backup yet.'}
      </span>
      <button type="button" className="btn-ghost btn-sm" onClick={() => goTab('settings')}>Back up</button>
    </div>
  );
}

export function Dashboard() {
  const { data, now } = useStore();
  const open = useOpenSheet();
  const goTab = useGoTab();
  const { profile } = data;
  const pos = programPosition(profile.startDate, profile.endDate, now);

  const weight = latestValue(data, 'weight');
  const waist = latestValue(data, 'waist');
  const startW = startValue(data, 'weight');
  const startWaist = startValue(data, 'waist');

  return (
    <div className="page">
      <header className="page-title">
        <div className="small muted">{fmtLong(now)}</div>
        <div className="hero">
          <span className="hero-num">{pos.daysRemaining}</span>
          <span>{pos.daysRemaining === 1 ? 'day' : 'days'} until Mexico 🌴</span>
        </div>
        <div className="small muted">
          {pos.finished
            ? 'Program finished. Enjoy the beach!'
            : pos.started
              ? `Week ${pos.week} of ${pos.totalWeeks} · Day ${pos.dayNumber} of ${pos.totalDays}`
              : `Program starts in ${pos.daysUntilStart} ${pos.daysUntilStart === 1 ? 'day' : 'days'}`}
        </div>
      </header>

      <BackupReminder />

      <div className="stats">
        <button type="button" className="stat" onClick={() => open({ type: 'measure', date: now })}>
          <div className="stat-label">Weight</div>
          <div className="stat-value">{weight ? `${fmtNum(weight.value, 1)} lb` : '—'}</div>
          <div className="stat-sub">
            {weight && startW != null ? <Delta value={weight.value - startW} unit="lb" /> : <span className="muted">Tap to record</span>}
            <span className="muted"> · goal {fmtNum(profile.targetWeight)} lb</span>
          </div>
        </button>
        <button type="button" className="stat" onClick={() => open({ type: 'measure', date: now })}>
          <div className="stat-label">Waist</div>
          <div className="stat-value">{waist ? `${fmtNum(waist.value, 2)}″` : '—'}</div>
          <div className="stat-sub">
            {waist && startWaist != null ? <Delta value={waist.value - startWaist} unit="in" /> : <span className="muted">Tap to record</span>}
          </div>
        </button>
      </div>

      <Card title="Today's activities">
        <DayChecklist date={now} />
      </Card>

      <Card
        title="Today's nutrition"
        action={<button type="button" className="btn btn-sm" onClick={() => open({ type: 'mealAdd', date: now, category: guessCategory() })}>+ Add meal</button>}
      >
        <DailyNutrition date={now} />
        <button type="button" className="btn-ghost btn-sm" style={{ marginTop: 8, paddingLeft: 0 }} onClick={() => goTab('nutrition')}>
          See meals →
        </button>
      </Card>
    </div>
  );
}
