import { useState } from 'react';
import { useStore } from '../store';
import { requestSettingsSection, useGoTab, useOpenSheet } from '../sheets';
import { uid } from '../lib/storage';
import {
  CATEGORY_LABELS, componentNutrients, fmtAmount, fmtNum, fmtNutrient, hasEstimates, llmPrompt, mealNutrients,
  NUTRIENT_LABELS, NUTRIENT_UNITS, parseNutritionText, rateMealEntry, zeroNutrients,
} from '../lib/nutrition';
import type { FoodComponent, ISODate, MealCategory, MealPreset } from '../types';
import { MEAL_CATEGORIES, NUTRIENT_KEYS } from '../types';
import { NumberInput, RatingBadge, Sheet } from './ui';

export interface MealDraft {
  name: string;
  category: MealCategory;
  components: FoodComponent[];
  servings: number;
  treat: boolean;
}

const SERVING_CHIPS = [0.5, 1, 1.5, 2];
const AMOUNT_CHIPS = [0.25, 1 / 3, 0.5, 2 / 3, 0.75, 1, 1.5, 2];

const blankComponent = (name = 'Meal'): FoodComponent => ({
  id: uid(), name, baseAmount: 1, amount: 1, unit: 'serving', nutrients: zeroNutrients(), estimated: true,
});

function NutrientGrid({ c, onChange }: { c: FoodComponent; onChange: (c: FoodComponent) => void }) {
  return (
    <div className="grid-2">
      {NUTRIENT_KEYS.map((k) => (
        <NumberInput
          key={k}
          label={`${NUTRIENT_LABELS[k]} (${NUTRIENT_UNITS[k]})`}
          value={c.nutrients[k]}
          onChange={(v) => onChange({ ...c, nutrients: { ...c.nutrients, [k]: v ?? 0 } })}
        />
      ))}
    </div>
  );
}

function IngredientEditor({ c, onChange, onRemove, single }: { c: FoodComponent; onChange: (c: FoodComponent) => void; onRemove: () => void; single: boolean }) {
  const total = componentNutrients(c);
  const quickOpen = single && c.nutrients.calories === 0;
  return (
    <div className="ingredient">
      <div className="spread">
        <strong className="grow">
          {c.name} {c.estimated && <span className="tag" title="Estimated values">EST.</span>}
        </strong>
        <span className="small muted nowrap">{fmtNum(total.calories)} kcal · {fmtNum(total.protein)} g P</span>
      </div>
      {c.note && <div className="tiny muted">ⓘ {c.note}</div>}
      <div className="row" style={{ marginTop: 6 }}>
        <NumberInput className="grow" label="Amount" value={c.amount} step={0.25} suffix={c.unit} onChange={(v) => onChange({ ...c, amount: v ?? 0 })} />
      </div>
      <div className="chips" style={{ marginTop: 6 }}>
        {AMOUNT_CHIPS.map((a) => (
          <button key={a} type="button" className={`chip ${Math.abs(c.amount - a) < 0.005 ? 'on' : ''}`} onClick={() => onChange({ ...c, amount: a })}>
            {fmtAmount(a)}
          </button>
        ))}
      </div>
      <details open={quickOpen}>
        <summary className="small">Nutrition per {fmtAmount(c.baseAmount)} {c.unit}</summary>
        <div className="stack">
          <label className="field">
            <span>Ingredient name</span>
            <input type="text" value={c.name} onChange={(e) => onChange({ ...c, name: e.target.value })} />
          </label>
          <div className="grid-2">
            <NumberInput label="Values are for" value={c.baseAmount} onChange={(v) => onChange({ ...c, baseAmount: v && v > 0 ? v : 1 })} />
            <label className="field">
              <span>Unit</span>
              <input type="text" value={c.unit} onChange={(e) => onChange({ ...c, unit: e.target.value })} />
            </label>
          </div>
          <NutrientGrid c={c} onChange={onChange} />
          <label className="check small">
            <input type="checkbox" checked={c.estimated} onChange={(e) => onChange({ ...c, estimated: e.target.checked })} />
            These values are estimates
          </label>
          {!single && <button type="button" className="btn-danger btn-sm" onClick={onRemove}>Remove ingredient</button>}
        </div>
      </details>
    </div>
  );
}

function LlmHelper({ draft, setDraft }: { draft: MealDraft; setDraft: (d: MealDraft) => void }) {
  const [desc, setDesc] = useState('');
  const [reply, setReply] = useState('');
  const [msg, setMsg] = useState('');
  const copy = async () => {
    const text = llmPrompt(desc || draft.name);
    try {
      await navigator.clipboard.writeText(text);
      setMsg('Prompt copied. Paste it into ChatGPT, then paste the reply below.');
    } catch {
      setMsg('Could not copy. Select the text below and copy it yourself.');
      setReply(text);
    }
  };
  const apply = () => {
    const parsed = parseNutritionText(reply);
    const found = Object.keys(parsed).length;
    if (found === 0) return setMsg('No values found. The reply needs lines like "Calories: 520".');
    const nutrients = { ...zeroNutrients(), ...parsed };
    const comps = draft.components.length <= 1
      ? [{ ...(draft.components[0] ?? blankComponent(draft.name || 'Meal')), baseAmount: 1, amount: 1, unit: 'serving', nutrients, estimated: true }]
      : [...draft.components, { ...blankComponent('ChatGPT estimate'), nutrients }];
    setDraft({ ...draft, components: comps });
    setMsg(`Filled ${found} of 7 values. Check them below.`);
    setReply('');
  };
  return (
    <details>
      <summary>🤖 Get values from ChatGPT</summary>
      <div className="stack">
        <label className="field">
          <span>1. Describe what you ate</span>
          <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="e.g. 6 oz grilled chicken, 1 cup rice, salad with 1 tbsp ranch" />
        </label>
        <button type="button" className="btn-soft btn-block" onClick={copy}>2. Copy prompt for ChatGPT</button>
        <label className="field">
          <span>3. Paste the reply</span>
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} placeholder={'Calories: 520\nProtein (g): 42\n…'} />
        </label>
        <button type="button" className="btn btn-block" disabled={!reply.trim()} onClick={apply}>4. Fill in values</button>
        {msg && <p className="small" role="status">{msg}</p>}
      </div>
    </details>
  );
}

/** A custom meal is one plain "serving" with typed-in values. */
const isSimple = (d: MealDraft) =>
  d.components.length === 1 && d.components[0].unit === 'serving' && d.components[0].baseAmount === 1 && d.components[0].amount === 1 && d.servings === 1;

/** Custom meal form: the name and the seven values. Nothing else. */
function SimpleMealForm({ draft, setDraft }: { draft: MealDraft; setDraft: (d: MealDraft) => void }) {
  const { data } = useStore();
  const c = draft.components[0];
  return (
    <>
      <label className="field">
        <span>Name</span>
        <input type="text" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value, components: [{ ...c, name: e.target.value || 'Meal' }] })} placeholder="e.g. Chicken stir-fry" />
      </label>
      <NutrientGrid c={c} onChange={(nc) => setDraft({ ...draft, components: [nc] })} />
      <div aria-live="polite">
        {Object.values(c.nutrients).some((v) => v > 0) && <RatingBadge rating={rateMealEntry(draft, data.settings)} />}
      </div>
    </>
  );
}

/** Shared editor for meal entries and presets. The rating updates on every change. */
function MealEditor({ draft, setDraft, showLlm }: { draft: MealDraft; setDraft: (d: MealDraft) => void; showLlm: boolean }) {
  const { data } = useStore();
  const totals = mealNutrients(draft);
  const rating = rateMealEntry(draft, data.settings);
  const setComp = (i: number, c: FoodComponent) => setDraft({ ...draft, components: draft.components.map((x, j) => (j === i ? c : x)) });
  return (
    <>
      <label className="field">
        <span>Name</span>
        <input type="text" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="e.g. Chicken stir-fry" />
      </label>
      <label className="field">
        <span>Meal</span>
        <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as MealCategory })}>
          {MEAL_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
        </select>
      </label>

      <div className="card" aria-live="polite">
        <RatingBadge rating={rating} />
        <div className="small" style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', columnGap: 12 }}>
          {NUTRIENT_KEYS.map((k) => (
            <span key={k} className="nowrap">
              <span className="muted">{NUTRIENT_LABELS[k]}</span> {fmtNutrient(k, totals[k])}
            </span>
          ))}
        </div>
        <div className="tiny muted" style={{ marginTop: 4 }}>
          Rated against {CATEGORY_LABELS[draft.category].toLowerCase()} targets.{hasEstimates(draft) ? ' Includes estimated values.' : ''}
        </div>
      </div>

      <div>
        <div className="num-label">Servings</div>
        <div className="row">
          <div className="chips grow">
            {SERVING_CHIPS.map((s) => (
              <button key={s} type="button" className={`chip ${draft.servings === s ? 'on' : ''}`} onClick={() => setDraft({ ...draft, servings: s })}>
                ×{fmtAmount(s)}
              </button>
            ))}
          </div>
          <NumberInput className="sr-label" label="Servings" value={draft.servings} step={0.25} onChange={(v) => setDraft({ ...draft, servings: v && v > 0 ? v : 1 })} />
        </div>
      </div>

      {showLlm && <LlmHelper draft={draft} setDraft={setDraft} />}

      <h3>Ingredients</h3>
      {draft.components.map((c, i) => (
        <IngredientEditor
          key={c.id}
          c={c}
          single={draft.components.length === 1}
          onChange={(nc) => setComp(i, nc)}
          onRemove={() => setDraft({ ...draft, components: draft.components.filter((_, j) => j !== i) })}
        />
      ))}
      <button type="button" className="btn-soft btn-block" onClick={() => setDraft({ ...draft, components: [...draft.components, blankComponent('New ingredient')] })}>
        + Add ingredient
      </button>
      <label className="check">
        <input type="checkbox" checked={draft.treat} onChange={(e) => setDraft({ ...draft, treat: e.target.checked })} />
        <span>🍩 Treat (donut, cookie, pie, candy). Always rated red.</span>
      </label>
    </>
  );
}

const fromPreset = (p: MealPreset): MealDraft => ({
  name: p.name,
  category: p.category,
  components: structuredClone(p.components).map((c) => ({ ...c, id: uid() })),
  servings: 1,
  treat: p.treat,
});

/** A preset stores amounts for one serving: fold the servings into each amount. */
const scaled = (d: MealDraft): FoodComponent[] => d.components.map((c) => ({ ...c, id: uid(), amount: c.amount * d.servings }));

const valid = (d: MealDraft) => d.name.trim() !== '' && d.components.length > 0;

export function AddMealSheet({ date, category, onClose }: { date: ISODate; category: MealCategory; onClose: () => void }) {
  const { data, update } = useStore();
  const open = useOpenSheet();
  const goTab = useGoTab();
  const [cat, setCat] = useState<MealCategory>(category);
  const mine = data.presets.filter((p) => p.category === cat);
  const others = data.presets.filter((p) => p.category !== cat);

  const quickAdd = (p: MealPreset) => {
    const d = fromPreset(p);
    update((s) => {
      s.meals.push({ id: uid(), date, ...d, category: cat, presetId: p.id });
    });
    onClose();
  };

  const row = (p: MealPreset) => {
    const r = rateMealEntry({ ...p, category: cat }, data.settings);
    const t = mealNutrients(p);
    return (
      <li key={p.id} className="row">
        <button type="button" className="list-btn grow" onClick={() => quickAdd(p)}>
          <div><strong>{p.name}</strong> {hasEstimates(p) && <span className="tag">EST.</span>}</div>
          <div className="small muted">{fmtNum(t.calories)} kcal · {fmtNum(t.protein)} g protein · {fmtNum(t.sodium)} mg sodium</div>
          <RatingBadge rating={r} compact />
        </button>
        <button type="button" className="btn-soft btn-sm" onClick={() => open({ type: 'mealCustom', date, category: cat, presetId: p.id })}>Adjust</button>
      </li>
    );
  };

  return (
    <Sheet title="Add a meal" onClose={onClose}>
      <select aria-label="Meal" value={cat} onChange={(e) => setCat(e.target.value as MealCategory)}>
        {MEAL_CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
      </select>
      <button type="button" className="btn btn-block" onClick={() => open({ type: 'mealCustom', date, category: cat })}>
        ✏️ Custom meal / ChatGPT values
      </button>
      <p className="small muted">Tap a meal to add it now. Tap Adjust to change amounts first.</p>
      {mine.length > 0 ? <ul className="list">{mine.map(row)}</ul> : <p className="muted small">No saved {CATEGORY_LABELS[cat].toLowerCase()} meals yet.</p>}
      {others.length > 0 && (
        <details>
          <summary>Other saved meals ({others.length})</summary>
          <ul className="list">{others.map(row)}</ul>
        </details>
      )}
      <button type="button" className="btn-ghost btn-sm" style={{ paddingLeft: 0 }} onClick={() => { requestSettingsSection('saved-meals'); onClose(); goTab('settings'); }}>
        ✏️ Manage saved meals
      </button>
    </Sheet>
  );
}

export function CustomMealSheet({ date, category, presetId, onClose }: { date: ISODate; category: MealCategory; presetId?: string; onClose: () => void }) {
  const { data, update } = useStore();
  const preset = presetId ? data.presets.find((p) => p.id === presetId) : undefined;
  const [draft, setDraft] = useState<MealDraft>(() =>
    preset ? { ...fromPreset(preset), category } : { name: '', category, components: [blankComponent('Meal')], servings: 1, treat: false },
  );
  const [savePreset, setSavePreset] = useState(false);

  const save = () => {
    update((d) => {
      const presetIdNew = savePreset ? uid() : undefined;
      if (savePreset) {
        d.presets.push({ id: presetIdNew!, name: draft.name.trim(), category: draft.category, components: scaled(draft), treat: draft.treat });
      }
      d.meals.push({ id: uid(), date, ...draft, name: draft.name.trim(), presetId: presetIdNew ?? preset?.id });
    });
    onClose();
  };

  return (
    <Sheet
      title={preset ? `Add ${preset.name}` : 'Custom meal'}
      onClose={onClose}
      footer={<button type="button" className="btn" disabled={!valid(draft)} onClick={save}>Add to {CATEGORY_LABELS[draft.category].toLowerCase()}</button>}
    >
      {preset ? <MealEditor draft={draft} setDraft={setDraft} showLlm={false} /> : <SimpleMealForm draft={draft} setDraft={setDraft} />}
      <label className="check">
        <input type="checkbox" checked={savePreset} onChange={(e) => setSavePreset(e.target.checked)} />
        <span>Also save as a reusable meal{preset ? ' (new copy)' : ''}</span>
      </label>
    </Sheet>
  );
}

export function EditMealSheet({ mealId, onClose }: { mealId: string; onClose: () => void }) {
  const { data, update } = useStore();
  const meal = data.meals.find((m) => m.id === mealId);
  const [draft, setDraft] = useState<MealDraft | null>(() =>
    meal ? { name: meal.name, category: meal.category, components: structuredClone(meal.components), servings: meal.servings, treat: meal.treat } : null,
  );
  const [msg, setMsg] = useState('');
  if (!meal || !draft) {
    return <Sheet title="Meal" onClose={onClose}><p>This meal was deleted.</p></Sheet>;
  }
  const save = () => {
    update((d) => {
      const m = d.meals.find((x) => x.id === mealId);
      if (m) Object.assign(m, { ...draft, name: draft.name.trim() });
    });
    onClose();
  };
  const remove = () => {
    if (!window.confirm(`Delete ${meal.name}?`)) return;
    update((d) => {
      d.meals = d.meals.filter((x) => x.id !== mealId);
    });
    onClose();
  };
  const asPreset = () => {
    update((d) => {
      d.presets.push({ id: uid(), name: draft.name.trim(), category: draft.category, components: scaled(draft), treat: draft.treat });
    });
    setMsg('Saved as a reusable meal.');
  };
  return (
    <Sheet
      title="Edit meal"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn-danger" onClick={remove}>Delete</button>
          <button type="button" className="btn" disabled={!valid(draft)} onClick={save}>Save</button>
        </>
      }
    >
      {!meal.presetId && isSimple(draft) ? <SimpleMealForm draft={draft} setDraft={setDraft} /> : <MealEditor draft={draft} setDraft={setDraft} showLlm />}
      <button type="button" className="btn-soft btn-block" disabled={!valid(draft)} onClick={asPreset}>Save as reusable meal</button>
      {msg && <p className="small" role="status">✓ {msg}</p>}
    </Sheet>
  );
}

export function PresetSheet({ presetId, onClose }: { presetId: string | null; onClose: () => void }) {
  const { data, update } = useStore();
  const preset = presetId ? data.presets.find((p) => p.id === presetId) : undefined;
  const [draft, setDraft] = useState<MealDraft>(() =>
    preset
      ? { name: preset.name, category: preset.category, components: structuredClone(preset.components), servings: 1, treat: preset.treat }
      : { name: '', category: 'dinner', components: [blankComponent('Meal')], servings: 1, treat: false },
  );
  const save = () => {
    const components = scaled(draft);
    update((d) => {
      const p = preset && d.presets.find((x) => x.id === preset.id);
      const body = { name: draft.name.trim(), category: draft.category, components, treat: draft.treat };
      if (p) Object.assign(p, body);
      else d.presets.push({ id: uid(), ...body });
    });
    onClose();
  };
  const remove = () => {
    if (!preset || !window.confirm(`Delete the saved meal "${preset.name}"? Meals already logged stay.`)) return;
    update((d) => {
      d.presets = d.presets.filter((p) => p.id !== preset.id);
    });
    onClose();
  };
  return (
    <Sheet
      title={preset ? 'Edit saved meal' : 'New saved meal'}
      onClose={onClose}
      footer={
        <>
          {preset && <button type="button" className="btn-danger" onClick={remove}>Delete</button>}
          <button type="button" className="btn" disabled={!valid(draft)} onClick={save}>Save</button>
        </>
      }
    >
      <MealEditor draft={draft} setDraft={setDraft} showLlm />
      <p className="tiny muted">Changes apply to future meals. Meals already logged keep their values.</p>
    </Sheet>
  );
}
