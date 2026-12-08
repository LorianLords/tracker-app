import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ScaleDef } from '../config';
import { useBackButton } from '../hooks';
import { STATUS_TEXT, type WindowStatus } from '../lib/day';
import { formatDuration } from '../lib/time';

export function Block({
  title,
  progress,
  progressText,
  defaultOpen,
  children,
}: {
  title: string;
  progress?: [number, number];
  progressText?: string;
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const done = progress ? progress[0] === progress[1] : false;
  return (
    <section className={`block${open ? ' open' : ''}`}>
      <button type="button" className="block-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="block-title">{title}</span>
        <span className={`block-progress${done ? ' done' : ''}`}>
          {progressText ?? (progress ? `${progress[0]}/${progress[1]}` : '')}
        </span>
        <span className="chev" aria-hidden>
          {open ? '▴' : '▾'}
        </span>
      </button>
      {open && <div className="block-body">{children}</div>}
    </section>
  );
}

export function CheckRow({
  label,
  hint,
  value,
  warn,
  onToggle,
}: {
  label: string;
  hint?: string;
  value: boolean | null;
  warn?: boolean;
  onToggle: () => void;
}) {
  const state = value === true ? ' on' : value === false ? ' off' : warn ? ' warn' : '';
  return (
    <button type="button" className={`check${state}`} onClick={onToggle} aria-pressed={value === true}>
      <span className="box" aria-hidden>
        {value === true ? '✓' : value === false ? '✕' : ''}
      </span>
      <span className="check-label">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      {warn && value !== true && <span className="warn-text">ещё не принят</span>}
    </button>
  );
}

export function Scale({ def, value, onChange }: { def: ScaleDef; value?: number; onChange: (v?: number) => void }) {
  const values = def.labels.map((_, i) => def.min + i);
  return (
    <div className="scale">
      <div className="scale-head">
        <span className="scale-title">{def.title}</span>
        <span className="scale-value">{value != null ? def.labels[value - def.min] : 'не отмечено'}</span>
      </div>
      <div className="seg" role="radiogroup" aria-label={def.title}>
        {values.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            className={value === v ? 'sel' : ''}
            onClick={() => onChange(value === v ? undefined : v)}
          >
            {v}
          </button>
        ))}
      </div>
      <div className="scale-ends">
        <span>
          {def.min} — {def.labels[0]}
        </span>
        <span>
          {def.min + def.labels.length - 1} — {def.labels[def.labels.length - 1]}
        </span>
      </div>
    </div>
  );
}

export function Chips<K extends string>({
  options,
  value,
  onChange,
  single,
}: {
  options: readonly { key: K; label: string }[];
  value: readonly K[];
  onChange: (v: K[]) => void;
  single?: boolean;
}) {
  return (
    <div className="chips">
      {options.map((o) => {
        const sel = value.includes(o.key);
        return (
          <button
            key={o.key}
            type="button"
            className={`chip${sel ? ' sel' : ''}`}
            aria-pressed={sel}
            onClick={() => {
              if (single) onChange(sel ? [] : [o.key]);
              else onChange(sel ? value.filter((v) => v !== o.key) : [...value, o.key]);
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Поле с черновиком: пишет в базу через 0,8 с после ввода, при уходе с поля
 * и при сворачивании приложения — чтобы не дёргать базу на каждую букву.
 */
function useDraft(external: string, commit: (v: string) => void, validate: (v: string) => boolean = () => true) {
  const [draft, setDraft] = useState(external);
  const focused = useRef(false);
  const pending = useRef<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const commitRef = useRef(commit);
  commitRef.current = commit;
  const validateRef = useRef(validate);
  validateRef.current = validate;
  const externalRef = useRef(external);
  externalRef.current = external;

  useEffect(() => {
    if (!focused.current) setDraft(external);
  }, [external]);

  const flush = () => {
    window.clearTimeout(timer.current);
    const v = pending.current;
    pending.current = null;
    if (v !== null && validateRef.current(v)) commitRef.current(v);
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushRef.current();
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      flushRef.current();
    };
  }, []);

  return {
    draft,
    onChange(v: string) {
      setDraft(v);
      pending.current = v;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => flushRef.current(), 800);
    },
    onFocus() {
      focused.current = true;
    },
    onBlur() {
      focused.current = false;
      const v = pending.current ?? draft;
      flushRef.current();
      if (!validateRef.current(v)) setDraft(externalRef.current);
    },
  };
}

export function TextInput({
  value,
  onCommit,
  placeholder,
  multiline,
}: {
  value?: string;
  onCommit: (v: string | undefined) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  const d = useDraft(value ?? '', (raw) => {
    const t = raw.trim();
    if (t !== (value ?? '')) onCommit(t || undefined);
  });
  const common = {
    value: d.draft,
    placeholder,
    onFocus: d.onFocus,
    onBlur: d.onBlur,
  };
  return multiline ? (
    <textarea rows={2} {...common} onChange={(e) => d.onChange(e.target.value)} />
  ) : (
    <input type="text" {...common} onChange={(e) => d.onChange(e.target.value)} />
  );
}

function parseNumber(raw: string, integer?: boolean): number | undefined {
  const s = raw.trim().replace(',', '.');
  if (!s) return undefined;
  const n = Number(s);
  if (!Number.isFinite(n)) return undefined;
  return integer ? Math.round(n) : Math.round(n * 10) / 10;
}

export function NumberInput({
  value,
  onCommit,
  placeholder,
  integer,
  min,
  max,
  className,
}: {
  value?: number;
  onCommit: (v: number | undefined) => void;
  placeholder?: string;
  integer?: boolean;
  min?: number;
  max?: number;
  className?: string;
}) {
  const external = value == null ? '' : String(value).replace('.', ',');
  const valid = (raw: string) => {
    if (!raw.trim()) return true;
    const n = parseNumber(raw, integer);
    return n !== undefined && (min == null || n >= min) && (max == null || n <= max);
  };
  const d = useDraft(
    external,
    (raw) => {
      const n = parseNumber(raw, integer);
      if (n !== value) onCommit(n);
    },
    valid,
  );
  return (
    <input
      type="text"
      inputMode={integer ? 'numeric' : 'decimal'}
      className={className}
      value={d.draft}
      placeholder={placeholder}
      onChange={(e) => d.onChange(e.target.value)}
      onFocus={d.onFocus}
      onBlur={d.onBlur}
    />
  );
}

export function TimeInput({ value, onChange }: { value?: string; onChange: (v: string | undefined) => void }) {
  return <input type="time" value={value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />;
}

export function Sheet({
  open,
  title,
  onClose,
  footer,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  useBackButton(open, onClose);
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('noscroll');
    return () => document.body.classList.remove('noscroll');
  }, [open]);
  if (!open) return null;
  return createPortal(
    <div className="sheet-backdrop">
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">
            ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Banner({
  tone,
  action,
  children,
}: {
  tone?: 'warn';
  action?: { label: string; onClick: () => void };
  children: ReactNode;
}) {
  return (
    <div className={`banner${tone ? ` ${tone}` : ''}`}>
      <div>{children}</div>
      {action && (
        <button type="button" className="btn small primary" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}

export function StatusDot({ status }: { status: WindowStatus }) {
  return <span className={`dot ${status}`} role="img" aria-label={STATUS_TEXT[status]} title={STATUS_TEXT[status]} />;
}

/** «в окне», «+20 мин», «−1 ч 5 мин» */
export function devLabel(dev: number): string {
  if (dev === 0) return 'в окне';
  return dev > 0 ? `+${formatDuration(dev)}` : `−${formatDuration(-dev)}`;
}
