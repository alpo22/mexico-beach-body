import { useState } from 'react';
import { useStore } from '../store';
import { uid } from '../lib/storage';
import { fmtShort } from '../lib/dates';
import type { ISODate } from '../types';
import { NumberInput, Sheet } from './ui';

const QUICK = [1, 1.5, 2, 2.5, 3, 4, 5];

export function WalkSheet({ date, slot, walkId, onClose }: { date: ISODate; slot?: string; walkId?: string; onClose: () => void }) {
  const { data, update } = useStore();
  const existing = walkId ? data.walks.find((w) => w.id === walkId) : undefined;
  const [km, setKm] = useState<number | null>(existing?.km ?? null);
  const [day, setDay] = useState<ISODate>(existing?.date ?? date);

  const save = () => {
    if (km == null || km <= 0) return;
    update((d) => {
      if (existing) {
        const w = d.walks.find((x) => x.id === existing.id);
        if (w) {
          w.km = km;
          if (w.date !== day) {
            w.date = day;
            delete w.slot; // a moved walk no longer completes the old day's slot
          }
        }
      } else {
        d.walks.push({ id: uid(), date: day, km, ...(slot ? { slot } : {}) });
      }
    });
    onClose();
  };

  const remove = () => {
    update((d) => {
      d.walks = d.walks.filter((w) => w.id !== existing?.id);
    });
    onClose();
  };

  return (
    <Sheet
      title={existing ? `Edit walk · ${fmtShort(existing.date)}` : 'Add a walk'}
      onClose={onClose}
      footer={
        <>
          {existing && <button type="button" className="btn-danger" onClick={remove}>Delete</button>}
          <button type="button" className="btn" disabled={km == null || km <= 0} onClick={save}>Save</button>
        </>
      }
    >
      <NumberInput label="Distance" suffix="km" value={km} onChange={setKm} step={0.1} autoFocus />
      <div className="chips">
        {QUICK.map((q) => (
          <button key={q} type="button" className={`chip ${km === q ? 'on' : ''}`} onClick={() => setKm(q)}>{q} km</button>
        ))}
      </div>
      <label className="field">
        <span>Date</span>
        <input type="date" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
      </label>
    </Sheet>
  );
}
