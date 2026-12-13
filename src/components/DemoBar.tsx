import { useStore } from '../store';
import { useGoTab } from '../sheets';
import { fmtLong } from '../lib/dates';
import { inDemo } from '../lib/demo';

/** Shown on every tab in demo mode. The arrows move the app's "today". */
export function DemoBar() {
  const { now, demoOffset, setDemoOffset } = useStore();
  const goTab = useGoTab();
  if (!inDemo()) return null;
  const rel = demoOffset === 0 ? 'real today' : `${demoOffset > 0 ? '+' : ''}${demoOffset} ${Math.abs(demoOffset) === 1 ? 'day' : 'days'}`;
  return (
    <div className="banner banner-warn" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 4 }}>
      <div className="spread">
        <span className="small"><strong>Demo data.</strong> Nothing you log now is kept.</span>
        <button type="button" className="btn-ghost btn-sm nowrap" onClick={() => goTab('settings')}>Exit demo</button>
      </div>
      <div className="spread">
        <button type="button" className="btn-soft btn-sm" aria-label="Previous day" onClick={() => setDemoOffset(demoOffset - 1)}>‹</button>
        <div className="center grow">
          <div><strong>{fmtLong(now)}</strong></div>
          <div className="tiny muted">{rel}</div>
        </div>
        <button type="button" className="btn-soft btn-sm" aria-label="Next day" onClick={() => setDemoOffset(demoOffset + 1)}>›</button>
      </div>
      {demoOffset !== 0 && (
        <button type="button" className="btn-ghost btn-sm" onClick={() => setDemoOffset(0)}>Back to real today</button>
      )}
    </div>
  );
}
