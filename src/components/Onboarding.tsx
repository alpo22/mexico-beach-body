import { useState } from 'react';
import { useStore } from '../store';
import { uid } from '../lib/storage';
import type { BodyValues } from '../types';
import { Sheet } from './ui';
import { BodyFields } from './MeasurementSheet';

/** First-run setup: asks for the starting weight and measurements. */
export function Onboarding({ onClose }: { onClose: () => void }) {
  const { data, update, now } = useStore();
  const [values, setValues] = useState<BodyValues>(data.profile.start);
  const [start, setStart] = useState(data.profile.startDate);
  const [end, setEnd] = useState(data.profile.endDate);
  const ready = values.weight != null && values.waist != null;

  const finish = (save: boolean) => {
    update((d) => {
      d.onboarded = true;
      if (!save) return;
      d.profile.start = values;
      d.profile.startDate = start;
      d.profile.endDate = end;
      // The starting values are a real measurement taken today, so log them too.
      const existing = d.measurements.find((m) => m.date === now);
      if (existing) existing.values = { ...existing.values, ...values };
      else d.measurements.push({ id: uid(), date: now, values });
    });
    onClose();
  };

  return (
    <Sheet
      title="Welcome 🌴"
      onClose={() => finish(false)}
      footer={
        <>
          <button type="button" className="btn-soft" onClick={() => finish(false)}>Later</button>
          <button type="button" className="btn" disabled={!ready} onClick={() => finish(true)}>Start</button>
        </>
      }
    >
      <p>Enter your starting weight and waist. Other measurements are optional. You can change all of this later in Settings.</p>
      <BodyFields values={values} onChange={setValues} />
      <div className="grid-2">
        <label className="field"><span>Program start</span><input type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} /></label>
        <label className="field"><span>Vacation</span><input type="date" value={end} onChange={(e) => e.target.value && setEnd(e.target.value)} /></label>
      </div>
    </Sheet>
  );
}
