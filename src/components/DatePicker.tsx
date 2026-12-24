import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Field } from './Field';
import { Icon } from './Icon';
import './DatePicker.css';

/** 將 yyyy-mm-dd 轉為設計稿的 yyyy.mm.dd 顯示格式 */
export const formatDate = (iso?: string | null) => (iso ? iso.replaceAll('-', '.') : '');

/* ---------- 日期工具（以當地時間計算，避免時區位移） ---------- */
const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (s?: string | null) => {
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};
const todayIso = () => toIso(new Date());
const addMonths = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const MONTH_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];

/** 某月的 6×7 日期格（含前後月份） */
function monthCells(view: Date) {
  const first = new Date(view.getFullYear(), view.getMonth(), 1);
  const start = new Date(first);
  start.setDate(1 - first.getDay());
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return { iso: toIso(d), day: d.getDate(), other: d.getMonth() !== view.getMonth() };
  });
}

/* ---------- 浮層：固定在欄位下方，空間不足時往上 ---------- */
function usePopover(open: boolean, onClose: () => void) {
  const anchor = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean } | null>(null);
  useLayoutEffect(() => {
    if (!open) return setPos(null);
    const place = () => {
      const a = anchor.current?.getBoundingClientRect();
      const p = pop.current?.getBoundingClientRect();
      if (!a) return;
      const h = p?.height ?? 384;
      const w = p?.width ?? 304;
      const up = a.bottom + 4 + h > window.innerHeight - 8 && a.top - 4 - h > 8;
      setPos({ top: up ? a.top - 4 - h : a.bottom + 4, left: Math.max(8, Math.min(a.left, window.innerWidth - w - 8)), up });
    };
    place();
    const raf = requestAnimationFrame(place);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => !anchor.current?.contains(e.target as Node) && !pop.current?.contains(e.target as Node) && onClose();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && (e.stopPropagation(), onClose());
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key, true);
    };
  }, [open, onClose]);
  return { anchor, pop, pos };
}

/* ---------- 日曆面板 ---------- */
type Mode = 'date' | 'month' | 'year';

function MonthPanel({
  view,
  onView,
  nav,
  dayState,
  onPick,
  onHover,
}: {
  view: Date;
  onView: (d: Date) => void;
  nav: 'left' | 'right' | 'both';
  dayState: (iso: string, other: boolean) => string;
  onPick: (iso: string) => void;
  onHover?: (iso: string | null) => void;
}) {
  const [mode, setMode] = useState<Mode>('date');
  const y = view.getFullYear();
  const decade = Math.floor(y / 10) * 10;
  const step = (n: number) => onView(mode === 'date' ? addMonths(view, n) : new Date(y + (mode === 'year' ? n * 10 : n), view.getMonth(), 1));
  const showLeft = nav !== 'right';
  const showRight = nav !== 'left';
  return (
    <div className="ow-cal__month">
      <div className="ow-cal__switch">
        <span className="ow-cal__nav">
          {showLeft && (
            <>
              <button type="button" className="ow-cal__navbtn" aria-label={mode === 'year' ? '前十年' : '前一年'} onClick={() => step(mode === 'date' ? -12 : -1)}>
                <Icon name="keyboard_double_arrow_left" rounded size={18} />
              </button>
              {mode === 'date' && (
                <button type="button" className="ow-cal__navbtn" aria-label="上個月" onClick={() => step(-1)}>
                  <Icon name="keyboard_arrow_left" rounded size={18} />
                </button>
              )}
            </>
          )}
        </span>
        <span className="ow-cal__title">
          {mode === 'year' ? (
            <span className="ow-cal__titlebtn is-static">
              {decade} – {decade + 9}
            </span>
          ) : (
            <>
              <button type="button" className="ow-cal__titlebtn" onClick={() => setMode('year')}>
                {y}
              </button>
              {mode === 'date' && (
                <button type="button" className="ow-cal__titlebtn" onClick={() => setMode('month')}>
                  {MONTH_EN[view.getMonth()]}
                </button>
              )}
            </>
          )}
        </span>
        <span className="ow-cal__nav is-right">
          {showRight && (
            <>
              {mode === 'date' && (
                <button type="button" className="ow-cal__navbtn" aria-label="下個月" onClick={() => step(1)}>
                  <Icon name="keyboard_arrow_right" rounded size={18} />
                </button>
              )}
              <button type="button" className="ow-cal__navbtn" aria-label={mode === 'year' ? '後十年' : '後一年'} onClick={() => step(mode === 'date' ? 12 : 1)}>
                <Icon name="keyboard_double_arrow_right" rounded size={18} />
              </button>
            </>
          )}
        </span>
      </div>

      {mode === 'date' && (
        <div className="ow-cal__grid" onMouseLeave={() => onHover?.(null)}>
          {WEEK.map((w) => (
            <span key={w} className="ow-cal__week">
              {w}
            </span>
          ))}
          {monthCells(view).map((c) => (
            <button
              key={c.iso}
              type="button"
              className={`ow-cal__day ${dayState(c.iso, c.other)}`}
              aria-label={c.iso}
              onClick={() => onPick(c.iso)}
              onMouseEnter={() => onHover?.(c.iso)}
            >
              <span>{c.day}</span>
            </button>
          ))}
        </div>
      )}
      {mode === 'month' && (
        <div className="ow-cal__cells">
          {MONTH_EN.map((m, i) => (
            <button
              key={m}
              type="button"
              className={`ow-cal__cell ${i === view.getMonth() ? 'is-active' : ''}`}
              onClick={() => {
                onView(new Date(y, i, 1));
                setMode('date');
              }}
            >
              {i + 1} 月
            </button>
          ))}
        </div>
      )}
      {mode === 'year' && (
        <div className="ow-cal__cells">
          {Array.from({ length: 12 }, (_, i) => decade - 1 + i).map((yy) => (
            <button
              key={yy}
              type="button"
              className={`ow-cal__cell ${yy === y ? 'is-active' : ''} ${yy < decade || yy > decade + 9 ? 'is-other' : ''}`}
              onClick={() => {
                onView(new Date(yy, view.getMonth(), 1));
                setMode('month');
              }}
            >
              {yy}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- 欄位共用 ---------- */
interface CommonProps {
  label?: ReactNode;
  required?: boolean;
  help?: ReactNode;
  error?: ReactNode;
  size?: 'large' | 'small';
  disabled?: boolean;
  className?: string;
  placeholder?: string;
  /** 有值時顯示清除鈕（Figma Clear），預設開啟 */
  clearable?: boolean;
}

function ClearButton({ onClear }: { onClear: () => void }) {
  return (
    <button
      type="button"
      className="ow-date__clear"
      aria-label="清除日期"
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        e.stopPropagation();
        onClear();
      }}
    >
      <Icon name="mingcute:close-line" size={20} />
    </button>
  );
}

export interface DatePickerProps extends CommonProps {
  /** ISO 日期 yyyy-mm-dd */
  value?: string | null;
  onChange?: (value: string) => void;
}

/** 日期選擇｜對應 Figma DatePicker＋Calendar/Single-Date */
export function DatePicker({ value, onChange, placeholder = '請選擇日期', size = 'large', disabled, label, required, help, error, className, clearable = true }: DatePickerProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => fromIso(value) ?? new Date());
  const close = () => setOpen(false);
  const { anchor, pop, pos } = usePopover(open, close);
  useEffect(() => {
    if (open) setView(fromIso(value) ?? new Date());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const today = todayIso();
  const pick = (iso: string) => {
    onChange?.(iso);
    close();
  };
  const state = (iso: string, other: boolean) => [iso === value ? 'is-active' : '', other ? 'is-other' : '', iso === today ? 'is-today' : ''].join(' ');

  return (
    <Field label={label} required={required} help={help} error={error} htmlFor={id} className={className}>
      <div
        ref={anchor}
        id={id}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`ow-control ow-control--${size} ow-date ${open ? 'is-focus' : ''} ${error ? 'is-error' : ''} ${disabled ? 'is-disabled' : ''}`}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !disabled && (e.preventDefault(), setOpen((o) => !o))}
      >
        <span className={`ow-date__slot ${value ? '' : 'ow-control__placeholder'}`}>{value ? formatDate(value) : placeholder}</span>
        {clearable && value && !disabled ? <ClearButton onClear={() => onChange?.('')} /> : null}
        <Icon name="calendar_today" rounded weight={300} size={20} className="ow-control__icon ow-date__icon" />
      </div>
      {open &&
        createPortal(
          <div ref={pop} className={`ow-cal ow-cal--single ${pos?.up ? 'is-up' : ''}`} style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }} role="dialog" aria-label="選擇日期">
            <MonthPanel view={view} onView={setView} nav="both" dayState={state} onPick={pick} />
            <div className="ow-cal__action">
              <button type="button" className="ow-cal__today" onClick={() => pick(today)}>
                今天
              </button>
            </div>
          </div>,
          document.body,
        )}
    </Field>
  );
}

export interface DateRangePickerProps extends CommonProps {
  start?: string | null;
  end?: string | null;
  onChange?: (range: { start: string | null; end: string | null }) => void;
}

/** 日期區間｜對應 Figma DatePicker（RangeDate）＋Calendar/Range-Date：兩個月並排，先選開始再選結束 */
export function DateRangePicker({ start, end, onChange, size = 'small', disabled, label, required, help, error, className, clearable = true }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => fromIso(start) ?? new Date());
  const [draft, setDraft] = useState<string | null>(null); // 已點開始日、等待結束日
  const [hover, setHover] = useState<string | null>(null);
  const close = () => {
    setOpen(false);
    setDraft(null);
    setHover(null);
  };
  const { anchor, pop, pos } = usePopover(open, close);
  useEffect(() => {
    if (open) setView(fromIso(start) ?? new Date());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const today = todayIso();

  // 選取中：以開始日＋滑鼠位置預覽區間
  const [a, b] = draft ? [draft, hover ?? draft].sort() : [start ?? null, end ?? null];
  const state = (iso: string, other: boolean) => {
    const cls: string[] = [];
    if (other) cls.push('is-other');
    if (iso === today) cls.push('is-today');
    if (!other && a && b && iso > a && iso < b) cls.push('is-range');
    if (!other && a && b && a !== b && iso === a) cls.push('is-range-start');
    if (!other && a && b && a !== b && iso === b) cls.push('is-range-end');
    if (!other && (iso === a || iso === b)) cls.push('is-active');
    return cls.join(' ');
  };
  const pick = (iso: string) => {
    if (!draft) {
      setDraft(iso);
      return;
    }
    const [s, e] = [draft, iso].sort();
    onChange?.({ start: s, end: e });
    close();
  };
  const right = addMonths(view, 1);
  const hasValue = !!(start || end);

  return (
    <Field label={label} required={required} help={help} error={error} className={className}>
      <div
        ref={anchor}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`ow-control ow-control--${size} ow-date ow-date--range ${open ? 'is-focus' : ''} ${error ? 'is-error' : ''} ${disabled ? 'is-disabled' : ''}`}
        onClick={() => !disabled && (open ? close() : setOpen(true))}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && !disabled && (e.preventDefault(), open ? close() : setOpen(true))}
      >
        <span className={`ow-date__slot ${draft || start ? '' : 'ow-control__placeholder'} ${open && !draft ? 'is-editing' : ''}`}>{draft ? formatDate(draft) : start ? formatDate(start) : '開始日期'}</span>
        <svg className="ow-date__arrow" width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
          <path d="M0 4h11M8 1l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className={`ow-date__slot ${!draft && end ? '' : 'ow-control__placeholder'} ${draft ? 'is-editing' : ''}`}>{!draft && end ? formatDate(end) : '結束日期'}</span>
        {clearable && hasValue && !disabled ? <ClearButton onClear={() => onChange?.({ start: null, end: null })} /> : null}
        <Icon name="calendar_today" rounded weight={300} size={20} className="ow-control__icon ow-date__icon" />
      </div>
      {open &&
        createPortal(
          <div ref={pop} className={`ow-cal ow-cal--range ${pos?.up ? 'is-up' : ''}`} style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }} role="dialog" aria-label="選擇日期區間">
            <div className="ow-cal__panels">
              <MonthPanel view={view} onView={setView} nav="left" dayState={state} onPick={pick} onHover={setHover} />
              <MonthPanel view={right} onView={(d) => setView(addMonths(d, -1))} nav="right" dayState={state} onPick={pick} onHover={setHover} />
            </div>
          </div>,
          document.body,
        )}
    </Field>
  );
}
