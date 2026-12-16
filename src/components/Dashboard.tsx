import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { addDays, fmtLong, programPosition } from '../lib/dates';
import type { ISODate } from '../types';
import { Card } from './ui';
import { DayChecklist } from './DayChecklist';
import { TodayNutrition } from './TodayNutrition';

export function Dashboard() {
  const { data, now } = useStore();
  const { profile } = data;
  const pos = programPosition(profile.startDate, profile.endDate, now);
  const [date, setDate] = useState<ISODate>(now);
  useEffect(() => setDate(now), [now]); // follow midnight and the demo arrows
  const isToday = date === now;
  const datePos = programPosition(profile.startDate, profile.endDate, date);
  const inProgram = date >= profile.startDate && date <= profile.endDate;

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

      <div className="card" style={{ padding: 6 }}>
        <div className="spread">
          <button type="button" className="btn-ghost" aria-label="Show previous day" onClick={() => setDate(addDays(date, -1))}>‹</button>
          <div className="center grow">
            <div><strong>{isToday ? 'Today' : fmtLong(date)}</strong></div>
            <div className="tiny muted">
              {inProgram ? `Week ${datePos.week} · Day ${datePos.dayNumber} of ${datePos.totalDays}` : date < profile.startDate ? 'Before the program' : 'After the program'}
            </div>
          </div>
          <button type="button" className="btn-ghost" aria-label="Show next day" onClick={() => setDate(addDays(date, 1))}>›</button>
        </div>
        {!isToday && (
          <button type="button" className="btn-ghost btn-sm btn-block" onClick={() => setDate(now)}>Back to today</button>
        )}
      </div>

      <Card title={isToday ? "Today's activities" : 'Activities'}>
        <DayChecklist date={date} />
      </Card>

      <Card title={isToday ? "Today's nutrition" : 'Nutrition'}>
        <TodayNutrition date={date} finished={date < now} />
      </Card>
    </div>
  );
}
