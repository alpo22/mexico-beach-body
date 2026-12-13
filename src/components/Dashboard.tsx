import { useStore } from '../store';
import { useGoTab, useOpenSheet } from '../sheets';
import { fmtLong, programPosition } from '../lib/dates';
import type { MealCategory } from '../types';
import { Card } from './ui';
import { DayChecklist } from './DayChecklist';
import { DailyNutrition } from './DailyNutrition';
import { inDemo } from '../lib/demo';

export function guessCategory(hour = new Date().getHours()): MealCategory {
  if (hour < 10) return 'breakfast';
  if (hour < 12) return 'morningSnack';
  if (hour < 14) return 'lunch';
  if (hour < 17) return 'afternoonSnack';
  if (hour < 20) return 'dinner';
  return 'eveningSnack';
}

export function Dashboard() {
  const { data, now } = useStore();
  const open = useOpenSheet();
  const goTab = useGoTab();
  const { profile } = data;
  const pos = programPosition(profile.startDate, profile.endDate, now);


  return (
    <div className="page">
      {inDemo() && (
        <div className="banner banner-warn">
          <span className="grow small"><strong>Demo data.</strong> Nothing you log now is kept.</span>
          <button type="button" className="btn-ghost btn-sm" onClick={() => goTab('settings')}>Exit demo</button>
        </div>
      )}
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
