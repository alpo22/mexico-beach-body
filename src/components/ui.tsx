import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import type { Light, Rating } from '../lib/nutrition';
import { ISSUE_ICONS, LEVEL_LABEL } from '../lib/nutrition';
import type { ActivityStatus } from '../types';
import { useDarkMode } from '../store';

export function Card({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <header className="card-head">
          {title && <h2>{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function LightDot({ level }: { level: Light }) {
  return <span className={`dot dot-${level}`} aria-hidden="true" />;
}

/** Traffic-light badge: dot + level word + every reason with its icon. */
export function RatingBadge({ rating, compact = false }: { rating: Rating; compact?: boolean }) {
  const reasons = compact ? rating.reasons.slice(0, 2) : rating.reasons;
  const more = rating.reasons.length - reasons.length;
  return (
    <span className={`rating rating-${rating.level}`} aria-label={`${LEVEL_LABEL[rating.level]}: ${rating.reasons.map((r) => r.text).join(', ')}`}>
      <LightDot level={rating.level} />
      <span className="rating-reasons">
        {reasons.map((r, i) => (
          <span key={i} className={`reason reason-${r.level}`}>
            {r.issue !== 'ok' && r.issue !== 'empty' && <span aria-hidden="true">{ISSUE_ICONS[r.issue]} </span>}
            {r.text}
            {!compact && r.detail && <span className="reason-detail"> · {r.detail}</span>}
          </span>
        ))}
        {more > 0 && <span className="reason">+{more}</span>}
      </span>
    </span>
  );
}

export function ProgressBar({ value, max, level, label, marker }: { value: number; max: number; level?: Light; label?: string; marker?: number }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const markPct = marker != null && max > 0 ? Math.min(100, (marker / max) * 100) : null;
  return (
    <div className="bar" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={Math.round(max)} aria-label={label}>
      <div className={`bar-fill ${level ? `bar-${level}` : ''}`} style={{ width: `${pct}%` }} />
      {markPct != null && markPct > 0 && <div className="bar-marker" style={{ left: `calc(${markPct}% - 1px)` }} aria-hidden="true" />}
    </div>
  );
}

export function Sheet({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="sheet-body">{children}</div>
        {footer && <footer className="sheet-foot">{footer}</footer>}
      </div>
    </div>
  );
}

/**
 * Number input that lets you clear and retype freely.
 * Calls onChange with null for an empty field.
 */
export function NumberInput({
  value, onChange, step = 'any', min = 0, placeholder, label, suffix, className = '', autoFocus,
}: {
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  step?: number | 'any';
  min?: number;
  placeholder?: string;
  label?: string;
  suffix?: string;
  className?: string;
  autoFocus?: boolean;
}) {
  const [text, setText] = useState(value == null ? '' : String(round(value)));
  const focused = useRef(false);
  useEffect(() => {
    // While you type, keep your text. Outside changes show after you leave the field.
    if (focused.current) return;
    const parsed = text === '' ? null : Number(text);
    if (parsed !== value && !(value != null && parsed != null && Math.abs(parsed - value) < 1e-9)) {
      setText(value == null ? '' : String(round(value)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const id = useId();
  return (
    <label className={`num ${className}`} htmlFor={id}>
      {label && <span className="num-label">{label}</span>}
      <span className="num-row">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          value={text}
          placeholder={placeholder}
          autoFocus={autoFocus}
          aria-label={label}
          onFocus={(e) => {
            focused.current = true;
            e.currentTarget.select();
          }}
          onBlur={() => {
            focused.current = false;
            setText(value == null ? '' : String(round(value)));
          }}
          onChange={(e) => {
            setText(e.target.value);
            const v = e.target.value === '' ? null : Number(e.target.value);
            if (v === null || Number.isFinite(v)) onChange(v);
          }}
        />
        {suffix && <span className="num-suffix">{suffix}</span>}
      </span>
    </label>
  );
}

const round = (v: number) => Math.round(v * 1000) / 1000;

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const STATUS_TEXT: Record<ActivityStatus, string> = { pending: 'Pending', completed: 'Done', missed: 'Missed' };

export function StatusSelect({ status, onChange, label }: { status: ActivityStatus; onChange: (s: ActivityStatus | 'auto') => void; label: string }) {
  return (
    <select className={`status status-${status}`} value={status} aria-label={`Status of ${label}`} onChange={(e) => onChange(e.target.value as ActivityStatus | 'auto')}>
      <option value="pending">{STATUS_TEXT.pending}</option>
      <option value="completed">{STATUS_TEXT.completed}</option>
      <option value="missed">{STATUS_TEXT.missed}</option>
      <option value="auto">Auto</option>
    </select>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub != null && <div className="stat-sub">{sub}</div>}
    </div>
  );
}

export function Delta({ value, unit, goodWhenNegative = true }: { value: number | null; unit: string; goodWhenNegative?: boolean }) {
  if (value == null) return <span className="muted">—</span>;
  const r = Math.round(value * 10) / 10;
  if (r === 0) return <span className="muted">±0 {unit}</span>;
  const good = goodWhenNegative ? r < 0 : r > 0;
  return <span className={good ? 'delta-good' : 'delta-bad'}>{r > 0 ? '▲ +' : '▼ '}{r} {unit}</span>;
}

/** Chart colours chosen per colour scheme (SVG attributes cannot read CSS variables reliably). */
export function useChartColors() {
  const dark = useDarkMode();
  return dark
    ? { series: '#338ced', target: '#9c9c9c', grid: '#2c2c2c', axis: '#9c9c9c', text: '#efefef', surface: '#191919', good: '#0aac23', warn: '#fbb315', bad: '#dc3c3d', pending: '#5a5a5a' }
    : { series: '#257de0', target: '#8a8a8a', grid: '#e8e8e8', axis: '#666666', text: '#191919', surface: '#ffffff', good: '#0aac23', warn: '#fbb315', bad: '#dc3c3d', pending: '#cfcfcf' };
}

/** A card that is closed until you tap its title. */
export function Fold({ id, title, open = false, children }: { id: string; title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="card fold" id={id} open={open}>
      <summary><h2>{title}</h2></summary>
      <div style={{ marginTop: 10 }}>{children}</div>
    </details>
  );
}
