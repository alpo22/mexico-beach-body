import { useState } from 'react';
import { useStore } from '../store';
import { uid } from '../lib/storage';
import { BODY_LABELS, CM_PER_IN, KG_PER_LB, latestValue, WAIST_INSTRUCTIONS } from '../lib/measurements';
import type { BodyField, BodyValues, ISODate } from '../types';
import { OPTIONAL_BODY_FIELDS } from '../types';
import { NumberInput, Segmented, Sheet } from './ui';

type WUnit = 'lb' | 'kg';
type LUnit = 'in' | 'cm';

/** Body-measurement inputs with a unit toggle. Values are always stored in lb and inches. */
export function BodyFields({ values, onChange, showOptional = false }: { values: BodyValues; onChange: (v: BodyValues) => void; showOptional?: boolean }) {
  const [wu, setWu] = useState<WUnit>('lb');
  const [lu, setLu] = useState<LUnit>('in');
  const { data } = useStore();

  const shown = (f: BodyField): number | null => {
    const v = values[f];
    if (v == null) return null;
    if (f === 'weight') return wu === 'kg' ? Math.round(v * KG_PER_LB * 10) / 10 : v;
    return lu === 'cm' ? Math.round(v * CM_PER_IN * 10) / 10 : v;
  };
  const set = (f: BodyField, v: number | null) => {
    const next = { ...values };
    if (v == null || v <= 0) delete next[f];
    else next[f] = f === 'weight' ? (wu === 'kg' ? v / KG_PER_LB : v) : lu === 'cm' ? v / CM_PER_IN : v;
    onChange(next);
  };
  const ph = (f: BodyField) => {
    const last = latestValue(data, f);
    if (!last) return undefined;
    const v = f === 'weight' ? (wu === 'kg' ? last.value * KG_PER_LB : last.value) : lu === 'cm' ? last.value * CM_PER_IN : last.value;
    return `Last: ${Math.round(v * 10) / 10}`;
  };
  const field = (f: BodyField) => (
    <NumberInput key={f} label={BODY_LABELS[f]} suffix={f === 'weight' ? wu : lu} value={shown(f)} placeholder={ph(f)} onChange={(v) => set(f, v)} step={0.1} />
  );

  return (
    <div className="stack">
      <div className="grid-2">
        <Segmented label="Weight unit" value={wu} onChange={setWu} options={[{ value: 'lb', label: 'lb' }, { value: 'kg', label: 'kg' }]} />
        <Segmented label="Length unit" value={lu} onChange={setLu} options={[{ value: 'in', label: 'in' }, { value: 'cm', label: 'cm' }]} />
      </div>
      <div className="grid-2">
        {field('weight')}
        {field('waist')}
      </div>
      <p className="small muted">📏 <strong>Waist:</strong> {WAIST_INSTRUCTIONS}</p>
      <details open={showOptional || OPTIONAL_BODY_FIELDS.some((f) => values[f] != null)}>
        <summary>Optional measurements</summary>
        <div className="grid-2">{OPTIONAL_BODY_FIELDS.map(field)}</div>
      </details>
    </div>
  );
}

export function MeasurementSheet({ date, id, onClose }: { date: ISODate; id?: string; onClose: () => void }) {
  const { data, update } = useStore();
  // One record per day: open the record of that day when there is one.
  const existing = id ? data.measurements.find((m) => m.id === id) : data.measurements.find((m) => m.date === date);
  const [day, setDay] = useState<ISODate>(existing?.date ?? date);
  const [values, setValues] = useState<BodyValues>(existing?.values ?? {});
  const empty = Object.keys(values).length === 0;

  const save = () => {
    update((d) => {
      const target = existing ? d.measurements.find((m) => m.id === existing.id) : d.measurements.find((m) => m.date === day);
      if (target) {
        target.date = day;
        target.values = values;
      } else {
        d.measurements.push({ id: uid(), date: day, values });
      }
    });
    onClose();
  };
  const remove = () => {
    if (!existing || !window.confirm('Delete this measurement?')) return;
    update((d) => {
      d.measurements = d.measurements.filter((m) => m.id !== existing.id);
    });
    onClose();
  };

  return (
    <Sheet
      title={existing ? 'Edit measurement' : 'Record measurement'}
      onClose={onClose}
      footer={
        <>
          {existing && <button type="button" className="btn-danger" onClick={remove}>Delete</button>}
          <button type="button" className="btn" disabled={empty} onClick={save}>Save</button>
        </>
      }
    >
      <label className="field">
        <span>Date</span>
        <input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
      </label>
      <BodyFields values={values} onChange={setValues} />
    </Sheet>
  );
}
