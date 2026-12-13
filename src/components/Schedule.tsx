import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { activitiesFor, statusOf, walkKm } from '../lib/activities';
import { dateRange, daysBetween, fmtShort, fmtWeekdayShort } from '../lib/dates';
import { fmtNum } from '../lib/nutrition';
import type { ISODate } from '../types';
import { Card } from './ui';
import { DayChecklist } from './DayChecklist';

export function Schedule() {
  return (
    <div className="page">
      <h1 className="page-title">Schedule</h1>
      <Days />
    </div>
  );
}

const MARK = { completed: '✓', missed: '✕', pending: '○' } as const;

function Days() {
  const { data, now } = useStore();
  const { startDate, endDate } = data.profile;
  const all = startDate <= endDate ? dateRange(startDate, endDate) : [];
  const initial = all.includes(now) ? now : now < startDate ? startDate : endDate;
  const [selected, setSelected] = useState<ISODate | null>(initial);
  useEffect(() => setSelected(initial), [initial]);

  const weeks: ISODate[][] = [];
  for (const d of all) {
    const w = Math.floor(daysBetween(startDate, d) / 7);
    (weeks[w] ??= []).push(d);
  }

  return (
    <>
      {now < startDate && (
        <Card title={`Today · ${fmtShort(now)} (before the program)`}>
          <DayChecklist date={now} />
        </Card>
      )}
      {weeks.map((days, i) => (
        <Card key={i} title={`Week ${i + 1}`} action={<span className="small muted">{fmtShort(days[0])} – {fmtShort(days[days.length - 1])}</span>}>
          <ul className="list">
            {days.map((d) => {
              const acts = activitiesFor(data, d);
              const done = acts.filter((a) => statusOf(data, a, now) === 'completed').length;
              const isOpen = selected === d;
              return (
                <li key={d}>
                  <button type="button" className="list-btn" aria-expanded={isOpen} onClick={() => setSelected(isOpen ? null : d)}>
                    <div className="spread">
                      <span>
                        <strong>{fmtWeekdayShort(d)} {fmtShort(d)}</strong>
                        {d === now && <span className="tag" style={{ marginLeft: 6 }}>TODAY</span>}
                      </span>
                      <span className="small nowrap" aria-label={`${done} of ${acts.length} done`}>
                        {acts.map((a) => {
                          const st = statusOf(data, a, now);
                          return <span key={a.id} className={st === 'completed' ? 'delta-good' : st === 'missed' ? 'delta-bad' : 'muted'} style={{ marginLeft: 3 }}>{MARK[st]}</span>;
                        })}
                        <span className="muted" style={{ marginLeft: 8 }}>{fmtNum(walkKm(data, d), 1)} km</span>
                      </span>
                    </div>
                    <div className="small muted">{acts.map((a) => a.label).join(' · ')}</div>
                  </button>
                  {isOpen && <div style={{ marginTop: 8 }}><DayChecklist date={d} /></div>}
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </>
  );
}
