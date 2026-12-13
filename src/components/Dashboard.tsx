import { useStore } from '../store';
import { fmtLong, programPosition } from '../lib/dates';
import { Card } from './ui';
import { DayChecklist } from './DayChecklist';
import { TodayNutrition } from './TodayNutrition';

export function Dashboard() {
  const { data, now } = useStore();
  const { profile } = data;
  const pos = programPosition(profile.startDate, profile.endDate, now);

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

      <Card title="Today's activities">
        <DayChecklist date={now} />
      </Card>

      <Card title="Today's nutrition">
        <TodayNutrition date={now} />
      </Card>
    </div>
  );
}
