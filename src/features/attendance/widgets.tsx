import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Checkbox, Field, Icon, Menu, MenuItem } from '../../components';

/* ---------- 浮層定位（固定在欄位下方，超出視窗時往上） ---------- */
export function usePop() {
  const anchor = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const open = () => {
    const b = anchor.current?.getBoundingClientRect();
    if (b) setPos({ top: b.bottom + 4, left: b.left, width: b.width });
  };
  const close = () => setPos(null);
  useEffect(() => {
    if (!pos) return;
    const onDown = (e: MouseEvent) => !anchor.current?.contains(e.target as Node) && !pop.current?.contains(e.target as Node) && close();
    const onScroll = (e: Event) => !pop.current?.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [pos]);
  /* 浮層太靠近底部時翻到欄位上方 */
  useEffect(() => {
    if (!pos || !pop.current || !anchor.current) return;
    const h = pop.current.offsetHeight;
    const b = anchor.current.getBoundingClientRect();
    if (pos.top + h > window.innerHeight - 8 && b.top - h - 4 > 8) setPos({ ...pos, top: b.top - h - 4 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos?.left]);
  /** 浮層透過 portal 渲染，React 事件仍會冒泡回欄位：只處理欄位本身的點擊 */
  const onAnchorClick = (e: React.MouseEvent) => {
    if (!anchor.current?.contains(e.target as Node) || (e.target as HTMLElement).closest('.pt-chip__x')) return;
    pos ? close() : open();
  };
  return { anchor, pop, pos, open, close, onAnchorClick };
}

/* ---------- 階層選單（報表類型：種植量 › 年報表） ---------- */
export interface CascadeOption {
  label: string;
  children?: CascadeOption[];
}
export function CascadeSelect({ label, required, options, value, onChange }: { label?: ReactNode; required?: boolean; options: CascadeOption[]; value: string[]; onChange: (v: string[]) => void }) {
  const p = usePop();
  const [hover, setHover] = useState<string[]>(value);
  useEffect(() => {
    if (p.pos) setHover(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!p.pos]);
  const cols: CascadeOption[][] = [options];
  hover.forEach((h, i) => {
    const node = cols[i]?.find((o) => o.label === h);
    if (node?.children) cols.push(node.children);
  });
  return (
    <Field label={label} required={required}>
      <div ref={p.anchor} className="ow-control pt-ms" role="button" tabIndex={0} onClick={p.onAnchorClick} onKeyDown={(e) => e.key === 'Enter' && p.open()}>
        <span className="ow-control__input">{value.join(' / ')}</span>
        <Icon name="keyboard_arrow_down" size={20} className="pt-ms__arrow" />
      </div>
      {p.pos &&
        createPortal(
          <div ref={p.pop} className="pt-pop pt-cascader" style={{ top: p.pos.top, left: p.pos.left }}>
            <div className="pt-cascader__cols">
              {cols.map((col, ci) => (
                <ul key={ci}>
                  {col.map((o) => {
                    const active = hover[ci] === o.label;
                    return (
                      <li
                        key={o.label}
                        className={active ? 'is-active' : ''}
                        onMouseEnter={() => o.children && setHover([...hover.slice(0, ci), o.label])}
                        onClick={() => {
                          const next = [...hover.slice(0, ci), o.label];
                          if (o.children) setHover(next);
                          else {
                            onChange(next);
                            p.close();
                          }
                        }}
                      >
                        {o.label}
                        {o.children && <Icon name="keyboard_arrow_right" size={16} />}
                      </li>
                    );
                  })}
                </ul>
              ))}
            </div>
          </div>,
          document.body,
        )}
    </Field>
  );
}

/* ---------- 標籤式多選（明日出勤土地、縣市） ---------- */
export function ChipSelect({
  label,
  required,
  options,
  value,
  onChange,
  error,
  placeholder = '請選擇',
}: {
  label?: ReactNode;
  required?: boolean;
  options: { value: string; label: string }[];
  value: string[];
  onChange: (v: string[]) => void;
  error?: ReactNode;
  placeholder?: string;
}) {
  const p = usePop();
  const name = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : options.map((o) => o.value).filter((x) => x === v || value.includes(x)));
  return (
    <Field label={label} required={required} error={error}>
      <div ref={p.anchor} className={`at-chips ${error ? 'is-error' : ''}`} role="button" tabIndex={0} onClick={p.onAnchorClick}>
        {value.length ? (
          value.map((v) => (
            <span key={v} className="pt-chip at-chip">
              {name(v)}
              <button type="button" className="pt-chip__x" aria-label={`移除 ${name(v)}`} onClick={() => toggle(v)}>
                <Icon name="mingcute:close-line" size={12} />
              </button>
            </span>
          ))
        ) : (
          <span className="is-placeholder">{placeholder}</span>
        )}
      </div>
      {p.pos &&
        createPortal(
          <div ref={p.pop} className="pt-pop" style={{ top: p.pos.top, left: p.pos.left, width: p.pos.width }}>
            <Menu className="pt-pop__scroll">
              {options.map((o) => (
                <div key={o.value} className="pt-ms__opt">
                  <Checkbox checked={value.includes(o.value)} onChange={() => toggle(o.value)}>
                    {o.label}
                  </Checkbox>
                </div>
              ))}
              {!options.length && <div className="pt-pop__empty">沒有可選的項目</div>}
            </Menu>
          </div>,
          document.body,
        )}
    </Field>
  );
}

/* ---------- 工作項目（兩層選單＋可自行新增） ---------- */
export function WorkItemPicker({ label, required, tree, value, onChange, onAddCustom, error }: { label?: ReactNode; required?: boolean; tree: Record<string, string[]>; value: string[]; onChange: (v: string[]) => void; onAddCustom: (cat: string, item: string) => void; error?: ReactNode }) {
  const p = usePop();
  const cats = Object.keys(tree);
  const [cat, setCat] = useState(cats[0]);
  const [draft, setDraft] = useState('');
  const toggle = (v: string) => onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  const add = () => {
    const v = draft.trim();
    if (!v) return;
    if (!tree[cat].includes(v)) onAddCustom(cat, v);
    if (!value.includes(v)) onChange([...value, v]);
    setDraft('');
  };
  return (
    <Field label={label} required={required} error={error}>
      <div ref={p.anchor} className={`at-chips ${error ? 'is-error' : ''}`} role="button" tabIndex={0} onClick={p.onAnchorClick}>
        {value.length ? (
          value.map((v) => (
            <span key={v} className="pt-chip at-chip">
              {v}
              <button type="button" className="pt-chip__x" aria-label={`移除 ${v}`} onClick={() => toggle(v)}>
                <Icon name="mingcute:close-line" size={12} />
              </button>
            </span>
          ))
        ) : (
          <span className="is-placeholder">請選擇工作項目</span>
        )}
      </div>
      {p.pos &&
        createPortal(
          <div ref={p.pop} className="pt-pop pt-cascader" style={{ top: p.pos.top, left: p.pos.left }}>
            <div className="pt-cascader__cols">
              <ul>
                {cats.map((c) => (
                  <li key={c} className={c === cat ? 'is-active' : ''} onMouseEnter={() => setCat(c)} onClick={() => setCat(c)}>
                    <span className={`pt-cascader__mark is-${tree[c].some((x) => value.includes(x)) ? 'some' : 'none'}`} />
                    {c}
                    <Icon name="keyboard_arrow_right" size={16} />
                  </li>
                ))}
              </ul>
              <ul className="at-work-items">
                {tree[cat].map((s) => (
                  <li key={s}>
                    <Checkbox checked={value.includes(s)} onChange={() => toggle(s)}>
                      {s}
                    </Checkbox>
                  </li>
                ))}
                <li className="at-work-add">
                  <input
                    value={draft}
                    placeholder="請輸入"
                    aria-label={`新增${cat}工作項目`}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())}
                  />
                  <button type="button" disabled={!draft.trim()} onClick={add}>
                    新增
                  </button>
                </li>
              </ul>
            </div>
          </div>,
          document.body,
        )}
    </Field>
  );
}

/* ---------- 表格內下拉（人員、類別、樹種…） ---------- */
export function CellSelect({ value, options, placeholder = '請選擇', onChange, error, disabledValues = [] }: { value: string; options: (string | { value: string; label: string; supporting?: string })[]; placeholder?: string; onChange: (v: string) => void; error?: boolean; disabledValues?: string[] }) {
  const p = usePop();
  const opts = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  const current = opts.find((o) => o.value === value);
  return (
    <div ref={p.anchor} className={`ow-control at-cell-select ${error ? 'is-error' : ''}`} role="button" tabIndex={0} onClick={p.onAnchorClick} onKeyDown={(e) => e.key === 'Enter' && p.open()}>
      <span className={`ow-control__input ${current ? '' : 'is-placeholder'}`}>{current?.label ?? (value || placeholder)}</span>
      <Icon name="keyboard_arrow_down" size={20} className="pt-ms__arrow" />
      {p.pos &&
        createPortal(
          <div ref={p.pop} className="pt-pop" style={{ top: p.pos.top, left: p.pos.left, width: Math.max(160, p.pos.width) }}>
            <Menu className="pt-pop__scroll">
              {opts.map((o) => (
                <MenuItem
                  key={o.value}
                  selected={o.value === value}
                  disabled={o.value !== value && disabledValues.includes(o.value)}
                  supporting={'supporting' in o ? (o as { supporting?: string }).supporting : undefined}
                  onClick={() => {
                    onChange(o.value);
                    p.close();
                  }}
                >
                  {o.label}
                </MenuItem>
              ))}
              {!opts.length && <div className="pt-pop__empty">沒有可選的項目</div>}
            </Menu>
          </div>,
          document.body,
        )}
    </div>
  );
}

/** 數字輸入（含單位），空字串存成 null */
export function NumCell({ value, unit, placeholder = '請輸入', onChange, error, min = 0, step }: { value: number | null; unit?: string; placeholder?: string; onChange: (v: number | null) => void; error?: boolean; min?: number; step?: number }) {
  return (
    <label className={`ow-control at-num ${error ? 'is-error' : ''}`}>
      <input
        className="ow-control__input"
        type="number"
        inputMode="decimal"
        min={min}
        step={step}
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value === '' ? null : Math.max(min, Number(e.target.value)))}
      />
      {unit && <span className="at-num__unit">{unit}</span>}
    </label>
  );
}

export function TextCell({ value, placeholder = '請輸入', onChange, error }: { value: string; placeholder?: string; onChange: (v: string) => void; error?: boolean }) {
  return (
    <label className={`ow-control at-num ${error ? 'is-error' : ''}`}>
      <input className="ow-control__input" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
